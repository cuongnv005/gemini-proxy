// Proxy chuyển tiếp request tải HTML trang App Store (apps.apple.com) từ region US (iad1)
// -> tránh lỗi HTTP 429 khi gọi trực tiếp từ dải IP shared của Cloudflare Workers.
export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  const secret = req.headers["x-proxy-secret"];
  if (process.env.PROXY_SECRET && (!secret || secret !== process.env.PROXY_SECRET)) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const params = new URL(req.url, "http://localhost").searchParams;
  const rawId = (params.get("id") || "").trim();
  const rawCountry = (params.get("country") || "us").trim().toLowerCase();

  const idMatch = rawId.match(/^(?:id)?(\d{6,16})$/i);
  if (!idMatch) {
    res.status(400).json({ error: "Invalid or missing App Store id" });
    return;
  }

  const appId = idMatch[1];
  const country = /^[a-z]{2}$/.test(rawCountry) ? rawCountry : "us";
  const storeUrl = `https://apps.apple.com/${country}/app/id${appId}`;

  try {
    const appleRes = await fetch(storeUrl, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": country === "vn" ? "vi-VN,vi;q=0.9,en-US;q=0.8" : "en-US,en;q=0.9",
      },
    });

    const html = await appleRes.text();
    res
      .status(appleRes.status)
      .setHeader("Content-Type", "text/html; charset=utf-8")
      .setHeader("Cache-Control", "no-store")
      .send(html);
  } catch (err) {
    res.status(502).json({ error: "Proxy fetch to App Store failed", detail: err.message });
  }
}
