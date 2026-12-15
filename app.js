"use strict";
const $ = (id) => document.getElementById(id);
const fmtUsd = (n) => n == null || !isFinite(n) ? "n/a" :
  n >= 1e9 ? "$" + (n/1e9).toFixed(2) + "B" :
  n >= 1e6 ? "$" + (n/1e6).toFixed(1) + "M" :
  n >= 1e3 ? "$" + (n/1e3).toFixed(1) + "k" : "$" + n.toFixed(2);
const fmtPrice = (n) => n == null ? "n/a" : n >= 1 ? "$" + n.toFixed(2) : n >= 0.01 ? "$" + n.toFixed(4) : "$" + n.toPrecision(3);

// Desk score, 0 to 100. Ours, not a CoinGecko field. Four buckets:
// liquidity (volume against cap), size (long-tail but not dust),
// momentum sanity (24h move neither dead nor vertical), drawdown
// from all-time high (room, not a falling knife at the lows).
function scoreToken(t) {
  const reasons = [];
  const volCap = t.market_cap > 0 ? t.total_volume / t.market_cap : 0;
  let liquidity = Math.min(35, volCap * 140);
  if (volCap >= 0.15) reasons.push("heavy turnover against cap");
  else if (volCap < 0.02) reasons.push("thin turnover, exit will move price");
  let size = 0;
  if (t.market_cap >= 5e6 && t.market_cap <= 2.5e8) { size = 25; reasons.push("true long-tail size"); }
  else if (t.market_cap > 2.5e8) { size = 12; reasons.push("large for the long tail"); }
  else if (t.market_cap >= 1e6) { size = 14; reasons.push("small cap, size carefully"); }
  else reasons.push("dust cap");
  const ch = t.price_change_percentage_24h ?? 0;
  let momentum = 0;
  if (ch >= -5 && ch <= 15) { momentum = 25; reasons.push("orderly 24h move"); }
  else if (ch > 15 && ch <= 40) { momentum = 13; reasons.push("hot 24h move, chase risk"); }
  else if (ch > 40) reasons.push("vertical 24h move, do not chase");
  else if (ch >= -15) { momentum = 10; reasons.push("soft 24h move"); }
  else reasons.push("falling hard today");
  const ath = t.ath_change_percentage ?? -100;
  let room = 0;
  if (ath <= -40 && ath >= -92) { room = 15; reasons.push("well below all-time high"); }
  else if (ath > -40) { room = 7; reasons.push("near all-time high"); }
  else reasons.push("deep drawdown, check it is alive");
  const score = Math.round(liquidity + size + momentum + room);
  const verdict = score >= 65 ? "Trade" : score >= 45 ? "Watch" : "Avoid";
  return { score, verdict, reasons, volCap };
}

const DEMO = [
  {id:"demo-a",symbol:"dmoa",name:"Demo Alpha (demo data)",current_price:0.42,market_cap:84000000,total_volume:19000000,price_change_percentage_24h:6.2,ath_change_percentage:-68,high_24h:0.45,low_24h:0.39,sparkline_in_7d:{price:[0.38,0.39,0.41,0.40,0.42,0.43,0.42]}},
  {id:"demo-b",symbol:"dmob",name:"Demo Beta (demo data)",current_price:0.0031,market_cap:4200000,total_volume:90000,price_change_percentage_24h:-18,ath_change_percentage:-97,high_24h:0.0038,low_24h:0.0029,sparkline_in_7d:{price:[0.004,0.0037,0.0035,0.0033,0.0032,0.0031,0.0031]}}
];

let tokens = [], selected = null, demoMode = false;

async function loadTape() {
  $("feedState").textContent = "Loading the tape from CoinGecko.";
  $("errorState").hidden = true;
  try {
    let r = await fetch("/api/markets").catch(() => null);
    if (!r || !r.ok) {
      // Static hosting (GitHub Pages demo): read CoinGecko directly.
      r = await fetch("https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&category=solana-ecosystem&order=volume_desc&per_page=100&page=1&sparkline=true&price_change_percentage=24h");
    }
    if (!r.ok) throw new Error("feed returned " + r.status);
    const data = await r.json();
    if (!Array.isArray(data) || !data.length) throw new Error("feed returned no rows");
    tokens = data; demoMode = false;
    $("feedState").textContent = "Live tape, " + data.length + " Solana-ecosystem tokens, read " + new Date().toLocaleTimeString() + ".";
  } catch (e) {
    $("feedState").textContent = "Live tape unavailable.";
    $("errorText").textContent = "The CoinGecko feed did not answer (" + e.message + "). Retry, or load labelled demo data to see the desk work.";
    $("errorState").hidden = false;
    tokens = [];
  }
  render();
}

function visible() {
  const q = $("q").value.trim().toLowerCase();
  const ceiling = Number($("capCeiling").value);
  const minVol = Number($("minVol").value);
  const isPegged = (t) => /usd|stable|backpack securities|ondo tokenized|xstock|wrapped/i.test(t.name + " " + t.symbol);
  let list = tokens.filter(t => !isPegged(t)).map(t => ({ t, s: scoreToken(t) })).filter(({t}) =>
    (!q || t.name.toLowerCase().includes(q) || t.symbol.toLowerCase().includes(q)) &&
    (!ceiling || (t.market_cap && t.market_cap <= ceiling)) &&
    (t.total_volume || 0) >= minVol);
  const sort = $("sortBy").value;
  list.sort((a,b) => sort === "volume" ? b.t.total_volume - a.t.total_volume
    : sort === "change" ? (b.t.price_change_percentage_24h||0) - (a.t.price_change_percentage_24h||0)
    : sort === "cap" ? b.t.market_cap - a.t.market_cap
    : b.s.score - a.s.score);
  return list;
}

function render() {
  const list = visible();
  $("resultLine").textContent = tokens.length
    ? list.length + " tokens pass the filters (stablecoins, wrapped and tokenized-stock rows excluded)" + (demoMode ? " (demo data, not live)" : "") + ". Click a row for detail and sizing."
    : "";
  $("emptyState").hidden = !(tokens.length && !list.length);
  $("rows").innerHTML = list.map(({t,s}) => {
    const ch = t.price_change_percentage_24h;
    return `<tr data-id="${t.id}" aria-selected="${selected && selected.id===t.id}" tabindex="0">
      <td><span class="token-name">${t.name}</span><br><span class="token-sym">${t.symbol.toUpperCase()}</span></td>
      <td class="num">${fmtPrice(t.current_price)}</td>
      <td class="num ${ch>=0?"up":"down"}">${ch==null?"n/a":(ch>=0?"+":"")+ch.toFixed(1)+"%"}</td>
      <td class="num">${fmtUsd(t.market_cap)}</td>
      <td class="num">${fmtUsd(t.total_volume)}</td>
      <td class="num">${s.volCap.toFixed(3)}</td>
      <td class="num">${s.score}</td>
      <td><span class="verdict ${s.verdict.toLowerCase()}">${s.verdict}</span>
      <span class="reasons">${s.reasons.join("; ")}.</span></td></tr>`;
  }).join("");
  document.querySelectorAll("#rows tr").forEach(tr => {
    const pick = () => selectToken(tr.dataset.id);
    tr.addEventListener("click", pick);
    tr.addEventListener("keydown", e => { if (e.key === "Enter") pick(); });
  });
}

function sparkline(prices) {
  if (!prices || prices.length < 2) return "";
  const w = 560, h = 90, min = Math.min(...prices), max = Math.max(...prices), span = max - min || 1;
  const pts = prices.map((p,i) => (i/(prices.length-1)*w).toFixed(1) + "," + (h - 6 - (p-min)/span*(h-12)).toFixed(1)).join(" ");
  return `<svg class="spark" width="100%" height="${h}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" role="img" aria-label="Seven day price line"><polyline points="${pts}" fill="none" stroke="#14213d" stroke-width="2"/></svg>`;
}

function selectToken(id) {
  const t = tokens.find(x => x.id === id);
  if (!t) return;
  selected = t;
  const s = scoreToken(t);
  $("detail").hidden = false;
  $("detail").innerHTML = `<h2>${t.name} <span class="token-sym">${t.symbol.toUpperCase()}</span></h2>
    <p>Desk score <strong>${s.score}</strong>, verdict <span class="verdict ${s.verdict.toLowerCase()}">${s.verdict}</span>. ${s.reasons.join("; ")}.</p>
    ${sparkline(t.sparkline_in_7d && t.sparkline_in_7d.price)}
    <dl class="detail-grid">
      <div><dt>Price</dt><dd>${fmtPrice(t.current_price)}</dd></div>
      <div><dt>24h high / low</dt><dd>${fmtPrice(t.high_24h)} / ${fmtPrice(t.low_24h)}</dd></div>
      <div><dt>Market cap</dt><dd>${fmtUsd(t.market_cap)}</dd></div>
      <div><dt>24h volume</dt><dd>${fmtUsd(t.total_volume)}</dd></div>
      <div><dt>From all-time high</dt><dd>${t.ath_change_percentage==null?"n/a":t.ath_change_percentage.toFixed(1)+"%"}</dd></div>
      <div><dt>Cap rank</dt><dd>${t.market_cap_rank ?? "n/a"}</dd></div>
    </dl>
    <p class="hint">Entry price filled in the sizer. Set a stop below entry, then log the decision.</p>`;
  $("sizeToken").value = t.name + " (" + t.symbol.toUpperCase() + ")";
  $("entry").value = t.current_price;
  $("stop").value = (t.current_price * 0.85).toPrecision(4);
  render(); sizePosition();
}

function sizePosition() {
  const acct = Number($("acct").value), risk = Number($("riskPct").value);
  const entry = Number($("entry").value), stop = Number($("stop").value);
  const out = $("sizeOut"), btn = $("logDecision");
  if (!(acct > 0 && risk > 0 && entry > 0 && stop > 0)) {
    out.textContent = "Enter account size, risk percent, entry and stop."; btn.disabled = true; return null;
  }
  if (stop >= entry) {
    out.textContent = "Stop must sit below entry for a long position."; btn.disabled = true; return null;
  }
  const riskUsd = acct * risk / 100;
  const perUnit = entry - stop;
  const units = riskUsd / perUnit;
  const notional = units * entry;
  const capped = notional > acct;
  const finalUnits = capped ? acct / entry : units;
  const finalNotional = finalUnits * entry;
  const maxLoss = finalUnits * perUnit;
  out.textContent =
    "Risk budget: " + fmtUsd(riskUsd) + " (" + risk + "% of account)\n" +
    "Position: " + finalUnits.toLocaleString(undefined,{maximumFractionDigits:2}) + " units, " + fmtUsd(finalNotional) + " notional\n" +
    "Max loss at stop: " + fmtUsd(maxLoss) + " (" + (maxLoss/acct*100).toFixed(2) + "% of account)" +
    (capped ? "\nCapped at account size, no leverage assumed." : "");
  btn.disabled = !selected;
  return { token: $("sizeToken").value, acct, risk, entry, stop, units: finalUnits, notional: finalNotional, maxLoss };
}

async function rpc(method, params) {
  const body = JSON.stringify({ jsonrpc: "2.0", id: 1, method, params });
  let r = await fetch("/api/solana", { method: "POST", headers: {"Content-Type":"application/json"}, body }).catch(() => null);
  if (!r || !r.ok) {
    // Static hosting (GitHub Pages demo): read Solana mainnet directly.
    r = await fetch("https://api.mainnet-beta.solana.com", { method: "POST", headers: {"Content-Type":"application/json"}, body });
  }
  const j = await r.json();
  if (j.error) throw new Error(j.error.message || "RPC error");
  return j.result;
}

async function checkWallet() {
  const addr = $("wallet").value.trim();
  const out = $("walletOut");
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(addr)) {
    out.textContent = "That does not look like a Solana public key. Check the address and try again."; return;
  }
  out.textContent = "Reading Solana mainnet.";
  try {
    const [bal, tokenAccts] = await Promise.all([
      rpc("getBalance", [addr]),
      rpc("getTokenAccountsByOwner", [addr, { programId: "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA" }, { encoding: "jsonParsed" }])
    ]);
    const sol = bal.value / 1e9;
    const solRow = tokens.find(t => t.id === "solana");
    const solUsd = solRow ? sol * solRow.current_price : null;
    const held = tokenAccts.value.filter(a => Number(a.account.data.parsed.info.tokenAmount.uiAmount) > 0).length;
    out.textContent =
      "SOL balance: " + sol.toFixed(4) + " SOL" + (solUsd != null ? " (" + fmtUsd(solUsd) + " at the live CoinGecko SOL price)" : "") + "\n" +
      "Token accounts with a balance: " + held + " of " + tokenAccts.value.length + " total\n" +
      "Read-only check. No signature was requested.";
  } catch (e) {
    out.textContent = "Solana RPC did not answer (" + e.message + "). Try again in a moment.";
  }
}

const LOG_KEY = "longtail-decisions";
const readLog = () => { try { return JSON.parse(localStorage.getItem(LOG_KEY)) || []; } catch { return []; } };
function renderLog() {
  const log = readLog();
  $("logEmpty").hidden = log.length > 0;
  $("exportLog").disabled = !log.length;
  $("logList").innerHTML = log.slice().reverse().map(e =>
    `<li><strong>${e.token}</strong>, ${e.verdict} at score ${e.score}<br>` +
    `Entry ${fmtPrice(e.entry)}, stop ${fmtPrice(e.stop)}, ${fmtUsd(e.notional)} notional, max loss ${fmtUsd(e.maxLoss)}<br>` +
    `<span class="hint">${new Date(e.at).toLocaleString()}</span></li>`).join("");
}

$("logDecision").addEventListener("click", () => {
  const s = sizePosition();
  if (!s || !selected) return;
  const sc = scoreToken(selected);
  const log = readLog();
  log.push({ ...s, verdict: sc.verdict, score: sc.score, reasons: sc.reasons, at: new Date().toISOString(), demo: demoMode });
  localStorage.setItem(LOG_KEY, JSON.stringify(log));
  renderLog();
});
$("exportLog").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(readLog(), null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = "longtail-decisions.json"; a.click();
  URL.revokeObjectURL(a.href);
});
["q","capCeiling","minVol","sortBy"].forEach(id => $(id).addEventListener("input", render));
["acct","riskPct","entry","stop"].forEach(id => $(id).addEventListener("input", sizePosition));
$("refresh").addEventListener("click", loadTape);
$("retry").addEventListener("click", loadTape);
$("demoBtn").addEventListener("click", () => {
  tokens = DEMO; demoMode = true; $("errorState").hidden = true;
  $("feedState").textContent = "Demo data loaded, labelled in every row. Refresh for the live tape.";
  render();
});
$("resetFilters").addEventListener("click", () => {
  $("q").value = ""; $("capCeiling").value = "250000000"; $("minVol").value = "100000"; render();
});
$("checkWallet").addEventListener("click", checkWallet);

if (typeof module !== "undefined") module.exports = { scoreToken };
loadTape().then(async () => {
  if (new URLSearchParams(location.search).has("demo")) {
    const first = visible()[0];
    if (first) selectToken(first.t.id);
    $("wallet").value = "11111111111111111111111111111111";
    await checkWallet();
  }
});
renderLog(); sizePosition();
