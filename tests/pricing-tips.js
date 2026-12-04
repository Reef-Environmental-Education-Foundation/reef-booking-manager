/* Gratuity mirror: follows the rate records linked to the booking. Made-up numbers. */
const fs = require("fs"), path = require("path"), vm = require("vm");
const ctx = { window: { ReefData: { FX: { rates: { key: "k", cur: "c", num: "n" } } } } };
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "js", "pricing.js"), "utf8"), ctx);
const P = ctx.window.ReefPricing;
let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + m); };
const row = (id, k, c) => ({ id, fields: { k, c } });
P.load([row("recOld", "oceanfirst_boat_gratuity", 9), row("recB", "standard_boat_gratuity", 3), row("recG", "standard_gbb_gratuity", 4), row("recK", "standard_kayak_gratuity", 2)]);
let t = P.tipsFor({ rateIds: ["recB", "recG", "recK"] });
ok(t.boat === 3 && t.gbb === 4 && t.kayak === 2, "linked standard tips are used by kind");
t = P.tipsFor({ rateIds: ["recB", "recOld"] });
ok(t.boat === 9, "two boat tips linked: highest wins, as in Airtable");
t = P.tipsFor({ rateIds: ["recSomethingElse"] });
ok(t.boat === 0 && t.kayak === 0, "rates linked but no tip record: no tip");
ok(P.tipsFor({ rateIds: [] }).boat === 9 && P.tipsFor({}).kayak === 0, "no links: older boat rate, no kayak tip");
console.log("\n" + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
