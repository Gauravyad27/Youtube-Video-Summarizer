import { useEffect, useState } from "react"

export default function VideoInput({
    videoUrl,
    setVideoUrl,
    summaryMode,
    setSummaryMode,
    onSummarise,
    loading,
    error,
    }) {
    const [urlError, setUrlError] = useState("")
    const [isValid, setIsValid] = useState(false)

    // YouTube URL validation function
    const validateYouTubeUrl = (url) => {
        const regex =
        /^(https?:\/\/)?(www\.)?(youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{11})/
        return regex.test(url)
    }

    // Validate whenever URL changes
    useEffect(() => {
        if (!videoUrl) {
        setUrlError("")
        setIsValid(false)
        return
        }

        if (validateYouTubeUrl(videoUrl)) {
        setUrlError("")
        setIsValid(true)
        } else {
        setUrlError("Please enter a valid YouTube video URL")
        setIsValid(false)
        }
    }, [videoUrl])

    return (
        <div className="bg-white rounded-2xl shadow-md p-6 flex flex-col">
        
        {/* Title */}
        <h3 className="text-xl font-semibold text-stone-800 mb-2">
            YouTube Video Link
        </h3>
        <p className="text-sm text-stone-500 mb-4">
            Paste a valid YouTube video URL to generate a summary
        </p>

        <label className="text-sm font-medium text-stone-600 mb-2">
            Summary Mode
        </label>
        <select
            value={summaryMode}
            onChange={(e) => setSummaryMode(e.target.value)}
            disabled={loading}
            className="w-full mb-4 px-4 py-3 border border-stone-300 rounded-lg
                    focus:outline-none focus:ring-2 focus:ring-emerald-500
                    disabled:bg-stone-100"
        >
            <option value="fast">Fast</option>
            <option value="detailed">Detailed</option>
            <option value="bullet">Bullet</option>
        </select>

        {/* Input */}
        <input
            type="text"
            placeholder="https://www.youtube.com/watch?v=VIDEO_ID"
            value={videoUrl}
            onChange={(e) => setVideoUrl(e.target.value)}
            disabled={loading}
            className="w-full mb-2 px-4 py-3 border border-stone-300 rounded-lg
                    focus:outline-none focus:ring-2 focus:ring-emerald-500
                    disabled:bg-stone-100"
        />

        {/* Error Message */}
        {urlError && (
            <p className="text-rose-500 text-sm mb-4">
            {urlError}
            </p>
        )}
        {error && !urlError && (
            <p className="text-rose-500 text-sm mb-4">
            {error}
            </p>
        )}

        {/* Button */}
        <button
            onClick={onSummarise}
            disabled={loading || !isValid}
            className={`w-full py-3 rounded-lg font-semibold transition
            ${
                loading
                ? "bg-stone-300 text-stone-500 cursor-not-allowed"
                : isValid
                ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                : "bg-stone-300 text-stone-500 cursor-not-allowed"
            }`}
        >
            {loading ? "Summarising..." : "Summarise Video"}
        </button>
        </div>
    )
}
