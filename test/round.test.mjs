// The round: a small 3:00 clock by the speedometer counts down, then "Time's up!" shows the round's results and Play again restarts it.
// ?round=<seconds> shortens the round so this doesn't wait three minutes.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { launch, serve, openGame, baseSave, BRAND_ID } from "./helpers.mjs";

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const secs = t => { const m = /^(\d+):(\d\d)$/.exec(t.trim()); assert.ok(m, "m:ss, got " + t); return +m[1] * 60 + +m[2]; };

test("the full round is 3:00, shown small by the speedometer, and counts down", { timeout: 120000 }, async () => {
  const s = await serve("default");
  try {
    const { page, errors, snap, until } = await openGame(browser, s.url, { id: BRAND_ID.default, save: baseSave({ stats: { jobs: 4, earned: 900, fines: 0 } }) });
    const el = page.locator("#roundTimer");
    assert.ok(await el.isVisible(), "the round clock is visible");
    const box = await el.boundingBox();
    assert.ok(box.height < 60 && box.width < 140, "small: " + JSON.stringify(box));
    const t0 = secs(await el.textContent());
    assert.ok(t0 <= 180 && t0 > 120, "starts at (about) 3:00: " + t0);
    await until(() => window.__snap().round.left < 180, null, 60000);   // the round starts on the first frame after the splash
    const v = await snap();
    assert.ok(v.round.left <= 180 && !v.round.over);
    assert.equal(v.points, 0, "a new round starts from 0 points");
    assert.equal(v.jobsDone, 0);
    await until(t => window.__snap().round.left < t - 1.5, v.round.left, 60000);
    assert.ok(secs(await el.textContent()) < t0, "it counts down");
    await page.close();
    assert.deepEqual(errors, []);
  } finally { await s.close(); }
});

test("time's up: the bike stops, the job ends, the results card shows, and Play again restarts the clock", { timeout: 180000 }, async () => {
  const s = await serve("default");
  try {
    const { page, errors, snap, until } = await openGame(browser, s.url + "?round=8", { id: BRAND_ID.default, save: baseSave() });
    assert.ok(secs(await page.textContent("#roundTimer")) <= 8);
    await until(() => window.__snap().round.over, null, 120000);
    await page.waitForSelector("#roundEnd", { state: "visible", timeout: 5000 });
    const v = await snap();
    assert.equal(v.round.left, 0);
    assert.equal(v.job, null, "the job ended");
    assert.equal(v.speed, 0, "the bike stopped");
    assert.equal(await page.textContent("#roundTimer"), "0:00");
    assert.match(await page.textContent("#reTitle"), /Time's up/);
    assert.equal(await page.textContent("#reJobs"), String(v.round.jobs));
    assert.match(await page.textContent("#rePts"), / pts$/);
    assert.match(await page.textContent("#reBest"), / pts$/);
    assert.ok(await page.evaluate(k => localStorage.getItem(k) !== null, "wl_" + BRAND_ID.default + "_round_best"), "the best score is saved");
    // keys don't drive the bike while the card is up
    await page.keyboard.down("KeyW"); await page.waitForTimeout(500); await page.keyboard.up("KeyW");
    assert.equal((await snap()).speed, 0);
    assert.match(await page.textContent("#roundEnd"), /Play again\?/, "it asks");
    assert.equal(await page.textContent("#reAgain"), "Yes, play again");
    assert.equal(await page.textContent("#reNo"), "No");
    await page.click("#reAgain");
    await page.waitForSelector("#roundEnd", { state: "hidden", timeout: 5000 });
    const w = await snap();
    assert.ok(!w.round.over && w.round.left > 6, "restarted: " + JSON.stringify(w.round));
    assert.equal(w.round.points, 0); assert.equal(w.round.jobs, 0);
    assert.equal(secs(await page.textContent("#roundTimer")), 8, "back to the full round");
    await until(() => !!window.__snap().job, null, 30000);   // a new delivery starts on its own
    await page.close();
    assert.deepEqual(errors, []);
  } finally { await s.close(); }
});

test("time's up → No: free-ride with no clock and no deliveries; the Play again pill starts a new round", { timeout: 180000 }, async () => {
  const s = await serve("default");
  try {
    const { page, errors, snap, until, hold } = await openGame(browser, s.url + "?round=6", { id: BRAND_ID.default, save: baseSave() });
    await until(() => window.__snap().round.over, null, 120000);
    await page.waitForSelector("#roundEnd", { state: "visible", timeout: 5000 });
    await page.click("#reNo");
    await page.waitForSelector("#roundEnd", { state: "hidden", timeout: 5000 });
    assert.ok(!(await page.isVisible("#roundTimer")), "no clock");
    assert.ok(await page.isVisible("#roundPill"), "the Play again pill");
    const v = await snap();
    assert.ok(v.round.free); assert.equal(v.speed, 0, "the bike is stopped");
    await hold(["KeyW"], 1500);
    assert.ok((await snap()).speed > 0.5, "free-ride: the bike can be ridden");
    await page.waitForTimeout(5000);
    assert.equal((await snap()).job, null, "no new delivery");
    await page.click("#roundPill");
    assert.ok(!(await page.isVisible("#roundPill")) && await page.isVisible("#roundTimer"));
    const w = await snap();
    assert.ok(!w.round.over && !w.round.free && w.round.left > 4, JSON.stringify(w.round));
    await until(() => !!window.__snap().job, null, 30000);
    await page.close();
    assert.deepEqual(errors, []);
  } finally { await s.close(); }
});

test("time's up: the total shows big, and a quiet Details toggle lists each delivery with ✓/✗, its time and tier", { timeout: 180000 }, async () => {
  const s = await serve("default");
  try {
    const { page, errors, snap, until } = await openGame(browser, s.url + "?round=10", { id: BRAND_ID.default, save: baseSave() });
    await page.setViewportSize({ width: 390, height: 760 });
    await until(() => !!window.__snap().job && !window.__snap().round.over, null, 60000);   // a delivery is under way
    await until(() => window.__snap().round.over, null, 120000);
    await page.waitForSelector("#roundEnd", { state: "visible", timeout: 5000 });
    const v = await snap();
    const log = v.round.log;
    assert.ok(log.length >= 1, "logged: " + JSON.stringify(log));
    const last = log[log.length - 1];
    assert.equal(last.ok, false); assert.equal(last.tier, "Not finished"); assert.equal(last.pts, 0);
    assert.ok(last.took > 0 && last.took <= 10, "took " + last.took);
    assert.match(last.label, /^(Parcel|Passenger) · /);
    assert.equal(log.filter(e => e.ok).length, v.round.jobs, "one ✓ row per delivery");
    assert.equal(await page.textContent("#rePts"), v.round.points + " pts", "the total");
    // collapsed by default
    const btn = page.locator("#reDetBtn");
    assert.equal(await btn.getAttribute("aria-expanded"), "false");
    assert.ok(!(await page.isVisible("#reDet")));
    await btn.click();
    assert.equal(await btn.getAttribute("aria-expanded"), "true");
    assert.ok(await page.isVisible("#reDet"));
    const rows = page.locator("#reLog tr");
    assert.equal(await rows.count(), log.length);
    const cells = await rows.last().locator("td").allTextContents();
    assert.equal(cells[0], String(last.n)); assert.equal(cells[1], "✗");
    assert.match(cells[2], /Not finished$/); assert.match(cells[3], /^0:\d\d$/); assert.equal(cells[4], "0");
    assert.equal(await rows.last().getAttribute("class"), "miss", "muted");
    const card = await page.locator("#roundEnd .tut-card").boundingBox();
    assert.ok(card.x >= 0 && card.x + card.width <= 390, "fits a phone: " + JSON.stringify(card));
    await btn.click();
    assert.equal(await btn.getAttribute("aria-expanded"), "false");
    assert.ok(!(await page.isVisible("#reDet")));
    // Play again clears the log
    await page.click("#reAgain");
    await page.waitForSelector("#roundEnd", { state: "hidden", timeout: 5000 });
    assert.deepEqual((await snap()).round.log, []);
    await page.close();
    assert.deepEqual(errors, []);
  } finally { await s.close(); }
});

test("?round= only takes a whole number of seconds from 5 to 600", { timeout: 120000 }, async () => {
  const s = await serve("default");
  try {
    for (const q of ["3", "abc", "9999", "-20", "1e3"]) {
      const { page, errors } = await openGame(browser, s.url + "?round=" + q, { id: BRAND_ID.default, save: baseSave() });
      const t = secs(await page.textContent("#roundTimer"));
      assert.ok(t > 170 && t <= 180, q + " → " + t);
      await page.close();
      assert.deepEqual(errors, []);
    }
  } finally { await s.close(); }
});

// the first visit: no tutorial card, the first delivery is a guided one. The clock waits, a leash keeps the bike on the way, Skip or Start! begins the round
const FIRST = { id: BRAND_ID["sample-parcel"], save: baseSave(), tutorialDone: false };
const tutDist = (v, T) => Math.hypot(v.px - T.x, v.pz - T.z);

test("first visit: a guided delivery with the clock paused and a leash, then Start! begins the round", { timeout: 300000 }, async () => {
  const s = await serve("sample-parcel");
  try {
    const { page, errors, snap, until } = await openGame(browser, s.url, FIRST);
    assert.equal(await page.$("#tut"), null, "no tutorial card");
    await page.waitForSelector("#tutBar", { state: "visible", timeout: 10000 });
    assert.equal(await page.textContent("#tutMsg"), "Go to Tumbleroo Parcels and pick up the food.");
    assert.match(await page.textContent("#tutSub"), /Skip tutorial/);
    assert.ok(await page.isVisible("#tutSkip"));
    await until(() => window.__snap().job?.stage === "pickup", null, 60000);
    let v = await snap();
    assert.equal(v.tutorial.step, "pickup");

    // the clock doesn't run during the tutorial
    await page.waitForTimeout(2500);
    v = await snap();
    assert.equal(v.round.left, 180, "the round clock is paused");
    assert.equal(await page.textContent("#roundTimer"), "3:00");

    // ride away from the pickup along the spawn street: the leash stops the bike at its edge
    const P = v.job.P, limit = v.tutorial.limit, side = Math.sign(v.pz - P.z) || 1, off = Math.abs(v.px - P.x);
    assert.ok(limit - 6 > off, "the spawn street passes inside the leash");
    const z = P.z + side * Math.sqrt((limit - 6) ** 2 - off ** 2);
    await page.evaluate(([x, z, h]) => window.__goTo(x, z, h), [v.px, z, side > 0 ? 0 : Math.PI]);
    await page.keyboard.down("KeyW");
    try { await until(() => window.__snap().tutorial.pulls > 0, null, 90000); }
    finally { await page.keyboard.up("KeyW"); }
    v = await snap();
    assert.ok(tutDist(v, P) <= v.tutorial.limit + 0.5, "held at the leash: " + tutDist(v, P) + " vs " + v.tutorial.limit);
    assert.ok(v.tutorial.warn);
    assert.equal(await page.textContent("#tutMsg"), "This way!");

    // pick up, then the drop-off step
    await page.evaluate(([x, z]) => window.__goTo(x, z), [P.x, P.z]);
    await until(() => window.__snap().tutorial.step === "drop", null, 30000);
    await until(() => !window.__snap().tutorial.warn, null, 30000);
    assert.equal(await page.textContent("#tutMsg"), "Now deliver it to the customer.");
    v = await snap();
    assert.equal(v.round.left, 180, "still paused");

    // deliver: the banner explains the scoring and the round, with a Start! button
    await page.evaluate(([x, z]) => window.__goTo(x, z), [v.job.D.x, v.job.D.z]);
    await until(() => window.__snap().tutorial.step === "explain", null, 30000);
    const text = await page.textContent("#tutBar");
    assert.match(text, /The faster you deliver, the more points you get \(up to 200\)/);
    assert.match(text, /You have 3:00 to score as many points as you can/);
    assert.ok(await page.isVisible("#tutGo")); assert.ok(!(await page.isVisible("#tutSkip")));
    await page.waitForTimeout(1500);
    assert.equal((await snap()).round.left, 180, "still paused while the card waits");

    await page.click("#tutGo");
    await page.waitForSelector("#tutBar", { state: "hidden", timeout: 5000 });
    await until(() => window.__snap().round.left < 299, null, 60000);
    v = await snap();
    assert.equal(v.tutorial.step, null);
    assert.equal(v.points, 0, "the real round starts from 0 points");
    assert.equal(v.round.jobs, 0); assert.deepEqual(v.round.log, []);
    assert.equal(await page.evaluate(k => localStorage.getItem(k), "wl_" + FIRST.id + "_tutorial_done"), "1");
    await page.close();
    assert.deepEqual(errors, []);
  } finally { await s.close(); }
});

test("first visit: Skip tutorial ends it and starts the clock; a returning visitor gets no tutorial", { timeout: 180000 }, async () => {
  const s = await serve("sample-parcel");
  try {
    const { page, errors, snap, until } = await openGame(browser, s.url, FIRST);
    await page.waitForSelector("#tutBar", { state: "visible", timeout: 10000 });
    await page.waitForTimeout(1500);
    assert.equal((await snap()).round.left, 180);
    await page.click("#tutSkip");
    await page.waitForSelector("#tutBar", { state: "hidden", timeout: 5000 });
    await until(() => window.__snap().round.left < 299, null, 60000);
    assert.equal((await snap()).tutorial.step, null);
    assert.equal(await page.evaluate(k => localStorage.getItem(k), "wl_" + FIRST.id + "_tutorial_done"), "1");
    await page.close();
    assert.deepEqual(errors, []);

    const g = await openGame(browser, s.url, { ...FIRST, tutorialDone: true });
    assert.ok(!(await g.page.isVisible("#tutBar")), "no banner");
    assert.equal((await g.snap()).tutorial.step, null);
    await g.until(() => window.__snap().round.left < 180, null, 60000);
    await g.page.close();
    assert.deepEqual(g.errors, []);
  } finally { await s.close(); }
});

test("cute background music is on by default, plays after the first key press, and Settings can turn it off", { timeout: 120000 }, async () => {
  const s = await serve("default");
  try {
    const { page, errors, snap } = await openGame(browser, s.url, { id: BRAND_ID.default });
    let v = await snap(); assert.equal(v.music.on, true, "music defaults to on");
    await page.keyboard.press("KeyW");                                  // browsers start sound only after a key press or tap
    await page.waitForFunction(() => window.__snap(true).music.notes > 0, null, { timeout: 30000 });
    // Settings → Music → Off: saved, and no new notes are scheduled
    await page.evaluate(() => { { const b = [...document.querySelectorAll(".set-row")].find(r => /^Music/.test(r.querySelector(".lbl")?.textContent || "")); if (b) [...b.querySelectorAll("button")].find(x => x.textContent === "Off").click(); } });
    v = await snap();
    if (v.music.on) {   // the Settings panel builds its rows when opened: open it and try again
      await page.click("#menuBtn").catch(() => {}); await page.locator("text=Settings").first().click().catch(() => {});
      await page.locator(".set-row", { hasText: "Music" }).getByRole("button", { name: "Off" }).click();
      v = await snap();
    }
    assert.equal(v.music.on, false, "Music → Off");
    await page.waitForTimeout(800); const n0 = (await snap()).music.notes; await page.waitForTimeout(1500);
    assert.equal((await snap()).music.notes, n0, "no more notes once it's off");
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem("wl_rider_save_v1") || "{}").settings?.music), false, "the choice is saved");
    assert.deepEqual(errors, []);
  } finally { await s.close(); }
});
