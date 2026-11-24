// Browser smoke test: boots the game in headless Chrome (dev server and production build),
// loads a save from an older car game, rides, steers and runs AFK cruise for a while, and fails on any page error.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import os from "node:os";
import path from "node:path";
import fs from "node:fs";
import { launch, serve, openGame, baseSave, BRAND_ID, buildBrand, previewBuild } from "./helpers.mjs";

// a legacy save: a vehicle that no longer exists for the player, a paint job, a list of owned cars
const SAVE = baseSave({ car: "hilux", cars: ["moto", "hilux", "garbage"], color: "#ff00ff", money: 1234 });
let browser;

before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

async function playthrough(url, id) {
  const { page, errors, snap, until, hold } = await openGame(browser, url, { id, save: SAVE });

  // save was loaded, on the motorcycle
  const s0 = await snap();
  assert.equal(s0.money, SAVE.money, "money from the save");
  assert.equal(s0.car, "moto", "a legacy vehicle loads as the motorcycle");
  assert.equal(s0.hw, 0.42, "with the motorcycle's collision box");
  assert.ok(Math.hypot(s0.px - SAVE.x, s0.pz - SAVE.z) < 1, "spawned at the saved position");
  assert.equal(s0.saveKey, "wl_" + id + "_save_v1");

  // the render loop is running and the canvas shows a real picture (not a single flat colour)
  const n0 = await page.evaluate(() => new Promise(r => { let n = 0; const t0 = performance.now(); (function f() { n++; performance.now() - t0 < 2000 ? requestAnimationFrame(f) : r(n); })(); }));
  assert.ok(n0 >= 3, "render loop is running (" + n0 + " frames in 2 s)");
  const png = (await page.screenshot()).toString("base64");
  const spread = await page.evaluate(async b64 => {
    const img = new Image(); img.src = "data:image/png;base64," + b64; await img.decode();
    const c = document.createElement("canvas"); c.width = 64; c.height = 36;
    const x = c.getContext("2d"); x.drawImage(img, 0, 0, 64, 36);
    const d = x.getImageData(0, 0, 64, 36).data, seen = new Set();
    for (let i = 0; i < d.length; i += 4) seen.add((d[i] >> 4) + "," + (d[i + 1] >> 4) + "," + (d[i + 2] >> 4));
    return seen.size;
  }, png);
  assert.ok(spread > 20, `scene looks blank (${spread} colours)`);

  // ride forward, then steer
  await page.keyboard.down("KeyW");
  await until(z => Math.abs(window.__snap().pz - z) > 5, s0.pz);
  await page.keyboard.up("KeyW");
  const s1 = await snap();
  await page.keyboard.down("KeyW"); await page.keyboard.down("KeyA");
  await until(h => Math.abs(window.__snap().heading - h) > 0.2, s1.heading);
  await page.keyboard.up("KeyW"); await page.keyboard.up("KeyA");
  await hold(["KeyS"], 2000);

  // AFK cruise: traffic AI, routing, errands and jobs all run on their own (it may refuse if we stopped off the road: that's a toast, not an error)
  await page.keyboard.press("KeyK");
  await page.waitForTimeout(10000);
  await page.keyboard.press("KeyK");
  const s3 = await snap();
  assert.ok(Number.isFinite(s3.px) && Number.isFinite(s3.pz) && Number.isFinite(s3.heading), "state stays finite");
  assert.equal(s3.car, "moto");

  // a few UI toggles: photo mode, jobs panel, radio
  for (const k of ["KeyP", "KeyP", "KeyJ", "KeyJ", "KeyR", "KeyR"]) { await page.keyboard.press(k); await page.waitForTimeout(250); }

  // the save written back is the motorcycle, and nothing from the old key format
  const saved = await page.evaluate(k => { window.dispatchEvent(new Event("pagehide")); return JSON.parse(localStorage.getItem(k)); }, s0.saveKey);
  assert.equal(saved.car, "moto");
  assert.equal(saved.seed, SAVE.seed);
  assert.equal(await page.evaluate(() => localStorage.getItem("roamer_save_v1")), null);

  await page.close();
  assert.deepEqual(errors, [], "no errors in the page");
}

test("dev server: game boots, loads a legacy save, rides and cruises", { timeout: 180000 }, async () => {
  const s = await serve();
  try { await playthrough(s.url, BRAND_ID.default); }
  finally { await s.close(); }
});

for (const [name, id] of [["default", BRAND_ID.default], ["sample-ride", BRAND_ID["sample-ride"]]]) {
  test(`production build (${name}): same playthrough on the minified bundle`, { timeout: 240000 }, async () => {
    const outDir = fs.mkdtempSync(path.join(os.tmpdir(), "wl-dist-"));
    await buildBrand(name, outDir);
    const server = await previewBuild(outDir);
    try { await playthrough(server.resolvedUrls.local[0], id); }
    finally { await new Promise(r => server.httpServer.close(r)); fs.rmSync(outDir, { recursive: true, force: true }); }
  });
}

test("first launch shows the brand's tutorial, not the old game's; junk saves don't crash it", { timeout: 120000 }, async () => {
  const s = await serve("sample-parcel");
  try {
    const { page, errors } = await openGame(browser, s.url, { id: BRAND_ID["sample-parcel"], save: null, tutorialDone: false });
    assert.equal(await page.title(), "Tumbleroo Parcels");
    assert.equal(await page.textContent("#tutTitle"), "Welcome to Tumbleroo Parcels");
    assert.match(await page.textContent("#tutBody"), /deliver parcels/);
    assert.ok(!/passenger/i.test(await page.textContent("#tutBody")));
    await page.close(); assert.deepEqual(errors, []);

    for (const junk of [{ car: "bus", x: "nope", z: null, h: "north", fuel: "lots", money: "many", settings: null, stats: 5, home: 7 }, [1, 2], 5, "str"]) {
      const g = await openGame(browser, s.url, { id: BRAND_ID["sample-parcel"], save: junk });
      const v = await g.snap();
      assert.equal(v.car, "moto", JSON.stringify(junk));
      assert.ok(Number.isFinite(v.px) && Number.isFinite(v.heading) && Number.isFinite(v.fuel) && Number.isFinite(v.money), JSON.stringify(junk));
      await g.page.waitForTimeout(800);
      await g.page.close(); assert.deepEqual(g.errors, [], JSON.stringify(junk));
    }
  } finally { await s.close(); }
});

test("a damaged save can't run markup or break the numbers", { timeout: 120000 }, async () => {
  const s = await serve("default");
  try {
    const bad = '<img src=x onerror="window.__hacked=1">';
    const save = baseSave({ health: -5, fuel: "full", money: "lots", weather: "__proto__", hour: 99, x: bad,
      stats: { jobs: bad, earned: "nope", fines: -1 }, settings: { ...baseSave().settings, volume: bad, peds: "nope", traffic: bad, radioSt: 999 } });
    const g = await openGame(browser, s.url, { save });
    await g.page.evaluate(() => { localStorage.setItem("wl_rider_hud_open", "constructor"); });
    await g.page.keyboard.press("j");
    await g.page.waitForTimeout(500);
    const v = await g.snap();
    const page = await g.page.evaluate(() => ({ hacked: window.__hacked, sub: document.querySelector("#jobsMenu .job-sub")?.textContent || "", vol: document.getElementById("volRange").value }));
    assert.equal(page.hacked, undefined, "markup from the save ran");
    assert.match(page.sub, /0 done · \$0 earned/);
    assert.equal(page.vol, "80");
    assert.ok(Number.isFinite(v.px) && Number.isFinite(v.pz));
    await g.page.reload(); await g.page.waitForSelector("#splash", { state: "hidden", timeout: 30000 });
    await g.page.close(); assert.deepEqual(g.errors, []);
  } finally { await s.close(); }
});
