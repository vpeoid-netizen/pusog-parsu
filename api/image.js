module.exports = async function handler(req, res) {
  const target = String(req.query.u || "");
  const allowed = target.startsWith("https://www.parsu.edu.ph/images/") || target.startsWith("https://parsu.edu.ph/images/");
  if (!allowed) {
    res.status(400).end("Unsupported image");
    return;
  }
  const upstream = await fetch(target, {
    headers: { "User-Agent": "ParSU-PUSOG" },
    signal: AbortSignal.timeout(20000)
  });
  if (!upstream.ok) {
    res.status(upstream.status).end();
    return;
  }
  const bytes = Buffer.from(await upstream.arrayBuffer());
  if (bytes.length > 4500000) {
    res.redirect(302, target);
    return;
  }
  res.setHeader("Content-Type", upstream.headers.get("content-type") || "image/jpeg");
  res.setHeader("Cache-Control", "public, max-age=3600");
  res.status(200).send(bytes);
};
