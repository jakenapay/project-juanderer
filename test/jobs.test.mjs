// Jobs: a new job starts on its own (only the brand's job types), the top chip shows it,
// and what you're carrying shows on the bike: the passenger behind you, the brand's box in delivery.
// A delivery runs auto job → pick up at the store (with its big sign) → deliver → points → the next one starts.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { launch, serve, openGame, baseSave, BRAND_ID } from "./helpers.mjs";

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const MODES = [
  { mode: "default", service: "delivery", allowed: ["parcel"], words: ["Parcel"] },
  { mode: "sample-parcel", service: "delivery", allowed: ["parcel"], words: ["Parcel"] },
  { mode: "sample-ride", service: "passenger", allowed: ["taxi"], words: ["Passenger"] },
];

for (const { mode, service, allowed, words } of MODES) {
  test(`${mode}: a job starts on its own, and the top chip shows it`, { timeout: 150000 }, async () => {
    const s = await serve(mode);
    try {
      const { page, errors, snap, until } = await openGame(browser, s.url, { id: BRAND_ID[mode] });
      assert.equal((await snap()).brand.service, service);
      await until(() => !!window.__snap().job, null, 60000);
      const v = await snap();
      assert.ok(allowed.includes(v.job.type), "auto job: " + v.job.type);
      assert.equal(v.job.stage, "pickup");
      assert.equal(v.box, v.job.type === "parcel", "the box rides along only for a parcel job");
      assert.ok(words.some(w => v.job.label.startsWith(w)), v.job.label);
      assert.equal(await page.$("#jobsMenu"), null, "no jobs panel: the job chip guides you");
      const chip = await page.textContent("#jobChip");
      assert.ok(!/jeepney|garbage|taho|ice cream|school|cargo|dealership|paint|\$/i.test(chip), chip);
      // the old 1/2/3 keys do nothing
      for (const n of [1, 2, 3]) await page.keyboard.press("Digit" + n);
      await page.waitForTimeout(200);
      assert.equal((await snap()).job.label, v.job.label, "the job didn't change");
      await page.close();
      assert.deepEqual(errors, []);
    } finally { await s.close(); }
  });
}

// the whole loop, with the test harness's goTo placing the bike at each end
test("delivery: auto job → store beam + arrow → pick up → deliver → points → next job", { timeout: 180000 }, async () => {
  const s = await serve("sample-parcel");
  try {
    const { page, errors, snap, until } = await openGame(browser, s.url, { id: BRAND_ID["sample-parcel"], save: baseSave() });
    const goTo = T => page.evaluate(({ x, z }) => window.__goTo(x, z), T);
    await until(() => { const v = window.__snap(); return v.job && v.store; }, null, 60000);
    const a = await snap();
    assert.equal(a.points, 0);
    assert.ok(a.job.S, "the job knows its store");
    assert.deepEqual([a.store.x, a.store.z], [a.job.S.x, a.job.S.z], "the beam stands on the store");
    const aim = (v, T) => { const d = Math.atan2(T.x - v.px, T.z - v.pz) - v.arrow.yaw; return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))); };
    assert.ok(a.arrow, "a guide arrow by the rider");
    assert.ok(Math.hypot(a.arrow.x - a.px, a.arrow.z - a.pz) < 6.5, "the arrow stays next to the bike");
    assert.ok(aim(a, a.job.P) < 0.1, "and points at the pickup spot in front of the store");
    assert.match(await page.textContent("#jobChip"), /pts/);
    await goTo(a.job.P);
    await until(() => window.__snap().job?.stage === "drop", null, 20000);
    assert.equal((await snap()).store, null, "the beam goes once the order is picked up");
    const c = await snap(); assert.ok(!c.arrow || aim(c, c.job.D) < 0.1, "then the arrow points at the house");
    // every toast shown, so the delivery's one can be read even after the next job's toast replaces it
    await page.evaluate(() => { window.__toasts = []; new MutationObserver(() => { const t = document.body.innerText.match(/\+\d+ pts · [^\n]*/); if (t) window.__toasts.push(t[0]); }).observe(document.body, { childList: true, subtree: true, characterData: true }); });
    await goTo(c.job.D);
    await until(() => !window.__snap().job, null, 20000);
    const b = await snap();
    const LABEL = { 200: "Super fast!", 150: "Fast", 100: "On time", 50: "Late" };
    assert.ok(b.points in LABEL, "points come from the fixed table: " + b.points);
    const toasts = await page.evaluate(() => window.__toasts);
    assert.ok(toasts.some(t => t.startsWith("+" + b.points + " pts · " + LABEL[b.points] + " · ")), "the toast names the tier: " + JSON.stringify(toasts));
    assert.equal(b.jobsDone, 1);
    assert.equal(await page.textContent("#cash"), Math.round(b.points).toLocaleString() + " pts");
    await until(() => !!window.__snap().job, null, 30000);
    assert.equal((await snap()).job.stage, "pickup", "the next delivery started on its own");
    await page.close(); assert.deepEqual(errors, []);
  } finally { await s.close(); }
});

// a delivery runs from a restaurant to a house: let one start, then look around each end of it
test("delivery: picked up at a restaurant, dropped off at a house", { timeout: 240000 }, async () => {
  const s = await serve("sample-parcel"), id = BRAND_ID["sample-parcel"];
  try {
    const { page, errors, snap, until } = await openGame(browser, s.url, { id, save: baseSave() });
    await until(() => !!window.__snap().job, null, 60000);
    const { job } = await snap();
    assert.ok(job && job.type === "parcel" && job.stage === "pickup", JSON.stringify(job));
    assert.equal(job.marker, "parcel");
    await page.close(); assert.deepEqual(errors, []);
    const near = (a, x, z) => Math.hypot(a[0] - x, a[1] - z);
    const at = async spot => { const g = await openGame(browser, s.url, { id, save: baseSave({ x: spot.x, z: spot.z }) }); const v = await g.snap(); await g.page.close(); assert.deepEqual(g.errors, []); return v; };
    const p = await at(job.P);
    assert.ok(p.places.food.some(f => f.kind === "restaurant" && near([f.x, f.z], job.P.x, job.P.z) < 22), "a restaurant at the pickup: " + JSON.stringify(p.places.food));
    const d = await at(job.D);
    assert.ok(d.houses.all.some(h => near([h[0], h[2]], job.D.x, job.D.z) < 26), "a house at the drop-off");
  } finally { await s.close(); }
});
