// Every hotkey from the README on the real game, and the removed systems (fuel, hunger, damage, shops, tows) staying gone.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { launch, serve, openGame, baseSave } from "./helpers.mjs";

let browser, srv;
before(async () => { browser = await launch(); srv = await serve(); });
after(async () => { await browser?.close(); await srv?.close(); });

test("toggle keys: [ ] J M, K R P do nothing, automatic lights (Q E X C do nothing), and Z / Shift / Space don't break anything", { timeout: 180000 }, async () => {
  const { page, errors, snap, until, hold } = await openGame(browser, srv.url);
  const press = async k => { await page.keyboard.press(k); await page.waitForTimeout(120); return snap(); };
  let v;
  // the light keys are gone: Q E X C do nothing; the signal follows the steering instead (see the riding part below)
  for (const k of ["KeyQ", "KeyE", "KeyX", "KeyC"]) await press(k);
  v = await snap(); assert.ok(!v.sig.left && !v.sig.right && !v.sig.hazard, "Q E X C don't switch lights: " + JSON.stringify(v.sig));
  await page.keyboard.down("KeyZ"); await page.waitForTimeout(250); await page.keyboard.up("KeyZ");                       // Z: horn (sound only)
  const y0 = (await snap()).camYaw; await hold(["BracketLeft"], 1200); const y1 = (await snap()).camYaw;
  assert.ok(Math.atan2(Math.sin(y1 - y0), Math.cos(y1 - y0)) > 0.02, "[ rotates the camera");   // compared as an angle, so a wrap past ±180° still counts
  await hold(["BracketRight"], 900); assert.ok((await snap()).camYaw < y1, "] rotates it back");
  v = await press("KeyM"); const s1 = v.sound; v = await press("KeyM"); assert.notEqual(v.sound, s1, "M: sound");
  { const b = await snap(); v = await press("KeyR"); assert.equal(v.sound, b.sound, "R does nothing"); assert.deepEqual(v.panels, b.panels, "R opens nothing"); }
  { const b = await snap(), cls = await page.evaluate(() => document.body.className); v = await press("KeyP"); assert.deepEqual(v.panels, b.panels, "P opens nothing");
    assert.equal(await page.evaluate(() => document.body.className), cls, "P changes no body class");
    assert.ok(await page.evaluate(() => getComputedStyle(document.getElementById("hud")).display !== "none"), "P leaves the HUD visible"); }
  { const b = await snap(); v = await press("KeyJ"); assert.deepEqual(v.panels, b.panels, "J opens nothing (jobs are automatic)"); }
  { const b = await snap(); v = await press("KeyK"); assert.ok(!("cruise" in v), "K: no cruise"); assert.deepEqual(v.panels, b.panels, "K opens nothing"); assert.ok(v.speed < 0.5, "K doesn't drive the bike"); }
  // W + S, arrows, Shift, Space
  await page.keyboard.down("ArrowUp"); await until(() => window.__snap().speed > 3); await page.keyboard.up("ArrowUp");
  await page.keyboard.down("ArrowDown"); await until(() => window.__snap().speed < 0.5); await page.keyboard.up("ArrowDown");
  const h1 = (await snap()).heading; await page.keyboard.down("ArrowUp"); await page.keyboard.down("ArrowRight"); await until(h => Math.abs(window.__snap().heading - h) > 0.15, h1); await page.keyboard.up("ArrowUp"); await page.keyboard.up("ArrowRight");
  // the signal switches itself: on while steering right at speed, off again a moment after
  await page.keyboard.down("ArrowUp"); await page.keyboard.down("ArrowRight"); await until(() => window.__snap().sig.right, null, 10000); await page.keyboard.up("ArrowRight"); await page.keyboard.up("ArrowUp");
  await until(() => !window.__snap().sig.right, null, 5000);
  await hold(["KeyS"], 800);
  await hold(["KeyW", "Space"], 800);
  // keys of removed features do nothing: there's no key to a car menu, and G anywhere else is harmless
  await hold(["KeyG"], 200);
  assert.equal((await snap()).car, "moto");
  await page.close();
  assert.deepEqual(errors, []);
});

test("Shift boosts past the normal top speed", { timeout: 240000 }, async () => {
  // the first long clear run, on a straight road; traffic (fixed at normal) can get in the way, so a few tries
  let best = 0;
  for (let t = 0; t < 6 && best <= 28; t++) {
    const { page, errors, snap } = await openGame(browser, srv.url, { save: baseSave({ x: -1.5, z: 8 + t * 40 }) });
    await page.keyboard.down("KeyW"); await page.keyboard.down("ShiftLeft");
    for (let i = 0; i < 80 && best <= 28; i++) { await page.waitForTimeout(250); best = Math.max(best, (await snap()).speed); }
    await page.keyboard.up("ShiftLeft"); await page.keyboard.up("KeyW");
    await page.close(); assert.deepEqual(errors, []);
  }
  assert.ok(best > 27, "over the 27 m/s limit without boost: " + best);
});

test("no fuel, hunger or damage: the gauges are gone and a crash only slows you", { timeout: 120000 }, async () => {
  const { page, errors, snap, until } = await openGame(browser, srv.url, { save: baseSave({ fuel: 0.2, hunger: 0.1, health: 0.3 }) });
  assert.ok(await page.isHidden("#gcol"), "no fuel / food / health gauges");
  assert.ok(await page.isHidden("#gpsBtns"), "no gas / shop / food / home buttons");
  const a = await snap();
  assert.ok(a.fuel === 1 && a.hunger === 1 && a.health === 1, "always full, whatever the save says");
  await page.keyboard.down("KeyW"); await until(z => Math.abs(window.__snap().pz - z) > 25, a.pz); await page.keyboard.up("KeyW");
  const b = await snap();
  assert.ok(b.fuel === 1 && b.hunger === 1, "nothing drains: " + b.fuel + ", " + b.hunger);
  await page.close(); assert.deepEqual(errors, []);
  // straight at a billboard post (always one in the spawn block): the bike stops, but nothing breaks
  const f = await openGame(browser, srv.url); const P = (await f.snap()).billboards.find(q => q.cx === 0 && q.cz === 0); await f.page.close();
  assert.ok(P, "spawn block billboard");
  const [px, pz] = P.posts[0], yawSide = P.yaw ? 1 : 0, nx = yawSide, nz = 1 - yawSide, start = { x: px + nx * 22, z: pz + nz * 22 }, h = Math.atan2(-nx, -nz);
  const c = await openGame(browser, srv.url, { save: baseSave({ ...start, h }) });
  await c.page.keyboard.down("KeyW"); await c.page.waitForTimeout(6000); await c.page.keyboard.up("KeyW");
  const v = await c.snap();
  assert.equal(v.health, 1, "no damage");
  assert.ok(Math.hypot(v.px - px, v.pz - pz) > 0.3, "didn't drive through the post");
  await c.page.close(); assert.deepEqual(c.errors, []);
});

test("G and T do nothing: no refuelling, shops, repairs or tows", { timeout: 120000 }, async () => {
  const { page, errors, snap } = await openGame(browser, srv.url);
  const a = await snap();
  await page.keyboard.down("KeyG"); await page.waitForTimeout(1500); await page.keyboard.up("KeyG");
  await page.keyboard.press("KeyT"); await page.waitForTimeout(500);
  const b = await snap();
  assert.equal(b.points, a.points); assert.equal(b.towing, false); assert.equal(b.car, "moto");
  await page.close(); assert.deepEqual(errors, []);
});

test("clicking on the road or a bay does not start parking (auto-park is gone)", { timeout: 120000 }, async () => {
  const { page, errors, snap } = await openGame(browser, srv.url);
  assert.equal(await page.$("#parkMenu"), null, "no park menu");
  const { w, h } = await page.evaluate(() => ({ w: innerWidth, h: innerHeight }));
  for (const [fx, fy] of [[0.5, 0.6], [0.35, 0.7], [0.65, 0.7], [0.5, 0.8], [0.3, 0.55], [0.7, 0.55]]) {
    await page.mouse.move(w * fx, h * fy); await page.waitForTimeout(100); await page.mouse.click(w * fx, h * fy); await page.waitForTimeout(200);
  }
  await page.waitForTimeout(500);
  const v = await snap();
  assert.equal(await page.$("#headunit"), null, "no parking screen");
  assert.ok(v.speed < 0.5, "the bike didn't drive off: " + v.speed);
  assert.equal(await page.evaluate(() => document.body.innerText.toLowerCase().includes("auto-park")), false, "no auto-park text on screen");
  await page.close(); assert.deepEqual(errors, []);
});

test("typed words do nothing: no points, no jump", { timeout: 120000 }, async () => {
  const { page, errors, snap, until } = await openGame(browser, srv.url);
  await until(() => !!window.__snap().job, null, 60000);
  const a = await snap();
  // letters typed fast, one after another, as words: none of them may give points or move the bike
  for (const k of ["KeyP", "KeyA", "KeyL", "KeyD", "KeyO", "KeyO", "KeyM", "KeyS", "KeyI", "KeyM"]) { await page.keyboard.press(k); await page.waitForTimeout(80); }
  await page.waitForTimeout(300);
  const b = await snap();
  assert.equal(b.points, a.points, "typing gave points");
  assert.ok(Math.hypot(b.px - a.px, b.pz - a.pz) < 1, "typing moved the bike");
  await page.close(); assert.deepEqual(errors, []);
});

test("two brands keep separate saves on one origin", { timeout: 60000 }, async () => {
  // a save from another brand under its own key is not this brand's save
  const g = await openGame(browser, srv.url, { id: "someoneelse", save: baseSave({ money: 99999 }) });
  const v = await g.snap();
  assert.notEqual(v.money, 99999);
  assert.equal(await g.page.evaluate(() => localStorage.getItem("wl_someoneelse_save_v1") !== null), true);
  await g.page.close(); assert.deepEqual(g.errors, []);
});

test("one fixed map with a wall round it: every game is the same city, and you can't ride out", { timeout: 120000 }, async () => {
  // a save from an old random world: its position can't be used, so the ride starts at the usual spot in the fixed city
  const g = await openGame(browser, srv.url, { save: baseSave({ seed: 999, x: 200, z: 200 }) });
  const v = await g.snap();
  assert.equal(v.map.seed, 12345); assert.equal(v.map.half, 640);
  assert.ok(Math.hypot(v.px - 200, v.pz - 200) > 50, "an old world's position isn't used");
  await g.page.close(); assert.deepEqual(g.errors, []);
  // ride north at the edge road, straight at the wall
  const e = v.map.edge, w = await openGame(browser, srv.url, { save: baseSave({ x: -1.5, z: e - 20, h: 0 }) });
  await w.page.keyboard.down("KeyW"); await w.page.waitForTimeout(6000); await w.page.keyboard.up("KeyW");
  const a = await w.snap();
  assert.ok(a.pz < e && a.pz > e - 20, "stopped by the wall: " + a.pz + " (edge " + e + ")");
  await w.page.close(); assert.deepEqual(w.errors, []);
});
