import argparse
import json
import logging
import os
import re
import sys
import tempfile
from collections import Counter
from pathlib import Path
from urllib.request import urlopen

import torch
import whisper
import yt_dlp


logging.basicConfig(level=logging.INFO, format="%(levelname)s: %(message)s")

WHISPER_MODEL_NAME = os.getenv("WHISPER_MODEL_NAME", "small")
MAX_DESCRIPTION_LENGTH = 180
MIN_SEGMENT_LENGTH = 35
SUMMARY_MODES = {
    "fast": {"summary_segments": 5, "key_moments": 3, "format": "paragraphs"},
    "detailed": {"summary_segments": 14, "key_moments": 5, "format": "paragraphs"},
    "bullet": {"summary_segments": 10, "key_moments": 5, "format": "bullets"},
}

STOPWORDS = {
    "a", "about", "above", "after", "again", "against", "all", "am", "an", "and",
    "any", "are", "as", "at", "be", "because", "been", "before", "being", "below",
    "between", "both", "but", "by", "can", "could", "did", "do", "does", "doing",
    "down", "during", "each", "few", "for", "from", "further", "had", "has", "have",
    "having", "he", "her", "here", "hers", "herself", "him", "himself", "his", "how",
    "i", "if", "in", "into", "is", "it", "its", "itself", "just", "me", "more",
    "most", "my", "myself", "no", "nor", "not", "now", "of", "off", "on", "once",
    "only", "or", "other", "our", "ours", "ourselves", "out", "over", "own", "same",
    "she", "should", "so", "some", "such", "than", "that", "the", "their", "theirs",
    "them", "themselves", "then", "there", "these", "they", "this", "those", "through",
    "to", "too", "under", "until", "up", "very", "was", "we", "were", "what", "when",
    "where", "which", "while", "who", "whom", "why", "with", "would", "you", "your",
    "yours", "yourself", "yourselves",
}

_whisper_model = None
_whisper_device = "cuda" if torch.cuda.is_available() else "cpu"


def parse_args():
    parser = argparse.ArgumentParser(
        description="Download a YouTube video's audio, transcribe it, and summarize it."
    )
    parser.add_argument("url", nargs="?", help="YouTube URL to summarize")
    parser.add_argument("--mode", choices=sorted(SUMMARY_MODES), default="detailed")
    parser.add_argument(
        "--serve",
        action="store_true",
        help="Run as a long-lived JSON worker that reads requests from stdin.",
    )
    return parser.parse_args()


def get_whisper_model():
    global _whisper_model
    if _whisper_model is None:
        logging.info(
            "Loading Whisper model: %s on %s",
            WHISPER_MODEL_NAME,
            _whisper_device,
        )
        _whisper_model = whisper.load_model(WHISPER_MODEL_NAME, device=_whisper_device)
    return _whisper_model


def fetch_video_info(url):
    ydl_opts = {
        "quiet": True,
        "noprogress": True,
        "no_warnings": True,
        "noplaylist": True,
        "skip_download": True,
    }
    with yt_dlp.YoutubeDL(ydl_opts) as ydl:
        return ydl.extract_info(url, download=False)


def pick_caption_track(video_info):
    caption_groups = [video_info.get("subtitles") or {}, video_info.get("automatic_captions") or {}]
    language_preferences = ("en", "en-US", "en-GB", "en-orig")

    for captions in caption_groups:
        for language in language_preferences:
            tracks = captions.get(language) or []
            for track in tracks:
                if track.get("url") and (track.get("ext") or "").lower() in {"vtt", "json3", "srv3", "srv2", "srv1"}:
                    return track
        for tracks in captions.values():
            for track in tracks:
                if track.get("url") and (track.get("ext") or "").lower() in {"vtt", "json3", "srv3", "srv2", "srv1"}:
                    return track
    return None


def parse_timestamp(timestamp):
    clean = timestamp.replace(",", ".").strip()
    parts = clean.split(":")
    if len(parts) == 3:
        hours, minutes, seconds = parts
    elif len(parts) == 2:
        hours = "0"
        minutes, seconds = parts
    else:
        return 0.0
    return int(hours) * 3600 + int(minutes) * 60 + float(seconds)


def normalize_segment_text(text):
    text = re.sub(r"<[^>]+>", " ", text)
    text = re.sub(r"&[a-z]+;", " ", text)
    text = text.replace("\n", " ").replace("\r", " ")
    text = re.sub(r"\s+", " ", text).strip()
    return text


def dedupe_segments(segments):
    cleaned = []
    previous_text = None
    for segment in segments:
        text = normalize_segment_text(segment.get("text", ""))
        if len(text) < MIN_SEGMENT_LENGTH:
            continue
        if text == previous_text:
            continue
        cleaned.append(
            {
                "text": text,
                "start": float(segment.get("start", 0.0)),
                "end": float(segment.get("end", segment.get("start", 0.0))),
            }
        )
        previous_text = text
    return cleaned


def merge_segments(segments, min_chars=120, max_chars=320, max_gap=2.5):
    if not segments:
        return []

    merged = []
    current = dict(segments[0])

    for segment in segments[1:]:
        gap = max(0.0, segment["start"] - current["end"])
        current_text = current["text"].strip()
        next_text = segment["text"].strip()
        combined_text = f"{current_text} {next_text}".strip()

        should_flush = False
        if gap > max_gap:
            should_flush = True
        elif len(combined_text) > max_chars:
            should_flush = True
        elif (
            len(current_text) >= min_chars
            and re.search(r"[.!?]$", current_text)
        ):
            should_flush = True

        if should_flush:
            merged.append(current)
            current = dict(segment)
            continue

        current["text"] = combined_text
        current["end"] = segment["end"]

    merged.append(current)
    return merged


def parse_vtt_captions(content):
    segments = []
    current_time = None
    current_lines = []

    def flush_segment():
        nonlocal current_time, current_lines
        if current_time and current_lines:
            start_text, end_text = current_time.split("-->")
            segments.append(
                {
                    "start": parse_timestamp(start_text),
                    "end": parse_timestamp(end_text),
                    "text": " ".join(current_lines),
                }
            )
        current_time = None
        current_lines = []

    for raw_line in content.splitlines():
        line = raw_line.strip()
        if not line:
            flush_segment()
            continue
        if line.startswith("WEBVTT") or line.isdigit():
            continue
        if "-->" in line:
            flush_segment()
            current_time = line
            continue
        current_lines.append(line)

    flush_segment()
    return dedupe_segments(segments)


def parse_json3_captions(content):
    payload = json.loads(content)
    segments = []
    for event in payload.get("events", []):
        if "segs" not in event:
            continue
        text = "".join(segment.get("utf8", "") for segment in event.get("segs", []))
        start = event.get("tStartMs", 0) / 1000
        duration = event.get("dDurationMs", 0) / 1000
        segments.append({"text": text, "start": start, "end": start + duration})
    return dedupe_segments(segments)


def fetch_caption_segments(video_info):
    track = pick_caption_track(video_info)
    if not track:
        return []

    logging.info("Using captions track: %s", track.get("ext"))
    with urlopen(track["url"]) as response:
        content = response.read().decode("utf-8", errors="ignore")

    ext = (track.get("ext") or "").lower()
    if ext == "json3":
        return parse_json3_captions(content)
    return parse_vtt_captions(content)


def download_audio(url, output_dir):
    ydl_opts = {
        "format": "bestaudio[ext=m4a]/bestaudio[ext=mp3]/bestaudio",
        "outtmpl": str(Path(output_dir) / "audio.%(ext)s"),
        "quiet": True,
        "noprogress": True,
        "no_warnings": True,
        "noplaylist": True,
    }
    with yt_dlp.YoutubeDL(ydl_opts) as ydl:
        info = ydl.extract_info(url, download=True)
        filename = ydl.prepare_filename(info)
    logging.info("Downloaded audio to %s", filename)
    return filename


def transcribe_audio(audio_path):
    model = get_whisper_model()
    result = model.transcribe(
        audio_path,
        fp16=_whisper_device == "cuda",
        verbose=False,
    )
    segments = []
    for item in result.get("segments", []):
        text = normalize_segment_text(item.get("text", ""))
        if len(text) < MIN_SEGMENT_LENGTH:
            continue
        segments.append(
            {
                "text": text,
                "start": float(item.get("start", 0.0)),
                "end": float(item.get("end", item.get("start", 0.0))),
            }
        )
    logging.info("Transcription segments: %s", len(segments))
    return dedupe_segments(segments)


def get_transcript_segments(url, video_info, temp_dir):
    caption_segments = fetch_caption_segments(video_info)
    if caption_segments:
        logging.info("Using YouTube captions instead of Whisper transcription")
        return merge_segments(caption_segments), "captions"

    logging.info("No captions available, falling back to Whisper")
    audio_path = download_audio(url, temp_dir)
    return merge_segments(transcribe_audio(audio_path)), "whisper"


def tokenize_words(text):
    return re.findall(r"[a-zA-Z']+", text.lower())


def format_timestamp(seconds):
    total_seconds = max(0, int(seconds))
    minutes, secs = divmod(total_seconds, 60)
    hours, minutes = divmod(minutes, 60)
    if hours:
        return f"{hours}:{minutes:02d}:{secs:02d}"
    return f"{minutes}:{secs:02d}"


def get_context_keywords(video_info):
    text = " ".join(
        filter(
            None,
            [
                video_info.get("title", ""),
                video_info.get("uploader", ""),
                video_info.get("description", "")[:MAX_DESCRIPTION_LENGTH],
            ],
        )
    )
    return {
        word for word in tokenize_words(text) if len(word) > 3 and word not in STOPWORDS
    }


def score_segments(segments, video_info=None):
    words = [
        word
        for segment in segments
        for word in tokenize_words(segment["text"])
        if len(word) > 2 and word not in STOPWORDS
    ]
    frequencies = Counter(words)
    if not frequencies:
        return []

    max_frequency = max(frequencies.values())
    normalized = {word: value / max_frequency for word, value in frequencies.items()}
    context_keywords = get_context_keywords(video_info or {})
    total_segments = max(len(segments), 1)
    scored = []

    for index, segment in enumerate(segments):
        segment_words = tokenize_words(segment["text"])
        unique_words = set(segment_words)
        base_score = sum(normalized.get(word, 0) for word in unique_words)
        context_bonus = sum(0.6 for word in unique_words if word in context_keywords)
        position_bonus = 0.0
        if index < max(2, total_segments // 8):
            position_bonus += 1.0
        if index >= total_segments - max(2, total_segments // 8):
            position_bonus += 0.8
        length_penalty = 0.0 if len(segment["text"]) < 260 else 0.7
        score = base_score + context_bonus + position_bonus - length_penalty
        scored.append(
            {
                **segment,
                "index": index,
                "score": score,
            }
        )
    return scored


def pick_summary_segments(scored_segments, count):
    top_segments = sorted(
        sorted(scored_segments, key=lambda item: item["score"], reverse=True)[:count],
        key=lambda item: item["index"],
    )
    return top_segments


def build_summary_text(selected_segments, mode, title):
    if not selected_segments:
        return "No meaningful summary could be generated."

    lines = []
    if title:
        lines.append(f"Video topic: {title}")
        lines.append("")

    if SUMMARY_MODES[mode]["format"] == "bullets":
        for segment in selected_segments:
            lines.append(f"- {segment['text']}")
        return "\n".join(lines).strip()

    texts = [segment["text"] for segment in selected_segments]
    split_one = max(2, len(texts) // 3)
    split_two = max(split_one + 1, (2 * len(texts)) // 3)
    paragraphs = [
        " ".join(texts[:split_one]).strip(),
        " ".join(texts[split_one:split_two]).strip(),
        " ".join(texts[split_two:]).strip(),
    ]

    for index, paragraph in enumerate(paragraphs):
        if not paragraph:
            continue
        lines.append(paragraph)
        if index < len(paragraphs) - 1:
            lines.append("")

    if paragraphs[-1]:
        lines.append("")
    lines.append("")
    lines.append(f"Key takeaway: {selected_segments[-1]['text']}")
    return "\n".join(lines).strip()


def build_key_moments(scored_segments, count):
    chosen = []
    for segment in sorted(scored_segments, key=lambda item: item["score"], reverse=True):
        if any(abs(segment["start"] - existing["seconds"]) < 20 for existing in chosen):
            continue
        chosen.append(
            {
                "timestamp": format_timestamp(segment["start"]),
                "seconds": int(segment["start"]),
                "text": segment["text"],
            }
        )
        if len(chosen) >= count:
            break
    return sorted(chosen, key=lambda item: item["seconds"])


def summarize_segments(segments, video_info, mode):
    if not segments:
        return {
            "summary": "No speech detected in the video.",
            "key_moments": [],
        }

    scored_segments = score_segments(segments, video_info=video_info)
    if not scored_segments:
        return {
            "summary": "No meaningful summary could be generated.",
            "key_moments": [],
        }

    config = SUMMARY_MODES[mode]
    selected_segments = pick_summary_segments(scored_segments, config["summary_segments"])
    summary = build_summary_text(selected_segments, mode, (video_info or {}).get("title", "").strip())
    key_moments = build_key_moments(scored_segments, config["key_moments"])
    return {
        "summary": summary,
        "key_moments": key_moments,
    }


def process_url(url, mode):
    with tempfile.TemporaryDirectory(prefix="yt-summary-") as temp_dir:
        video_info = fetch_video_info(url)
        segments, transcript_source = get_transcript_segments(url, video_info, temp_dir)
        summary_data = summarize_segments(segments, video_info=video_info, mode=mode)
        return {
            **summary_data,
            "transcript_source": transcript_source,
            "title": video_info.get("title", ""),
            "mode": mode,
        }


def run_cli(url, mode):
    result = process_url(url, mode)
    print(json.dumps(result, ensure_ascii=True), flush=True)


def run_worker():
    logging.info("Starting summarizer worker")
    logging.info("Worker ready")

    for raw_line in sys.stdin:
        line = raw_line.strip()
        if not line:
            continue

        request_id = None
        try:
            payload = json.loads(line)
            request_id = payload.get("id")
            url = payload.get("url")
            mode = payload.get("mode", "detailed")
            if not isinstance(url, str) or not url.strip():
                raise ValueError("A valid URL is required.")
            if mode not in SUMMARY_MODES:
                raise ValueError("Invalid summary mode.")

            result = process_url(url.strip(), mode)
            response = {"id": request_id, "ok": True, **result}
        except Exception as exc:
            logging.exception("Worker request failed")
            response = {"id": request_id, "ok": False, "error": str(exc)}

        print(json.dumps(response, ensure_ascii=True), flush=True)


def main():
    args = parse_args()

    if args.serve:
        run_worker()
        return

    if not args.url:
        raise SystemExit("Usage: python main.py <YouTube URL>")

    run_cli(args.url, args.mode)


if __name__ == "__main__":
    try:
        main()
    except Exception:
        logging.exception("An error occurred while processing the video")
        raise SystemExit(1)
