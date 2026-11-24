// The service mode: the J panel (with 1/2/3) and AFK cruise only ever offer the brand's job types, in all three modes,
// and what you're carrying shows on the bike: the passenger behind you, the brand's box in delivery.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { launch, serve, openGame, baseSave, BRAND_ID } from "./helpers.mjs";

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const MODES = [
  { mode: "default", service: "both", allowed: ["taxi", "parcel"], words: ["Passenger", "Parcel"] },
  { mode: "sample-parcel", service: "delivery", allowed: ["parcel"], words: ["Parcel"] },
  { mode: "sample-ride", service: "passenger", allowed: ["taxi"], words: ["Passenger"] },
];

for (const { mode, service, allowed, words } of MODES) {
  test(`${service}: J panel offers and 1/2/3`, { timeout: 150000 }, async () => {
    const s = await serve(mode);
    try {
      const { page, errors, snap } = await openGame(browser, s.url, { id: BRAND_ID[mode] });
      assert.equal((await snap()).brand.service, service);
      const cards = () => page.$$eval("#jobsMenu .job b", els => els.map(e => e.textContent));
      await page.keyboard.press("KeyJ"); await page.waitForTimeout(300);
      for (let round = 0; round < 8; round++) {                                 // many rounds of offers: random, so look more than once
        const types = (await snap()).offers, labels = await cards();
        assert.ok(types.length >= 1 && types.length <= 3, "offers: " + types);
        assert.ok(types.every(t => allowed.includes(t)), "offered " + types);
        assert.equal(labels.length, types.length, "a card for each offer, no teasers for removed jobs");
        assert.ok(labels.every(l => words.some(w => l.startsWith(w))), labels.join());
        if (service === "both") assert.deepEqual([...new Set(types)].sort(), ["parcel", "taxi"], "both kinds on the board");
        await page.click("#jobsMenu .menu-back:last-child"); await page.waitForTimeout(80);
      }
      // nothing about removed vehicles or jobs anywhere in the panel
      assert.ok(!/jeepney|garbage|taho|ice cream|school|cargo|dealership|paint/i.test(await page.textContent("#jobsMenu")));
      // each number key takes the offer in that slot
      for (const n of [1, 2, 3]) {
        const offered = (await snap()).offers;
        await page.keyboard.press("Digit" + n); await page.waitForTimeout(250);
        const v = await snap();
        assert.ok(v.job, "key " + n + " started a job");
        assert.equal(v.job.type, offered[n - 1]);
        assert.ok(!(await page.isHidden("#jobChip")) || n, "chip");
        await page.keyboard.press("KeyJ"); await page.waitForTimeout(150);
        await page.click("#jobsMenu .danger"); await page.waitForTimeout(120);    // cancel: the panel shows fresh offers
        assert.equal((await snap()).job, null);
      }
      await page.close();
      assert.deepEqual(errors, []);
    } finally { await s.close(); }
  });

  test(`${service}: AFK cruise only takes allowed jobs and sees them through`, { timeout: 420000 }, async () => {
    const s = await serve(mode);
    try {
      const { page, errors, snap, until } = await openGame(browser, s.url, { id: BRAND_ID[mode], save: baseSave({ money: 5000 }) });
      await page.keyboard.press("KeyK");
      await until(() => window.__snap().cruise, null, 20000);
      await until(() => !!window.__snap().job, null, 90000);
      const v = await snap();
      assert.ok(allowed.includes(v.job.type), "AFK took " + v.job.type);
      assert.ok(v.offers.every(t => allowed.includes(t)), "AFK saw " + v.offers);
      if (service === "delivery") assert.ok(v.box, "the delivery box is on the bike");
      if (v.job.type === "parcel" && v.job.stage === "pickup") assert.equal(v.job.marker, "parcel", "the order waits at the restaurant");
      if (service === "passenger") assert.ok(!v.box, "no box on a passenger-only bike");
      // on to the pickup: the passenger is seated behind you / the box rides along
      await until(() => { const j = window.__snap().job; return j && j.stage === "drop"; }, null, 300000);
      const w = await snap();
      assert.ok(allowed.includes(w.job.type));
      if (w.job.type === "taxi") { assert.ok(w.pillion, "the passenger is seated on the bike"); assert.ok(!w.box, "no box under the passenger"); }
      else { assert.ok(w.box, "the box is on the bike"); assert.ok(!w.pillion); assert.equal(w.job.marker, "person", "someone waits at the house to receive it"); }
      await page.close();
      assert.deepEqual(errors, []);
    } finally { await s.close(); }
  });
}

test("both: the box comes on for a parcel job and goes when a passenger job starts", { timeout: 120000 }, async () => {
  const s = await serve();
  try {
    const { page, errors, snap } = await openGame(browser, s.url);
    assert.equal((await snap()).box, false, "no box when idle");
    const take = async kind => {
      await page.keyboard.press("KeyJ"); await page.waitForTimeout(250);
      const i = (await snap()).offers.indexOf(kind); assert.ok(i >= 0, "a " + kind + " offer");
      await page.keyboard.press("Digit" + (i + 1)); await page.waitForTimeout(600);
    };
    await take("parcel");
    assert.equal((await snap()).box, true, "box on for the parcel job");
    await page.keyboard.press("KeyJ"); await page.waitForTimeout(200); await page.click("#jobsMenu .danger"); await page.waitForTimeout(600);
    assert.equal((await snap()).box, false, "box off after cancelling");
    await page.keyboard.press("KeyJ"); await page.waitForTimeout(100);
    await take("taxi");
    assert.equal((await snap()).box, false, "no box for a passenger job");
    await page.close();
    assert.deepEqual(errors, []);
  } finally { await s.close(); }
});

// a delivery runs from a restaurant to a house: start one, then look around each end of it
test("delivery: picked up at a restaurant, dropped off at a house", { timeout: 240000 }, async () => {
  const s = await serve("sample-parcel"), id = BRAND_ID["sample-parcel"];
  try {
    const { page, errors, snap } = await openGame(browser, s.url, { id, save: baseSave() });
    await page.keyboard.press("KeyJ"); await page.waitForTimeout(300);
    await page.keyboard.press("Digit1"); await page.waitForTimeout(300);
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
