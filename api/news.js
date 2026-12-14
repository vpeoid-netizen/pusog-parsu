const FEED = "https://www.parsu.edu.ph/component/content/category/news?format=feed&type=rss&Itemid=449";

let memory = null;
let memoryAt = 0;

function decode(value) {
  return String(value || "")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, "\"")
    .replace(/&#0*39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, function (_, n) { return String.fromCodePoint(Number(n)); });
}

function strip(html) {
  const text = decode(String(html || "").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
  return text.length > 280 ? text.slice(0, 277) + "..." : text;
}

function absolute(path) {
  if (!path) return "";
  if (path.startsWith("http")) return path;
  if (path.startsWith("/")) return "https://www.parsu.edu.ph" + path;
  return "https://www.parsu.edu.ph/" + path;
}

function dated(value) {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value || "";
  return parsed.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

function add(list, seen, title, href, date, image, summary) {
  const url = absolute(decode(href));
  const key = url.split("?")[0];
  if (!key || seen.has(key)) return;
  seen.add(key);
  list.push({
    title: decode(title).trim(),
    url: url,
    date: dated(date),
    image: absolute(decode(image)),
    summary: summary
  });
}

function fromFeed(xml, list, seen) {
  const items = xml.split(/<item[\s>]/i).slice(1);
  items.forEach(function (item) {
    const title = (item.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || "";
    const link = (item.match(/<link[^>]*>([\s\S]*?)<\/link>/i) || [])[1] || "";
    const pub = (item.match(/<pubDate[^>]*>([\s\S]*?)<\/pubDate>/i) || [])[1] || "";
    const description = (item.match(/<description[^>]*>([\s\S]*?)<\/description>/i) || [])[1] || "";
    const image = (description.match(/src="([^"]+\.(?:jpg|jpeg|png|webp)[^"]*)"/i) || [])[1] || "";
    add(list, seen, title, link, pub, image, strip(description));
  });
}

function fromPage(html, list, seen) {
  const chunks = html.split('itemprop="blogPost"').slice(1);
  chunks.forEach(function (chunk) {
    const link = (chunk.match(/href="([^"]+)"/) || [])[1];
    if (!link) return;
    const title = (chunk.match(/href="[^"]+">\s*([^<]+)/) || [])[1] || "";
    const date = (chunk.match(/datetime="([^"]+)"/) || [])[1] || "";
    const image = (chunk.match(/src="(\/images\/[^"]+\.(?:jpg|jpeg|png|webp)[^"]*)"/i) || [])[1] || "";
    const para = (chunk.match(/<p[^>]*>([\s\S]*?)<\/p>/i) || [])[1] || "";
    add(list, seen, title, link, date, image, strip(para));
  });
}

async function fetchText(url) {
  const response = await fetch(url, {
    headers: { "User-Agent": "ParSU-PUSOG" },
    signal: AbortSignal.timeout(12000)
  });
  if (!response.ok) throw new Error(String(response.status));
  return response.text();
}

async function collect() {
  const urls = [FEED];
  for (let start = 0; start <= 60; start += 5) {
    urls.push("https://www.parsu.edu.ph/component/content/category/news?Itemid=449&start=" + start);
  }
  const pages = await Promise.all(urls.map(function (url) {
    return fetchText(url).then(function (text) { return { url: url, text: text }; }).catch(function () { return null; });
  }));
  const articles = [];
  const seen = new Set();
  pages.forEach(function (page) {
    if (!page) return;
    if (page.url.indexOf("format=feed") !== -1) fromFeed(page.text, articles, seen);
    else fromPage(page.text, articles, seen);
  });
  return { updated: new Date().toISOString(), articles: articles };
}

module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Cache-Control", "s-maxage=600, stale-while-revalidate=600");
  if (memory && Date.now() - memoryAt < 10 * 60 * 1000) {
    res.status(200).json(memory);
    return;
  }
  try {
    const payload = await collect();
    if (!payload.articles.length) throw new Error("empty");
    memory = payload;
    memoryAt = Date.now();
    res.status(200).json(payload);
  } catch (err) {
    res.status(502).json({ updated: new Date().toISOString(), articles: [], error: "The University news could not be loaded." });
  }
};
