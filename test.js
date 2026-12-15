const assert = require("assert");
// scoreToken lives in browser code; stub the DOM bits it does not use.
global.document = { querySelectorAll: () => [], getElementById: () => ({ addEventListener(){}, style:{}, textContent:"", innerHTML:"", hidden:false, value:"", disabled:false }) };
global.localStorage = { getItem: () => null, setItem(){} };
global.location = { search: "" };
global.fetch = () => Promise.reject(new Error("offline in test"));
const src = require("fs").readFileSync(__dirname + "/public/app.js", "utf8");
const scoreToken = new Function(src + "; return scoreToken;")();
const good = scoreToken({market_cap:8e7,total_volume:2e7,price_change_percentage_24h:5,ath_change_percentage:-70});
assert(good.verdict === "Trade" && good.score >= 65, "liquid long-tail scores Trade: " + JSON.stringify(good));
const bad = scoreToken({market_cap:5e5,total_volume:2000,price_change_percentage_24h:80,ath_change_percentage:-5});
assert(bad.verdict === "Avoid", "dust vertical token scores Avoid: " + JSON.stringify(bad));
const mid = scoreToken({market_cap:3e8,total_volume:3e6,price_change_percentage_24h:-10,ath_change_percentage:-50});
assert(mid.score > bad.score && mid.score < good.score, "ordering holds");
console.log("3 scoring tests pass", good.score, mid.score, bad.score);
