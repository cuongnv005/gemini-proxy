// Proxy chuyển tiếp request tới Gemini API (generativelanguage.googleapis.com) từ region US
// -> tránh lỗi "User location is not supported" khi gọi thẳng từ Cloudflare Workers (edge VN/SEA).
export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  const secret = req.headers["x-proxy-secret"];
  if (!secret || secret !== process.env.PROXY_SECRET) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const model = new URL(req.url, "http://localhost").searchParams.get("model");
  const apiKey = req.headers["x-goog-api-key"];
  if (!model || !apiKey) {
    res.status(400).json({ error: "Missing model (query param) or x-goog-api-key (header)" });
    return;
  }

  try {
    const googleRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify(req.body),
      }
    );

    const data = await googleRes.text();
    res.status(googleRes.status).setHeader("Content-Type", "application/json").send(data);
  } catch (err) {
    res.status(502).json({ error: "Proxy fetch to Gemini failed", detail: err.message });
  }
}
