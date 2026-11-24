// Every hotkey from the README, and gas / hunger / health draining and refilling, on the real game.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { launch, serve, openGame, baseSave, SEED } from "./helpers.mjs";

let browser, srv;
before(async () => { browser = await launch(); srv = await serve(); });
after(async () => { await browser?.close(); await srv?.close(); });

test("toggle keys: Q E X C [ ] J K R M P, and Z / Shift / Space don't break anything", { timeout: 180000 }, async () => {
  const { page, errors, snap, until, hold } = await openGame(browser, srv.url);
  const press = async k => { await page.keyboard.press(k); await page.waitForTimeout(120); return snap(); };
  let v;
  v = await press("KeyQ"); assert.equal(v.sig.left, true, "Q: left signal"); v = await press("KeyQ"); assert.equal(v.sig.left, false);
  v = await press("KeyE"); assert.equal(v.sig.right, true, "E: right signal"); v = await press("KeyQ"); assert.ok(v.sig.left && !v.sig.right, "only one at a time"); await press("KeyQ");
  v = await press("KeyX"); assert.equal(v.sig.hazard, true, "X: hazards"); v = await press("KeyX"); assert.equal(v.sig.hazard, false);
  const h0 = (await snap()).head; v = await press("KeyC"); assert.notEqual(v.head, h0, "C: headlights"); await press("KeyC");
  await page.keyboard.down("KeyZ"); await page.waitForTimeout(250); await page.keyboard.up("KeyZ");                       // Z: horn (sound only)
  const y0 = (await snap()).camYaw; await hold(["BracketLeft"], 600); const y1 = (await snap()).camYaw; assert.ok(y1 > y0, "[ rotates the camera");
  await hold(["BracketRight"], 900); assert.ok((await snap()).camYaw < y1, "] rotates it back");
  v = await press("KeyM"); const s1 = v.sound; v = await press("KeyM"); assert.notEqual(v.sound, s1, "M: sound");
  v = await press("KeyR"); assert.equal(v.radio, true, "R: radio on"); v = await press("KeyR"); assert.equal(v.radio, false, "R: radio off");
  v = await press("KeyP"); assert.equal(v.photo, true, "P: photo mode"); assert.ok(await page.evaluate(() => document.body.classList.contains("photo"))); v = await press("KeyP"); assert.equal(v.photo, false);
  v = await press("KeyJ"); assert.ok(v.panels.includes("jobs"), "J: jobs panel"); v = await press("KeyJ"); assert.ok(!v.panels.includes("jobs"));
  v = await press("KeyK"); assert.equal(v.cruise, true, "K: AFK cruise on"); v = await press("KeyK"); assert.equal(v.cruise, false, "K: off");
  // W + S, arrows, Shift, Space
  await page.keyboard.down("ArrowUp"); await until(() => window.__snap().speed > 3); await page.keyboard.up("ArrowUp");
  await page.keyboard.down("ArrowDown"); await until(() => window.__snap().speed < 0.5); await page.keyboard.up("ArrowDown");
  const h1 = (await snap()).heading; await page.keyboard.down("ArrowUp"); await page.keyboard.down("ArrowRight"); await until(h => Math.abs(window.__snap().heading - h) > 0.15, h1); await page.keyboard.up("ArrowUp"); await page.keyboard.up("ArrowRight");
  await hold(["KeyS"], 800);
  await hold(["KeyW", "Space"], 800);
  // keys of removed features do nothing: there's no key to a car menu, and G anywhere else is harmless
  await hold(["KeyG"], 200);
  assert.equal((await snap()).car, "moto");
  await page.close();
  assert.deepEqual(errors, []);
});

test("Shift boosts past the normal top speed", { timeout: 180000 }, async () => {
  // the first long clear run, on a straight road; traffic can get in the way, so a few tries
  let best = 0;
  for (let t = 0; t < 4 && best <= 28; t++) {
    const { page, errors, snap } = await openGame(browser, srv.url, { save: baseSave({ settings: { ...baseSave().settings, traffic: "light", peds: "off" }, x: -1.5, z: 8 + t * 40 }) });
    await page.keyboard.down("KeyW"); await page.keyboard.down("ShiftLeft");
    for (let i = 0; i < 80 && best <= 28; i++) { await page.waitForTimeout(250); best = Math.max(best, (await snap()).speed); }
    await page.keyboard.up("ShiftLeft"); await page.keyboard.up("KeyW");
    await page.close(); assert.deepEqual(errors, []);
  }
  assert.ok(best > 27, "over the 27 m/s limit without boost: " + best);
});

test("fuel, hunger and health drain", { timeout: 120000 }, async () => {
  const { page, errors, snap, until } = await openGame(browser, srv.url);
  const a = await snap();
  await page.keyboard.down("KeyW"); await until(z => Math.abs(window.__snap().pz - z) > 25, a.pz); await page.keyboard.up("KeyW");
  const b = await snap();
  assert.ok(b.fuel < a.fuel, "fuel drains: " + a.fuel + " → " + b.fuel);
  assert.ok(b.hunger < a.hunger, "hunger drains: " + a.hunger + " → " + b.hunger);
  await page.close(); assert.deepEqual(errors, []);
  // hitting something costs health: straight at a billboard post (always one in the spawn block)
  const f = await openGame(browser, srv.url); const P = (await f.snap()).billboards.find(q => q.cx === 0 && q.cz === 0); await f.page.close();
  assert.ok(P, "spawn block billboard");
  const [px, pz] = P.posts[0], yawSide = P.yaw ? 1 : 0, nx = yawSide, nz = 1 - yawSide, start = { x: px + nx * 22, z: pz + nz * 22 }, h = Math.atan2(-nx, -nz);
  const c = await openGame(browser, srv.url, { save: baseSave({ ...start, h }) });
  await c.page.keyboard.down("KeyW");
  await c.until(() => window.__snap().health < 0.999, null, 40000).catch(() => {});
  await c.page.keyboard.up("KeyW");
  const v = await c.snap(); assert.ok(v.health < 0.999, "health drops on impact: " + v.health + " at " + v.px + "," + v.pz);
  await c.page.close(); assert.deepEqual(c.errors, []);
});

// the city near spawn, for finding the places to stop at
async function places() { const g = await openGame(browser, srv.url, { save: baseSave({ settings: { ...baseSave().settings, view: "far" } }) }); const v = await g.snap(); await g.page.close(); assert.deepEqual(g.errors, []); return v.places; }
// stop on a spot and hold G: returns before/after
async function serviceAt(spot, low) {
  const g = await openGame(browser, srv.url, { save: baseSave({ x: spot.x, z: spot.z, h: spot.h || 0, ...low }) });
  const a = await g.snap(); await g.page.keyboard.down("KeyG"); await g.page.waitForTimeout(5000); await g.page.keyboard.up("KeyG"); const b = await g.snap();
  await g.page.close(); assert.deepEqual(g.errors, []); return { a, b };
}

test("G refuels at a pump, feeds at a restaurant or store, repairs at a mechanic, each for money", { timeout: 240000 }, async () => {
  const P = await places();
  assert.ok(P.pumps.length && P.food.length && P.shops.length, "places nearby with seed " + SEED + ": " + JSON.stringify([P.pumps.length, P.food.length, P.shops.length]));
  // a pump has its own collision box: stop right beside it
  const pump = P.pumps[0], r1 = await serviceAt({ x: pump.x + 1.8, z: pump.z }, { fuel: 0.3 });
  assert.ok(r1.b.fuel > r1.a.fuel + 0.05, "refuelled: " + r1.a.fuel + " → " + r1.b.fuel); assert.ok(r1.b.money < r1.a.money, "and paid");
  const r2 = await serviceAt(P.food[0], { hunger: 0.3 });
  assert.ok(r2.b.hunger > r2.a.hunger + 0.05, "ate: " + r2.a.hunger + " → " + r2.b.hunger); assert.ok(r2.b.money < r2.a.money, "and paid");
  const r3 = await serviceAt(P.shops[0], { health: 0.4 });
  assert.ok(r3.b.health > r3.a.health + 0.05, "repaired: " + r3.a.health + " → " + r3.b.health); assert.ok(r3.b.money < r3.a.money, "and paid");
});

test("T tows when out of fuel or broken down", { timeout: 120000 }, async () => {
  for (const low of [{ fuel: 0 }, { health: 0 }]) {
    const { page, errors, snap, until } = await openGame(browser, srv.url, { save: baseSave(low) });
    const a = await snap();
    await page.keyboard.press("KeyT"); await page.keyboard.down("KeyT"); await page.waitForTimeout(200); await page.keyboard.up("KeyT");
    await until(() => window.__snap().fuel > 0 && window.__snap().health > 0, null, 30000);
    await page.waitForTimeout(1200);
    const b = await snap();
    assert.ok(b.money < a.money, "the tow costs money");
    assert.ok(Math.hypot(b.px - a.px, b.pz - a.pz) > 1, "towed somewhere");
    assert.equal(b.towing, false);
    await page.close(); assert.deepEqual(errors, []);
  }
});

test("clicking a free bay auto-parks the bike", { timeout: 240000 }, async () => {
  const P = await places(); assert.ok(P.slots.length, "a free bay nearby");
  let parked = false;
  for (const sl of P.slots.slice(0, 4)) {
    const k = sl.kind === "parallel" ? 7 : 6, start = { x: sl.x - Math.sin(sl.h) * k, z: sl.z - Math.cos(sl.h) * k };   // a few metres in front of the bay
    const g = await openGame(browser, srv.url, { save: baseSave({ ...start, h: sl.h }) });
    await g.page.waitForTimeout(1500);
    const v = await g.snap(), bay = v.places.slots.find(s => Math.hypot(s.x - sl.x, s.z - sl.z) < 0.5);
    if (bay) {
      await g.page.mouse.move(bay.scr[0], bay.scr[1]); await g.page.waitForTimeout(300); await g.page.mouse.click(bay.scr[0], bay.scr[1]); await g.page.waitForTimeout(500);
      if (await g.page.isVisible("#parkMenu .pm-opt")) {
        await g.page.click("#parkMenu .pm-opt");
        await g.until(() => window.__snap().park, null, 10000);
        await g.until(() => !window.__snap().park, null, 120000);
        const e = await g.snap();
        parked = Math.hypot(e.px - sl.x, e.pz - sl.z) < 3;
      }
    }
    await g.page.close(); assert.deepEqual(g.errors, []);
    if (parked) break;
  }
  assert.ok(parked, "parked in the bay");
});

test('cheats are off by default and on with "cheats": true', { timeout: 120000 }, async () => {
  const off = await openGame(browser, srv.url);
  const m0 = (await off.snap()).money;
  await off.page.keyboard.type("paldo", { delay: 80 }); await off.page.waitForTimeout(300);
  assert.equal((await off.snap()).money, m0, "no cheat in a normal build");
  await off.page.close(); assert.deepEqual(off.errors, []);
  const s = await serve("default", { gameplay: { cheats: true } });
  try {
    const on = await openGame(browser, s.url, { save: baseSave({ fuel: 0.2, hunger: 0.1, health: 0.3 }) });
    const a = await on.snap();
    await on.page.keyboard.type("paldo", { delay: 80 }); await on.page.waitForTimeout(300);
    assert.equal((await on.snap()).money, a.money + 1000);
    await on.page.keyboard.type("omsim", { delay: 80 }); await on.page.waitForTimeout(300);
    const b = await on.snap(); assert.ok(b.fuel > 0.99 && b.hunger > 0.99 && b.health > 0.99, "all full");
    assert.equal(await on.page.evaluate(() => document.body.classList.contains("photo")), false, "P in the code doesn't leave photo mode on");
    await on.page.close(); assert.deepEqual(on.errors, []);
  } finally { await s.close(); }
});

test("two brands keep separate saves on one origin", { timeout: 60000 }, async () => {
  // a save from another brand under its own key is not this brand's save
  const g = await openGame(browser, srv.url, { id: "someoneelse", save: baseSave({ money: 99999 }) });
  const v = await g.snap();
  assert.notEqual(v.money, 99999);
  assert.equal(await g.page.evaluate(() => localStorage.getItem("wl_someoneelse_save_v1") !== null), true);
  await g.page.close(); assert.deepEqual(g.errors, []);
});
