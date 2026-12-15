"use strict";
// Longtail Desk server. No dependencies. Serves the static desk and
// proxies two read-only feeds so an optional CoinGecko API key stays
// server-side: CoinGecko markets and Solana mainnet RPC.
const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = process.env.PORT || 8080;
const CG_KEY = process.env.COINGECKO_API_KEY || "";
const SOLANA_RPC = process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com";
const PUBLIC = path.join(__dirname, "public");
const TYPES = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".png": "image/png", ".svg": "image/svg+xml" };

let cache = { at: 0, body: null };

async function markets(res) {
  if (cache.body && Date.now() - cache.at < 60000) {
    res.writeHead(200, { "Content-Type": "application/json" });
    return res.end(cache.body);
  }
  const base = CG_KEY ? "https://pro-api.coingecko.com/api/v3" : "https://api.coingecko.com/api/v3";
  const url = base + "/coins/markets?vs_currency=usd&category=solana-ecosystem&order=volume_desc&per_page=100&page=1&sparkline=true&price_change_percentage=24h";
  const headers = CG_KEY ? { "x-cg-pro-api-key": CG_KEY } : {};
  const r = await fetch(url, { headers });
  const body = await r.text();
  if (!r.ok) {
    res.writeHead(502, { "Content-Type": "application/json" });
    return res.end(JSON.stringify({ error: "CoinGecko returned " + r.status }));
  }
  cache = { at: Date.now(), body };
  res.writeHead(200, { "Content-Type": "application/json" });
  res.end(body);
}

async function solana(req, res) {
  let raw = "";
  req.on("data", c => { raw += c; if (raw.length > 10000) req.destroy(); });
  req.on("end", async () => {
    let payload;
    try { payload = JSON.parse(raw); } catch { payload = null; }
    const allowed = ["getBalance", "getTokenAccountsByOwner", "getHealth"];
    if (!payload || !allowed.includes(payload.method)) {
      res.writeHead(400, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ error: "method not allowed, read-only desk" }));
    }
    try {
      const r = await fetch(SOLANA_RPC, { method: "POST", headers: { "Content-Type": "application/json" }, body: raw });
      res.writeHead(r.status, { "Content-Type": "application/json" });
      res.end(await r.text());
    } catch (e) {
      res.writeHead(502, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Solana RPC unreachable" }));
    }
  });
}

http.createServer(async (req, res) => {
  try {
    if (req.url === "/api/markets") return await markets(res);
    if (req.url === "/api/solana" && req.method === "POST") return solana(req, res);
    const pathname = req.url.split("?")[0];
    const file = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
    const full = path.join(PUBLIC, file);
    if (!full.startsWith(PUBLIC) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
      res.writeHead(404, { "Content-Type": "text/plain" });
      return res.end("Not found. The desk is at /");
    }
    res.writeHead(200, { "Content-Type": TYPES[path.extname(full)] || "application/octet-stream" });
    fs.createReadStream(full).pipe(res);
  } catch (e) {
    res.writeHead(500, { "Content-Type": "text/plain" });
    res.end("Desk error. Try again.");
  }
}).listen(PORT, () => console.log("Longtail Desk on http://localhost:" + PORT));
