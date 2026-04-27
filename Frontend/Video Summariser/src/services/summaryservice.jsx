const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:5000";

export async function summarizeVideo({ url, mode = "detailed" }) {
  const response = await fetch(`${API_BASE_URL}/summarize`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ url, mode }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || "Failed to summarize video.");
  }

  return data;
}
