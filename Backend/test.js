import fetch from "node-fetch";

const url = "https://youtu.be/TB7qzDgX-pI?si=bWEQEt4sf9GkE4vF";
const mode = "detailed";

fetch("http://localhost:5000/summarize", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ url, mode }),
})
  .then((res) => res.json())
  .then((data) => console.log("Response:", data))
  .catch((err) => console.error("Error:", err));
