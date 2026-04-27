import express from "express";
import cors from "cors";
import { spawn } from "child_process";
import path from "path";
import readline from "readline";
import { fileURLToPath } from "url";

const app = express();
const PORT = process.env.PORT || 5000;
const REQUEST_TIMEOUT_MS = 10 * 60 * 1000;
const SUMMARY_MODES = new Set(["fast", "detailed", "bullet"]);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const mainScriptPath = path.join(__dirname, "main.py");

let workerProcess = null;
let workerStdout = null;
let nextRequestId = 1;
const pendingRequests = new Map();

function rejectAllPending(errorMessage) {
  for (const { reject, timeout } of pendingRequests.values()) {
    clearTimeout(timeout);
    reject(new Error(errorMessage));
  }
  pendingRequests.clear();
}

function stopWorker() {
  if (!workerProcess) {
    return;
  }

  workerStdout?.close();
  workerProcess.kill();
  workerProcess = null;
  workerStdout = null;
}

function handleWorkerMessage(line) {
  let payload;
  try {
    payload = JSON.parse(line);
  } catch (error) {
    console.error("Invalid worker JSON:", { error: error.message, line });
    return;
  }

  const entry = pendingRequests.get(payload.id);
  if (!entry) {
    return;
  }

  clearTimeout(entry.timeout);
  pendingRequests.delete(payload.id);

  if (!payload.ok) {
    entry.reject(new Error(payload.error || "Worker request failed."));
    return;
  }

  entry.resolve(payload);
}

function ensureWorker() {
  if (workerProcess) {
    return workerProcess;
  }

  workerProcess = spawn("py", ["-3.10", mainScriptPath, "--serve"], {
    cwd: __dirname,
    stdio: ["pipe", "pipe", "pipe"],
  });

  workerStdout = readline.createInterface({ input: workerProcess.stdout });
  workerStdout.on("line", handleWorkerMessage);

  workerProcess.stderr.on("data", (chunk) => {
    const message = chunk.toString().trim();
    if (message) {
      console.error("[python]", message);
    }
  });

  workerProcess.on("error", (error) => {
    console.error("Failed to start Python worker:", error.message);
    rejectAllPending("Failed to start summarizer worker.");
    workerStdout?.close();
    workerProcess = null;
    workerStdout = null;
  });

  workerProcess.on("close", (code, signal) => {
    console.error("Python worker exited:", { code, signal });
    rejectAllPending("Summarizer worker stopped unexpectedly.");
    workerStdout?.close();
    workerProcess = null;
    workerStdout = null;
  });

  return workerProcess;
}

function summarizeUrl(url, mode) {
  const worker = ensureWorker();
  const id = nextRequestId++;

  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      pendingRequests.delete(id);
      reject(new Error("Video processing timed out."));
    }, REQUEST_TIMEOUT_MS);

    pendingRequests.set(id, { resolve, reject, timeout });
    worker.stdin.write(`${JSON.stringify({ id, url, mode })}\n`, (error) => {
      if (!error) {
        return;
      }

      clearTimeout(timeout);
      pendingRequests.delete(id);
      reject(new Error(`Failed to send request to worker: ${error.message}`));
    });
  });
}

app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
  res.send("Backend is running");
});

app.post("/summarize", async (req, res) => {
  const { url, mode = "detailed" } = req.body ?? {};

  if (typeof url !== "string" || !url.trim()) {
    return res.status(400).json({ error: "A YouTube URL is required." });
  }

  if (typeof mode !== "string" || !SUMMARY_MODES.has(mode)) {
    return res.status(400).json({ error: "Mode must be fast, detailed, or bullet." });
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(url);
  } catch {
    return res.status(400).json({ error: "Invalid URL format." });
  }

  if (!["http:", "https:"].includes(parsedUrl.protocol)) {
    return res.status(400).json({ error: "URL must use HTTP or HTTPS." });
  }

  console.log("Request received:", parsedUrl.toString());

  try {
    const result = await summarizeUrl(parsedUrl.toString(), mode);
    return res.json({
      summary: result.summary,
      keyMoments: result.key_moments,
      transcriptSource: result.transcript_source,
      title: result.title,
      mode: result.mode,
    });
  } catch (error) {
    console.error("Summarization failed:", error.message);
    const statusCode =
      error.message === "Video processing timed out." ? 504 : 500;
    return res.status(statusCode).json({ error: error.message });
  }
});

app.listen(PORT, () => {
  ensureWorker();
  console.log(`Backend running on http://localhost:${PORT}`);
});

process.on("SIGINT", () => {
  stopWorker();
  process.exit(0);
});

process.on("SIGTERM", () => {
  stopWorker();
  process.exit(0);
});
