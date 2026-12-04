/* Unit tests for js/gate.js and the per-feature gates. Synthetic names only; nothing is sent. Run: node tests/gate.js */
const fs = require("fs"), path = require("path"), vm = require("vm"), root = path.join(__dirname, "..");
let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + m); };
const load = over => { const ctx = { window: {}, console }; vm.createContext(ctx);
  for (const f of ["config", "gate", "edits", "contract"]) vm.runInContext(fs.readFileSync(path.join(root, "js", f + ".js"), "utf8"), ctx);
  Object.assign(ctx.window.REEF_CONFIG, over || {}); return ctx.window; };
const FEATURES = ["edit", "vendors", "contract"];
let w = load(); const G = () => w.ReefGate;
ok(FEATURES.every(k => w.REEF_CONFIG.REAL_WRITES[k] === (k !== "contract")), "ships with edit and vendors open, contract closed");
ok(FEATURES.every(k => G().check(k, "ZZZ A").ok && !G().check(k, "ZZZ A").isReal), "ZZZ record allowed for every feature");
ok(FEATURES.every(k => G().check(k, "Real School").ok === (k !== "contract")), "by default a real record is open for edit and vendors, not contract");
for (const open of FEATURES) {
  w = load({ REAL_WRITES: Object.assign({ edit: false, vendors: false, contract: false }, { [open]: true }) });
  ok(FEATURES.every(k => G().check(k, "Real School").ok === (k === open)) && G().check(open, "Real School").isReal, "opening " + open + " opens only " + open);
}
w = load({ WRITES_ENABLED: false, REAL_WRITES: { edit: true, vendors: true, contract: true } });
ok(FEATURES.every(k => !G().check(k, "ZZZ A").ok && !G().check(k, "Real School").ok), "master switch off blocks everything");
w = load({ REAL_WRITES: { edit: "yes" } }); ok(!G().check("edit", "Real School").ok && !G().check("unknown", "Real School").ok, "only an exact true opens a feature; unknown features stay closed");
(async () => {
  w = load({ REAL_WRITES: { edit: true, vendors: false, contract: true } }); w.ReefMode = { isLive: () => true };
  let writes = 0; w.ReefData = { hasToken: () => true, capabilities: () => ({ canWrite: true }), _patch: async () => writes++, _create: async () => writes++ };
  const F = w.REEF_CONFIG.F, b = { id: "recX", raw: { [F.name]: "Real School" } };
  const rejects = async fn => { try { await fn(); return false; } catch (e) { return /right booking/.test(e.message); } };
  ok(await rejects(() => w.ReefEdits.commit(b, { ok: true }, { mode: "live", confirmed: true, reason: "A long enough reason" })), "edit: real booking without the extra tick is refused");
  ok(await rejects(() => w.ReefContract.request(b, { confirmed: true })), "contract: real booking without the extra tick is refused");
  ok(writes === 0, "nothing was written");
  console.log("\n" + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
})();
