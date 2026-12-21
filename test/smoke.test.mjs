// Browser smoke test: boots the game in headless Chrome (dev server and production build),
// loads a save from an older car game, rides and steers, and fails on any page error.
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
  const n0 = await page.evaluate(() => new Promise(r => { let n = 0; const t0 = performance.now(); (function f() { n++; n < 3 && performance.now() - t0 < 8000 ? requestAnimationFrame(f) : r(n); })(); }));   // a slow test GPU may need a few seconds
  assert.ok(n0 >= 3, "render loop is running (" + n0 + " frames in 8 s)");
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

  // let the traffic run for a while
  await page.waitForTimeout(3000);
  const s3 = await snap();
  assert.ok(Number.isFinite(s3.px) && Number.isFinite(s3.pz) && Number.isFinite(s3.heading), "state stays finite");
  assert.equal(s3.car, "moto");

  // a UI toggle: the menu
  await page.click("#menuBtn"); await page.waitForTimeout(250); await page.click("#menuBtn"); await page.waitForTimeout(250);

  // the save written back is the motorcycle, and nothing from the old key format
  const saved = await page.evaluate(k => { window.dispatchEvent(new Event("pagehide")); return JSON.parse(localStorage.getItem(k)); }, s0.saveKey);
  assert.equal(saved.car, "moto");
  assert.equal(saved.seed, SAVE.seed);
  assert.equal(await page.evaluate(() => localStorage.getItem("roamer_save_v1")), null);

  await page.close();
  assert.deepEqual(errors, [], "no errors in the page");
}

test("dev server: game boots, loads a legacy save and rides", { timeout: 180000 }, async () => {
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

test("first launch shows the brand's guided first delivery, not a tutorial card; junk saves don't crash it", { timeout: 360000 }, async () => {
  const s = await serve("sample-parcel");
  try {
    const { page, errors } = await openGame(browser, s.url, { id: BRAND_ID["sample-parcel"], save: null, tutorialDone: false });
    assert.equal(await page.title(), "Tumbleroo Parcels");
    assert.equal(await page.$("#tut"), null, "no tutorial card");
    await page.waitForSelector("#tutBar", { state: "visible", timeout: 10000 });
    assert.equal(await page.textContent("#tutMsg"), "Go to Tumbleroo Parcels and pick up the food.");
    assert.ok(!/passenger/i.test(await page.textContent("#tutBar")));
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
      stats: { jobs: bad, earned: "nope", fines: -1 }, settings: { ...baseSave().settings, volume: bad, peds: "nope", traffic: bad } });
    const g = await openGame(browser, s.url, { save });
    await g.page.evaluate(() => { localStorage.setItem("wl_rider_hud_open", "constructor"); });
    await g.page.click("#menuBtn");
    await g.page.waitForTimeout(500);
    const v = await g.snap();
    const page = await g.page.evaluate(() => ({ hacked: window.__hacked, cash: document.getElementById("cash").textContent, vol: document.getElementById("volRange").value }));
    assert.equal(page.hacked, undefined, "markup from the save ran");
    assert.match(page.cash, /^0 pts$/);
    assert.equal(page.vol, "80");
    assert.ok(Number.isFinite(v.px) && Number.isFinite(v.pz));
    const L = v.gfx.live, k = L.tier === 2 ? 0.6 : 1;   // the fixed crowd sizes (fewer on weak devices, and at the lightest quality step)
    assert.ok([10, 14].map(n => Math.round(n * k)).includes(L.pedMax) && [6, 8].map(n => Math.round(n * k)).includes(L.npcMax), "junk density in an old save is ignored: " + JSON.stringify(L));
    await g.page.reload(); await g.page.waitForSelector("#splash", { state: "hidden", timeout: 30000 });
    await g.page.close(); assert.deepEqual(g.errors, []);
  } finally { await s.close(); }
});

test("graphics and world density are fixed: an old save can't change them, and Settings has no rows for them", { timeout: 90000 }, async () => {
  const s = await serve("default");
  try {
    const old = { view: "far", aa: false, fps: 30, peds: "off", traffic: "heavy", sharp: "high", autoRes: false, shadows: true, showFps: true, controls: "buttons" };
    const g = await openGame(browser, s.url, { save: baseSave({ settings: old }) });
    const v = await g.snap();
    assert.deepEqual({ ...v.gfx, live: undefined, saved: undefined }, { view: "near", shadows: "low", sharp: "normal", autoRes: true, aa: true, fps: 0, peds: "many", traffic: "normal", live: undefined, saved: undefined });
    // the graphics step down by themselves when the game lags (a test browser on a software GPU usually does), so check each step's values
    const L = v.gfx.live, T = L.tier;
    assert.ok([0, 1, 2].includes(T), "quality step " + T);
    assert.deepEqual({ chunkR: L.chunkR, shadows: L.shadows, shadowSoft: L.shadowSoft, aa: L.aa }, { chunkR: 2, shadows: true, shadowSoft: false, aa: true });
    assert.equal(L.shadowSize, T === 0 ? 1024 : 512); assert.equal(L.castShadow, T < 2);
    const k = T === 2 ? 0.6 : 1, ok = (n, a, b) => [Math.round(a * k), Math.round(b * k)].includes(n);
    assert.ok(ok(L.pedMax, 10, 14) && ok(L.dogMax, 2, 3) && ok(L.npcMax, 6, 8), "crowds for this device and step: " + JSON.stringify(L));
    for (const k of ["view", "aa", "fps", "peds", "traffic", "sharp", "autoRes", "shadows"]) assert.ok(!v.gfx.saved.includes(k), k + " is not kept as a setting");
    assert.ok(v.gfx.saved.includes("showFps"), "the settings that remain still load");
    const text = await g.page.evaluate(() => document.getElementById("settingsMenu").textContent);
    assert.ok(/Show FPS/.test(text) && /Volume/.test(text), text);
    assert.ok(!/View distance|Shadows|Resolution|Anti-aliasing|Frame rate|Pedestrians|Traffic|Quality|World/.test(text), text);
    // the next autosave (every 5 s) doesn't write the old values back either
    await g.page.waitForTimeout(5600);
    const saved = await g.page.evaluate(() => { const k = window.__snap().saveKey; return JSON.parse(localStorage.getItem(k) || "{}").settings || {}; });
    for (const k of ["view", "aa", "fps", "peds", "traffic", "sharp", "autoRes", "shadows"]) assert.equal(saved[k], undefined, k);
    await g.page.close(); assert.deepEqual(g.errors, []);
  } finally { await s.close(); }
});

test("when the game lags, the graphics step down by themselves", { timeout: 120000 }, async () => {
  const s = await serve("default");
  try {
    const g = await openGame(browser, s.url);
    // a test browser draws on the CPU, so it's usually slow: then the resolution drops first, then the shadows
    let v = await g.snap();
    for (let i = 0; i < 40 && v.gfx.live.tier === 0; i++) { await g.page.waitForTimeout(1000); v = await g.snap(); }
    const L = v.gfx.live;
    if (L.fps >= 40) assert.equal(L.tier, 0, "a smooth game keeps full graphics");
    else { assert.ok(L.tier >= 1, "a laggy game steps down: " + JSON.stringify(L)); assert.ok(L.scale <= 0.5 || L.fps < 28, "after lowering the resolution first"); }
    await g.page.close(); assert.deepEqual(g.errors, []);
  } finally { await s.close(); }
});
