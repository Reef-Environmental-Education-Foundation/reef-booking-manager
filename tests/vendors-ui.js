/* Vendor and rate picker: browser tests. SYNTHETIC data, mocked Airtable, no token, no network.
   Run: node tests/vendors-ui.js (needs playwright; set CHROMIUM_PATH if its browser is not installed). */
const { chromium } = require("playwright"); const http = require("http"), fs = require("fs"), path = require("path"), vm = require("vm");
const FX = require("./vendors-fixture.js");
const root = path.join(__dirname, ".."); const win = {}; vm.runInNewContext(fs.readFileSync(path.join(root, "js/config.js"), "utf8"), { window: win });
const C = win.REEF_CONFIG, f = C.F, T = C.T, mk = FX.mk;
let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + m); };
const rk = { reef_program_fee_full_day: 80, reef_program_fee_arr_dep_day: 50, reef_supplies_per_participant: 35, reef_campus_facility_half_day: 140, policy_uplift_pct: 0.05, oceanfirst_boat_halfday: 900, oceanfirst_boat_snorkel_cap: 15, oceanfirst_boats_available: 2, oceanfirst_snorkel_gear: 25, oceanfirst_boat_gratuity: 10, reef_double_kayak: 50, reef_single_kayak: 45, policy_default_staff_kayaks: 2, pennekamp_entrance_bus: 60, policy_free_chap_threshold: 10, paddle_double_kayak: 62, paddle_staff_kayak: 45, pennekamp_entrance: 8, pennekamp_pax_per_vehicle: 6 };
const baseRates = Object.keys(rk).map((k, i) => mk("recRK" + i, { [FX.R.key]: k, [FX.R.num]: rk[k] }));
const ID = { A: "recBKA000000001", BLANK: "recBKB000000001", APPR: "recBKC000000001", SIGNED: "recBKD000000001", LEGACY: "recBKE000000001", REAL: "recBKF000000001", MIX: "recBKG000000001", NOCAP: "recBKH000000001", EARLY: "recBKI000000001" };
const base = o => Object.assign({ [f.status]: "Quoting", [f.arrival]: "2027-05-01", [f.departure]: "2027-05-02", [f.students]: 20, [f.chaps]: 5, [f.boatTrips]: 2, [f.activities]: ["recACTS"], [f.approved]: false, [f.propVer]: 1, [f.total]: 10000, [f.vendorAuto]: 1800, [f.modified]: "2026-11-02T00:00:00.000Z", [f.agreementStatus]: "Not Sent" }, o);
const bookings = [
  mk(ID.A, base({ [f.name]: "ZZZ Picker A", [f.org]: "ZZZ Test", [f.pricingRates]: ["recR8", "recR10", "recR9"], [f.netIncome]: 777.77, [f.margin]: 1234.5, [f.marginPct]: 33.3, [f.totalCost]: 4321.09, [f.staffLabor]: 555.55, [f.manualVendorEst]: undefined })),
  mk(ID.BLANK, base({ [f.name]: "ZZZ Blank", [f.org]: "ZZZ Test", [f.vendorMissing]: "Missing: boat snorkel rate", [f.vendorAuto]: undefined })),
  mk(ID.APPR, base({ [f.name]: "ZZZ Approved", [f.org]: "ZZZ Test", [f.approved]: true, [f.approvedVer]: 1, [f.pricingRates]: ["recR8"] })),
  mk(ID.SIGNED, base({ [f.name]: "ZZZ Signed", [f.org]: "ZZZ Test", [f.agreementStatus]: "Signed", [f.pricingRates]: ["recR8"] })),
  mk(ID.LEGACY, base({ [f.name]: "ZZZ Legacy", [f.org]: "ZZZ Test", [f.pricingModel]: "Legacy (completed)", [f.pricingRates]: ["recR8"] })),
  mk(ID.REAL, base({ [f.name]: "Synthetic Real School - 2027", [f.org]: "Synthetic Real School", [f.pricingRates]: ["recR8"] })),
  mk(ID.MIX, base({ [f.name]: "ZZZ Mixed", [f.org]: "ZZZ Test", [f.activities]: ["recACTS", "recACTD"], [f.pricingRates]: ["recR12", "recR13"], [f.students]: 40, [f.chaps]: 6 })),
  mk(ID.EARLY, base({ [f.name]: "ZZZ Early 2026", [f.org]: "ZZZ Test", [f.arrival]: "2026-06-01", [f.departure]: "2026-06-02" })),
  mk(ID.NOCAP, base({ [f.name]: "ZZZ No Capacity", [f.org]: "ZZZ Test", [f.activities]: ["recACTS", "recACTD"], [f.pricingRates]: ["recR13"] }))
];
Object.keys(f).length; delete bookings[1].fields[f.vendorAuto];
const tbl = {}; Object.keys(T).forEach(k => tbl[T[k]] = []);
tbl[T.bookings] = bookings; tbl[T.vendors] = FX.vendors; tbl[T.activities] = FX.activities; tbl[T.rates] = baseRates.concat(FX.rates);
let patches = [], posts = [], reqs = [], afterPatch = null;
const serve = (writes, testOnly) => http.createServer((q, r) => { const p = path.join(root, q.url === "/" ? "index.html" : q.url.split("?")[0]); fs.readFile(p, (e, d) => { if (e) { r.writeHead(404); r.end(); } else {
  if (p.endsWith("js/config.js")) d = Buffer.from(String(d).replace(/WRITES_ENABLED:\s*(true|false)/, "WRITES_ENABLED: " + !!writes).replace(/vendors: (true|false)/, "vendors: " + !testOnly));
  r.writeHead(200, { "Content-Type": p.endsWith(".js") ? "text/javascript" : p.endsWith(".css") ? "text/css" : "text/html" }); r.end(d); } }); });
const srv = serve(true, true), srvOpen = serve(true, false), srvOff = serve(false, true);
async function mock(pg) {
  await pg.route("https://api.airtable.com/**", async route => { const rq = route.request(), u = rq.url(); reqs.push({ m: rq.method(), u, b: rq.postData() ? JSON.parse(rq.postData()) : null });
    if (/meta\/whoami/.test(u)) return route.fulfill({ json: { id: "usrX", email: "tester@example.org", scopes: ["data.records:read", "data.records:write"] } });
    if (rq.method() === "PATCH") { const b = JSON.parse(rq.postData()), id = u.split("/").pop(), rec = bookings.find(x => x.id === id); patches.push({ id, body: b }); Object.assign(rec.fields, b.fields); rec.fields[f.modified] = "2026-11-03T00:00:00.000Z"; if (afterPatch) afterPatch(rec, b); return route.fulfill({ json: { id, fields: b.fields } }); }
    if (rq.method() === "POST" && !/listRecords/.test(u)) { posts.push(JSON.parse(rq.postData())); return route.fulfill({ json: { records: [{ id: "recLOG" }] } }); }
    const m = u.match(/\/v0\/app\w+\/(tbl\w+)\/listRecords/);
    if (m) { let recs = tbl[m[1]] || []; const body = JSON.parse(rq.postData() || "{}"), mm = /RECORD_ID\(\)='(\w+)'/.exec(body.filterByFormula || ""); if (mm) recs = recs.filter(x => x.id === mm[1]); return route.fulfill({ json: { records: recs } }); }
    route.fulfill({ status: 404, body: "{}" }); });
}
const open = async (br, url, view) => { const pg = await br.newPage({ viewport: { width: 1280, height: 1400 } }); pg.errs = []; pg.on("pageerror", e => pg.errs.push(e.message)); await mock(pg); await pg.goto(url); await pg.fill("#tok", "pat_TEST123"); await pg.click("#go"); await pg.waitForSelector("#main h2"); return pg; };
const goTab = async (pg, id) => { await pg.evaluate(i => REEF_UI.go("booking", i, "vendors"), id); await pg.waitForSelector("#vrPanel"); };
const text = async (pg, sel) => (await pg.textContent(sel)).replace(/\s+/g, " ");
const sleep = ms => new Promise(r => setTimeout(r, ms)); const until = async fn => { for (let n = 0; n < 200 && !fn(); n++) await sleep(50); };
const live = async pg => { await pg.click("#mbLive"); await pg.click("#lvGo"); await pg.waitForSelector("body.live"); };
(async () => {
  await new Promise(r => srv.listen(0, r)); await new Promise(r => srvOpen.listen(0, r)); await new Promise(r => srvOff.listen(0, r));
  const url = "http://localhost:" + srv.address().port + "/", urlOpen = "http://localhost:" + srvOpen.address().port + "/";
  const br = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  let pg = await open(br, url);
  /* ---- Stage 1: read-only panel ---- */
  const getReqs = reqs.filter(r => /listRecords/.test(r.u) && r.b && r.b.fields && r.b.fields.length);
  const rateRead = reqs.filter(r => r.u.includes(T.rates) && r.b && r.b.fields && r.b.fields.length === 14);
  ok(rateRead.length >= 1 && !rateRead[0].b.fields.includes("fldfake"), "adapter: Rates are also read with only the 14 picker fields (restricted read)");
  await goTab(pg, ID.A);
  let panel = await text(pg, "#vrPanel");
  ok(/Vendors and rates/.test(panel) && /Boat snorkel/.test(panel) && /Bravo Charters/.test(panel) && /\$900\.00 \$\/boat\/half-day/.test(panel), "panel: shows the linked per-boat charter with vendor, price and unit");
  ok(/Gear rental/.test(panel) && /bravo snorkel gear 2027/.test(panel) && /Capacity records/.test(panel), "panel: groups linked rates by category (snorkel, gear, capacity)");
  ok(await pg.locator("#vrPanel .chip.c-ok:has-text('Confirmed')").count() >= 1, "panel: status badge on each rate");
  ok(/Vendor rates missing \(auto\):\s*none reported/.test(panel) && /\$1,800\.00/.test(await text(pg, "#vrCost")), "panel: Missing text and Vendor Costs shown");
  await goTab(pg, ID.BLANK);
  panel = await text(pg, "#vrPanel");
  ok(/Vendor rates missing \(auto\): Missing: boat snorkel rate/.test(panel) && (await text(pg, "#vrCost")) === "$0.00" && await pg.locator("#vrNone").count() === 1, "blank booking: shows the Missing text and $0.00, no error");
  ok(await pg.locator("#vrMissing.vr-missing").count() === 1, "blank booking: the Missing text is prominent (red box)");
  ok(pg.errs.length === 0, "no page errors" + pg.errs.join("|"));
  await pg.close();
  /* ---- Stage 2: picker (Sandbox) ---- */
  pg = await open(br, url); await goTab(pg, ID.A);
  ok(await pg.inputValue("#vr_snorkel") === "recVB|boat", "picker: pre-selects the vendor whose rate records are linked now");
  const optTexts = await pg.$$eval("#vr_snorkel option", os => os.map(o => o.textContent));
  ok(optTexts.some(t => /Alpha Marine \(per person\).*\$75\.00 \$\/person.*pending vendor confirmation.*confirm before booking.*capacity 30/.test(t)) && optTexts.some(t => /Bravo Charters \(per boat charter\).*\$900\.00 \$\/boat\/half-day.*capacity 15/.test(t)), "picker: each option shows vendor, price, unit, status, confirm-before tag and capacity");
  ok(!optTexts.some(t => /Zulu|Yankee/.test(t)), "picker: Placeholder - Not Real and Not Available rates are hidden");
  ok(await pg.locator("#vrPanel select").count() === 2 && await pg.locator("#vr_gear").count() === 1, "picker: a snorkel booking gets snorkel and gear categories (not dive, kayak or Pennekamp)");
  ok(await pg.locator("#vrDyn .diff").count() === 0 && !(await pg.isVisible("#vrReset")), "picker: nothing pending shows no change table");
  await pg.selectOption("#vr_snorkel", "recVA|pp");
  let pn = await text(pg, "#vrPanel");
  ok(/Check-in 8:30 AM\. Gear included\. REEF staff free\./.test(pn) && /Capacity: 30 passengers per trip/.test(pn) && await pg.locator("[data-slot=snorkel] .vr-opt .chip.c-pend").count() === 1, "picker: notes (check-in, inclusions), capacity and the yellow Pending badge appear beside the choice");
  const dyn = await text(pg, "#vrDyn");
  ok(/What would change/.test(dyn) && /bravo_snorkel_half_day_charter_2027/.test(dyn) && /alpha_snorkel_pp_2027/.test(dyn) && /Pricing Rates/.test(dyn), "picker: change table lists the old and new rate records");
  ok(await pg.locator("#vrSwitch").count() === 1 && /per boat to per person/.test(await text(pg, "#vrSwitch")) && /bravo_snorkel_gear_2027/.test(await text(pg, "#vrSwitch")) && /bravo_snorkel_capacity/.test(await text(pg, "#vrSwitch")), "picker: per-boat to per-person shows the leftover records notice (charter, gear, capacity)");
  ok(await pg.locator("#vrPanel .chgtag").count() === 1, "picker: changed category is marked 'changed, not saved'");
  ok(patches.length === 0 && posts.length === 0 && (await pg.locator("#vrSave, #vrReview").count()) === 0, "Sandbox: nothing is written and there is no save button");
  await pg.selectOption("#vr_snorkel", "recVB|boat"); ok(await pg.locator("#vrDyn .diff").count() === 0, "picker: choosing the original vendor again clears the change (no duplicate link)");
  await pg.selectOption("#vr_gear", "recVA|set"); ok(/alpha_gear_full_2027/.test(await text(pg, "#vrDyn")) && /bravo_snorkel_gear_2027/.test(await text(pg, "#vrDyn")), "picker: gear choice replaces the old gear record and leaves the snorkel record alone");
  await pg.click("#vrReset"); ok(await pg.inputValue("#vr_gear") === "recVB|set" || (await pg.inputValue("#vr_gear")) === "__current" || (await pg.locator("#vrDyn .diff").count()) === 0, "picker: Discard choices clears every pending change");
  await pg.close();
  pg = await open(br, url); await goTab(pg, ID.EARLY);
  ok(await pg.inputValue("#vr_snorkel") === "none", "picker: a booking with nothing linked starts at 'no vendor'");
  await pg.selectOption("#vr_snorkel", "recVD|pp");
  ok(/Rate sheet dated Jan 1, 2027, after this arrival/.test(await text(pg, "#vrPanel")) && await pg.locator("#vrPanel .vr-amber").count() >= 1, "dates: only-after-arrival rates are still listed with the amber 'rate sheet dated <date>, after this arrival' note");
  await pg.selectOption("#vr_snorkel", "recVA|pp");
  ok(/Alpha snorkel per person \(2026 sheet\)/.test(await text(pg, "#vrPanel")) && !/after this arrival/.test(await text(pg, "[data-slot=snorkel] .vr-opt")), "dates: a 2026 arrival is offered the 2026 sheet");
  await pg.close();
  /* ---- Stage 3: capacity ---- */
  pg = await open(br, url); await goTab(pg, ID.A); await pg.selectOption("#vr_snorkel", "recVA|pp");
  let dy = await text(pg, "#vrDyn");
  ok(/students \+ chaperones \(25\) are used as the snorkeler count/.test(dy) && /Snorkelers \(25\) fit Alpha Marine's snorkel capacity of 30/.test(dy), "capacity: blank # Snorkelers uses students + chaperones and says so");
  ok(/2 boat trips\. Capacity is per trip.*how the group is split/.test(dy), "capacity: trips > 1 flags per-trip capacity and the unknown split");
  await pg.fill("#vr_snorkelers", "35"); dy = await text(pg, "#vrDyn");
  ok(/Snorkelers \(35\) are over Alpha Marine's snorkel capacity of 30/.test(dy) && await pg.locator("#vrDyn .vr-amberbox").count() >= 1, "capacity: snorkelers over capacity warn in amber");
  ok(patches.length === 0, "capacity: a capacity warning never writes or blocks anything");
  await pg.fill("#vr_snorkelers", "x"); ok(/Whole number required/.test(await text(pg, "#vrDyn")), "counts: invalid # Snorkelers shows an inline error");
  await pg.fill("#vr_snorkelers", ""); ok(/students \+ chaperones/.test(await text(pg, "#vrDyn")), "counts: clearing # Snorkelers means not set again");
  await pg.close();
  pg = await open(br, url); await goTab(pg, ID.MIX); await pg.selectOption("#vr_snorkel", "recVA|pp"); await pg.selectOption("#vr_dive", "recVA|set");
  ok(/Dive pricing is entered manually for now/.test(await text(pg, "#vrPanel")) && !/dive (total|cost)[^.]{0,20}\$/i.test(await text(pg, "#vrPanel")), "dive: informational line shown, no dive total computed");
  await pg.fill("#vr_snorkelers", "15"); await pg.fill("#vr_divers", "25"); dy = await text(pg, "#vrDyn");
  ok(/Snorkelers \(15\) fit Alpha Marine's snorkel capacity of 30/.test(dy) && /Divers \(25\) are over Alpha Marine's dive capacity of 20/.test(dy), "mixed capacity: snorkelers checked against snorkel capacity, divers against dive capacity");
  ok(/Mixed group: 15 snorkelers \+ 25 divers = 40, over the lower of the two capacities \(20\)/.test(dy) && /mixed-trip|mixed trip may be lower/.test(dy), "mixed capacity: combined headcount against the lower capacity, with the mixed-boat caveat");
  await pg.fill("#vr_divers", "5"); ok(/Divers \(5\) fit/.test(await text(pg, "#vrDyn")) && /Mixed group: 20 people against the lower of the two capacities \(20\)/.test(await text(pg, "#vrDyn")), "mixed capacity: a mixed group that fits is still flagged as a warning");
  await pg.selectOption("#vr_snorkel", "recVD|pp"); await pg.selectOption("#vr_dive", "recVD|set"); await pg.fill("#vr_divers", "4"); dy = await text(pg, "#vrDyn");
  ok(/Delta Dives: dive capacity not on file/.test(dy) && /Snorkelers \(15\) fit Delta Dives's snorkel capacity of 40/.test(dy), "capacity: a vendor with no dive capacity record says 'capacity not on file'");
  await pg.close();
  pg = await open(br, url); await goTab(pg, ID.NOCAP);
  ok(/Dive pricing is entered manually/.test(await text(pg, "#vrPanel")) && await pg.locator("#vr_dive").count() === 1, "dive category appears when dive rates are already linked");
  await pg.close();
  /* ---- Stage 4: preview in the page ---- */
  pg = await open(br, url); await goTab(pg, ID.A); await pg.selectOption("#vr_snorkel", "recVA|pp");
  let pvt = await text(pg, "#vrPrev");
  ok(/Vendor costs\s*\$1,800\.00\s*\$1,325\.00/.test(pvt) && /Total package price\s*\$10,000\.00\s*\$9,501\.25/.test(pvt), "preview: Vendor Costs and Total Package Price before and after");
  ok(/25 people × \$75\.00 × 2 trips = \$3,750\.00/.test(await text(pg, "#vrDyn")) && /Sales tax is calculated by Airtable/.test(pvt + await text(pg, "#vrDyn")), "preview: per-person line is spelled out and tax is called out");
  await pg.selectOption("#vr_snorkel", "recVB|boat"); await pg.selectOption("#vr_gear", "recVA|set");
  ok(/alpha_gear_full_2027/.test(await text(pg, "#vrDyn")) && await pg.locator("#vrPrev").count() === 1, "preview: a gear-only change on a per-boat booking is listed as a rate change");
  const internalRe = /777\.77|1,234\.50|33\.3|4,321\.09|555\.55|Net income|margin|Total program cost|Staff labor/i;
  await pg.selectOption("#roleSel", "rose"); await pg.waitForSelector("#vrPanel"); ok(!internalRe.test(await text(pg, "#vrPanel")) && !internalRe.test(await text(pg, "#vrDyn")), "Pricing view: the panel shows vendor cost and the customer total only, never margin, net income or total program cost");
  await pg.selectOption("#roleSel", "staff"); await pg.waitForSelector("#vrPanel"); ok(!internalRe.test(await text(pg, "#vrPanel")), "staff view: panel carries no internal fields");
  ok(win.REEF_CONFIG.INTERNAL_KEYS.every(k => !(k in { vendorAuto: 1, pricingRates: 1, divers: 1, snorkelers: 1, vendorMissing: 1, total: 1 })), "the fields the panel reads (Vendor Costs, Total Package Price, Missing, counts, links) are not in INTERNAL_KEYS");
  await pg.close();
  /* ---- Stage 5: Live, confirm box, guarded save ---- */
  const resetRec = (id, fields) => { const r = bookings.find(x => x.id === id); Object.assign(r.fields, fields); };
  const review = async (pg) => { await pg.click("#vrReview"); await pg.waitForSelector("#confirmDlg[open]"); return text(pg, "#confirmDlg"); };
  pg = await open(br, url); await goTab(pg, ID.A); await live(pg); await goTab(pg, ID.A);
  ok(await pg.locator("#vrReview").count() === 0, "Live: no Review button until something changes");
  await pg.selectOption("#vr_snorkel", "recVA|pp");
  ok(!(await pg.isDisabled("#vrReview")), "Live: Review change appears once a change is picked");
  let dg = await review(pg);
  ok(/Boat snorkel: bravo_snorkel_half_day_charter_2027 -> alpha_snorkel_pp_2027/.test(dg) && /Vendor costs\s*\$1,800\.00\s*\$1,325\.00/.test(dg) && /Total package price\s*\$10,000\.00\s*\$9,501\.25/.test(dg), "confirm box: category, old rate to new rate, and cost before and after");
  ok(/no longer apply and are removed in this same save: bravo_snorkel_half_day_charter_2027, bravo_snorkel_gear_2027, bravo_snorkel_capacity/.test(dg), "confirm box: the leftover records are listed");
  ok(/Snorkelers \(25\) fit Alpha Marine/.test(await text(pg, "#vrDyn")) && /Capacity warnings/.test(dg) && /2 boat trips/.test(dg) && !/over Alpha/.test(dg), "confirm box: capacity warnings are repeated (here only the per-trip split flag; 25 fit 30)");
  ok(await pg.isDisabled("#cfSave") && /Pending vendor confirmation \(test record, no tick needed\)/.test(dg) && await pg.locator("#confirmDlg .vrAck").count() === 0, "confirm box: Save is disabled until a reason is typed; a ZZZ record needs no Pending tick");
  await pg.fill("#cfReason", "too short"); ok(await pg.isDisabled("#cfSave"), "confirm box: a reason under 10 characters keeps Save disabled");
  await pg.fill("#cfReason", "Test: pick Alpha for the boat snorkel");
  afterPatch = (rec) => { rec.fields[f.total] = 9501.25; rec.fields[f.vendorAuto] = 1325; };
  await pg.click("#cfSave"); await pg.waitForSelector("#vrVerify", { timeout: 20000 });
  ok(patches.length === 1 && patches[0].id === ID.A && JSON.stringify(patches[0].body.fields[f.pricingRates]) === '["recR1"]' && Object.keys(patches[0].body.fields).length === 1 && patches[0].body.typecast === false, "save: ONE PATCH, the full Pricing Rates array [Alpha per person] (leftovers gone), typecast false");
  ok(posts.length === 1 && posts[0].records[0].fields[win.ReefData ? "x" : "fldQPFJ8Rs7hawYJ0"] === "Other" && /Pricing Rates/.test(posts[0].records[0].fields.fldyfBpgjI99tPxqR), "save: one Communications Log row");
  ok(/Airtable and the calculator agree/.test(await text(pg, "#vrSaved")) && /\$9,501\.25/.test(await text(pg, "#vrVerify")), "after save: re-reads Airtable and shows the recalculated total next to the mirror's");
  ok(await pg.inputValue("#vr_snorkel") === "recVA|pp" && /alpha snorkel pp 2027/.test(await text(pg, "#vrPanel")), "after save: the panel shows the new link from Airtable");
  // switch to a different vendor: no leftover record of the previous one
  await pg.selectOption("#vr_snorkel", "recVD|pp"); dg = await review(pg); ok(/alpha_snorkel_pp_2027 -> delta_dives_snorkel_pp_2027/.test(dg) && !/no longer apply/.test(dg), "switch vendor (same model): old vendor replaced, no leftover notice");
  await pg.fill("#cfReason", "Test: switch to the other vendor"); afterPatch = (rec) => { rec.fields[f.total] = 9999; rec.fields[f.vendorAuto] = 1; };
  await pg.click("#cfSave"); await until(() => patches.length >= 2); await pg.waitForFunction(() => /9,999\.00/.test((document.querySelector("#vrVerify")||{}).textContent||""), null, { timeout: 20000 });
  ok(JSON.stringify(patches[1].body.fields[f.pricingRates]) === '["recR12"]', "save: switching vendor leaves no record of the old vendor linked");
  ok(/differs from the calculator/.test(await text(pg, "#vrSaved")), "after save: a difference between the mirror and Airtable is shown and attributed to Airtable");
  // counts only
  await pg.fill("#vr_divers", "6"); dg = await review(pg); ok(/# Divers<\/b>|# Divers: \(blank\) -> 6/.test(await pg.innerHTML("#vrCfList") ) || /# Divers/.test(dg), "counts: # Divers change opens the confirm box"); await pg.fill("#cfReason", "Test: six divers in the group");
  afterPatch = null; await pg.click("#cfSave"); await until(() => patches.length >= 3); await pg.waitForFunction(() => /Checked \d+ time/.test((document.querySelector("#vrSaved")||{}).textContent||""), null, { timeout: 20000 });
  ok(patches.length === 3 && JSON.stringify(Object.keys(patches[2].body.fields)) === JSON.stringify([f.divers]) && patches[2].body.fields[f.divers] === 6, "save: a counts-only save PATCHes only # Divers");
  await pg.close();
  resetRec(ID.A, { [f.pricingRates]: ["recR8", "recR10", "recR9"], [f.total]: 10000, [f.vendorAuto]: 1800 }); delete bookings.find(x => x.id === ID.A).fields[f.divers];
  // approved
  pg = await open(br, url); await goTab(pg, ID.APPR); await live(pg); await goTab(pg, ID.APPR); await pg.selectOption("#vr_snorkel", "recVA|pp");
  ok(/Saving will un-approve this proposal, bump the Proposal Version and alert Martha in Slack; the live page stays up until re-approved and republished\./.test(await text(pg, "#vrDyn")), "approved: the un-approve warning shows in the panel");
  dg = await review(pg); await pg.fill("#cfReason", "Test: approved booking vendor change");
  ok(await pg.isDisabled("#cfSave") && await pg.locator("#confirmDlg .vrAck").count() === 1, "approved: Save stays disabled until the un-approve box is ticked");
  await pg.check("#confirmDlg .vrAck"); afterPatch = rec => { rec.fields[f.approved] = false; rec.fields[f.propVer] = 2; rec.fields[f.total] = 1; };
  ok(!(await pg.isDisabled("#cfSave")), "approved: ticking the box enables Save"); await pg.click("#cfSave"); await pg.waitForSelector("#vrSaved .note, #vrSaved .warn", { timeout: 20000 });
  await pg.waitForFunction(() => /Observed in Airtable/.test(document.querySelector("#vrSaved").textContent), null, { timeout: 20000 });
  ok(/Predicted: Approved to Share off, Proposal Version 2\. Observed in Airtable: Approved to Share off, Proposal Version 2\. ✓ As predicted/.test(await text(pg, "#vrSaved")), "approved: after save shows predicted vs observed approval and Proposal Version");
  await pg.close(); afterPatch = null; resetRec(ID.APPR, { [f.approved]: false === 1, [f.propVer]: 1, [f.pricingRates]: ["recR8"], [f.total]: 10000 }); bookings.find(x => x.id === ID.APPR).fields[f.approved] = true;
  pg = await open(br, url); await goTab(pg, ID.APPR); await live(pg); await goTab(pg, ID.APPR); await pg.fill("#vr_divers", "4");
  ok(/Saving will un-approve this proposal, bump the Proposal Version and alert Martha in Slack; the live page stays up until re-approved and republished\./.test(await text(pg, "#vrDyn")), "approved: # Divers alone shows the un-approve warning");
  dg = await review(pg); await pg.fill("#cfReason", "Test: approved booking count change");
  ok(await pg.isDisabled("#cfSave") && await pg.locator("#confirmDlg .vrAck").count() === 1, "approved: a counts-only save needs the un-approve box ticked before Save enables");
  await pg.close();
  // signed and legacy
  for (const [id, re, nm] of [[ID.SIGNED, /Contract Status Signed/, "Signed"], [ID.LEGACY, /Legacy \(completed\)/, "Legacy (completed)"]]) {
    pg = await open(br, url); await goTab(pg, id); await live(pg); await goTab(pg, id); await pg.selectOption("#vr_snorkel", "recVA|pp"); dg = await review(pg); await pg.fill("#cfReason", "Test: change on a locked booking");
    ok(re.test(dg) && await pg.isDisabled("#cfSave") && await pg.locator("#confirmDlg .vrAck").count() === 1, nm + ": the extra explicit tick is required before Save");
    await pg.check("#confirmDlg .vrAck"); ok(!(await pg.isDisabled("#cfSave")), nm + ": ticking it enables Save"); await pg.click("#cfCancel"); await pg.close();
  }
  patches.length = 0; posts.length = 0;
  // real booking, test-only ON: blocked with the reason
  pg = await open(br, url); await goTab(pg, ID.REAL); await live(pg); await goTab(pg, ID.REAL); await pg.selectOption("#vr_snorkel", "recVA|pp");
  ok(await pg.isDisabled("#vrReview") && /Only ZZZ test records may be saved live right now/.test(await text(pg, "#vrBlock")), "REAL_WRITES: a real booking cannot be saved live when vendors is switched off");
  await pg.close();
  // real booking, vendors OPEN (served copy of config only): Pending needs the acknowledgment
  pg = await open(br, urlOpen); await goTab(pg, ID.REAL); await live(pg); await goTab(pg, ID.REAL); await pg.selectOption("#vr_snorkel", "recVA|pp"); dg = await review(pg); await pg.fill("#cfReason", "Test: pending rate on a real booking");
  ok(/Pending vendor confirmation: alpha_snorkel_pp_2027/.test(dg) && await pg.isDisabled("#cfSave") && await pg.locator("#confirmDlg .vrAck").count() === 2 && await pg.locator("#realNotice").count() === 1, "Pending: saving a pending rate on a real booking needs the pending tick and the right-booking tick, with the red notice");
  for (const box of await pg.locator("#confirmDlg .vrAck").all()) await box.check(); ok(!(await pg.isDisabled("#cfSave")), "Pending: ticking it enables Save"); await pg.click("#cfCancel");
  await pg.selectOption("#vr_snorkel", "recVD|pp"); dg = await review(pg); await pg.fill("#cfReason", "Test: confirmed rate on a real booking");
  ok(await pg.locator("#confirmDlg .vrAck").count() === 1 && await pg.isDisabled("#cfSave"), "real booking, confirmed rate: still needs the right-booking tick"); await pg.check("#confirmDlg .vrAck"); ok(!(await pg.isDisabled("#cfSave")), "real booking: ticking it enables Save"); await pg.click("#cfCancel");
  ok(patches.length === 0, "nothing was written by the cancelled reviews"); await pg.close();
  // idle / back to Sandbox hides the review button
  pg = await open(br, url); await goTab(pg, ID.A); await live(pg); await goTab(pg, ID.A); await pg.selectOption("#vr_snorkel", "recVD|pp"); await pg.click("#mbBack");
  ok(await pg.locator("#vrReview").count() === 0 && /Sandbox: nothing was saved/.test(await text(pg, "#vrDyn")), "Back to Sandbox: the Review button goes away and typed choices stay, marked not saved");
  await pg.close();
  // phone width, errors, no writes from sandbox/off builds
  pg = await open(br, url); await goTab(pg, ID.A); await pg.setViewportSize({ width: 390, height: 900 }); await pg.selectOption("#vr_snorkel", "recVA|pp");
  ok(await pg.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), "phone width: the picker has no sideways scroll");
  ok(pg.errs.length === 0, "no page errors in the picker" + pg.errs.join("|")); await pg.close();
  const offUrl = "http://localhost:" + srvOff.address().port + "/"; patches.length = 0; pg = await open(br, offUrl); await goTab(pg, ID.A); await pg.selectOption("#vr_snorkel", "recVA|pp");
  ok(await pg.isDisabled("#mbLive") && await pg.locator("#vrReview").count() === 0 && patches.length === 0, "writes-off build: Live switch disabled, no Review button, no write");
  ok(await pg.evaluate(async () => { try { await ReefData._patch("tbl", "rec", {}); return false; } catch (e) { return /disabled|Not in Live/.test(e.message); } }), "writes-off build: the adapter write path still refuses");
  await pg.close();
  const cfgText = fs.readFileSync(path.join(root, "js/config.js"), "utf8");
  ok(/REAL_WRITES: \{ edit: true, vendors: true, contract: false \}/.test(cfgText) && !/EDITABLE:[\s\S]*pricingRates/.test(cfgText.split("EDIT_GROUPS")[0].split("EDITABLE:")[1] || ""), "config: contract still closed for real bookings; Pricing Rates is not in EDITABLE");
  // ==== END OF STAGES ====
  await br.close(); srv.close(); srvOpen.close(); srvOff.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
