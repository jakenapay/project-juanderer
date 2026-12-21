// Billboards: deterministic and off-road, solid posts, density from brand.json, and broken images never hurt the game.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { launch, serve, openGame, baseSave, FAST, SEED } from "./helpers.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const FULL = { billboards: { density: 1 } };
const FAR = FAST;   // TODO(tests): rename; view distance is fixed at near now, so a save can no longer load more of the city
const key = b => [b.cx, b.cz, b.x, b.z, b.yaw, b.ad].join();

test("placement is deterministic for a seed, whatever order the chunks load in, and differs by seed", { timeout: 150000 }, async () => {
  const s = await serve("default", FULL);
  try {
    const list = async save => { const g = await openGame(browser, s.url, { save }); const v = await g.snap(); await g.page.close(); assert.deepEqual(g.errors, []); return { list: v.billboards.map(key).sort(), seed: v.seed }; };
    const a = await list(baseSave({ settings: FAR })), b = await list(baseSave({ settings: FAR }));
    assert.equal(a.seed, SEED);
    assert.ok(a.list.length >= 10, "density 1 builds plenty: " + a.list.length);
    assert.deepEqual(a.list, b.list, "same seed → same billboards");
    // from somewhere else: chunks load in another order, and the ones both views share must match
    const c = await list(baseSave({ settings: FAR, x: 80, z: 40 }));
    const blocks = new Set(a.list.map(k => k.split(",").slice(0, 2).join())), shared = c.list.filter(k => blocks.has(k.split(",").slice(0, 2).join()));
    assert.ok(shared.length >= 5, "the two views overlap: " + shared.length);
    assert.deepEqual(shared.sort(), a.list.filter(k => new Set(c.list.map(q => q.split(",").slice(0, 2).join())).has(k.split(",").slice(0, 2).join())).sort());
    const d = await list(baseSave({ settings: FAR, seed: 777 }));
    assert.notDeepEqual(a.list, d.list, "another seed → another city");
  } finally { await s.close(); }
});

test("billboards stay off the roads and junctions, and clear of the kerb", { timeout: 120000 }, async () => {
  const s = await serve("default", FULL);
  try {
    for (const seed of [SEED, 777, 4242]) {
      const g = await openGame(browser, s.url, { save: baseSave({ seed, settings: FAR }) });
      const { billboards: B } = await g.snap();
      assert.ok(B.length >= 8, "seed " + seed + ": " + B.length);
      for (const b of B) {
        const pts = [...b.ends, ...b.posts, [b.x, b.z]];
        for (const [x, z] of pts) {
          const dx = Math.abs(x - Math.round(x / 40) * 40), dz = Math.abs(z - Math.round(z / 40) * 40);
          assert.ok(dx > 3.9 && dz > 3.9, `point ${x},${z} on a street (grid gap ${dx},${dz})`);   // ordinary street half-width is 3
        }
        assert.ok(b.kerbGap >= 1.2, "at least 1.2 m clear of the kerb (avenues included): " + b.kerbGap);
        // never at a junction: the crossing road is well away from the board's own axis
        const along = b.yaw ? b.x : b.z, gap = Math.abs(along - Math.round(along / 40) * 40);
        assert.ok(gap >= 9, "away from the junction: " + gap);
      }
      await g.page.close(); assert.deepEqual(g.errors, []);
    }
  } finally { await s.close(); }
});

test("the posts are solid: riding into one stops you", { timeout: 480000 }, async () => {
  const s = await serve("default", FULL);
  try {
    const first = await openGame(browser, s.url); const { billboards: B } = await first.snap(); await first.page.close();
    let tested = 0;
    for (const b of B.slice(0, 8)) {
      if (tested) break;
      const [px, pz] = b.posts[0], ax = b.yaw ? 0 : 1, az = b.yaw ? 1 : 0, nx = az, nz = ax;                       // n: square-on to the board
      for (const sd of [1, -1]) {
        const start = { x: px + nx * sd * 6, z: pz + nz * sd * 6 }, h = Math.atan2(-nx * sd, -nz * sd);
        const g = await openGame(browser, s.url, { save: baseSave({ ...start, h }) });
        await g.page.keyboard.down("KeyW"); await g.page.waitForTimeout(10000); await g.page.keyboard.up("KeyW");   // long enough on a slow test machine too
        const v = await g.snap(); await g.page.close(); assert.deepEqual(g.errors, []);
        const side = (v.px - px) * nx + (v.pz - pz) * nz, near = Math.hypot(v.px - px, v.pz - pz);
        if (near > 2.2) continue;                                                                                   // something else was in the way; try elsewhere
        assert.ok(side * sd > 0, "stopped on the near side, not through the post (" + side + ")");
        assert.ok(near > 0.32, "not inside the post");
        tested++; break;
      }
    }
    assert.ok(tested >= 1, "reached a post to test");
  } finally { await s.close(); }
});

test("density 0 means none (and no ad is even loaded)", { timeout: 60000 }, async () => {
  const s = await serve("sample-ride", { billboards: { density: 0 } });
  try {
    const g = await openGame(browser, s.url, { id: "pillionaire", save: baseSave({ settings: FAR }) });
    const asked = []; g.page.on("request", r => { if (/\/brand\/.*ad-/.test(r.url())) asked.push(r.url()); });
    await g.page.waitForTimeout(1500);
    const v = await g.snap();
    assert.equal(v.billboards.length, 0); assert.deepEqual(v.ads, []); assert.deepEqual(asked, []);
    await g.page.close(); assert.deepEqual(g.errors, []);
  } finally { await s.close(); }
});

test("ads rotate across billboards, and every sample ad gets used", { timeout: 60000 }, async () => {
  const s = await serve("sample-parcel", FULL);
  try {
    const g = await openGame(browser, s.url, { id: "tumbleroo", save: baseSave({ settings: FAR }) });
    await g.until(() => window.__snap().ads.includes("image"), null, 20000);
    const v = await g.snap();
    assert.equal(new Set(v.billboards.map(b => b.ad)).size, v.brand.ads.length, "all ads in use");
    v.ads.forEach((st, i) => { if (v.brand.ads[i].kind === "image") assert.equal(st, "image", v.brand.ads[i].src); else assert.equal(st, "text"); });
    await g.page.close(); assert.deepEqual(g.errors, []);
  } finally { await s.close(); }
});

test("broken and cross-origin images fall back to the brand-name ad, once, with no error loop", { timeout: 120000 }, async () => {
  const png = fs.readFileSync(path.join(ROOT, "test/fixtures/brand/sample-parcel/ad-1.svg"));
  const other = http.createServer((req, res) => {   // another origin: one path with CORS headers, one without
    res.setHeader("Content-Type", "image/svg+xml"); if (req.url.startsWith("/cors/")) res.setHeader("Access-Control-Allow-Origin", "*"); res.end(png); });
  await new Promise(r => other.listen(0, "127.0.0.1", r));
  const O = "http://127.0.0.1:" + other.address().port;
  const ADS = [...["/brand/nope/missing.png", "/favicon.svg.broken.jpg", O + "/nocors/a.svg", O + "/cors/b.svg", "http://127.0.0.1:9/refused.png"].map(image => ({ image })), { title: "Plain", subtitle: "text" }];
  const s = await serve("default", { billboards: { density: 1, ads: ADS } });
  try {
    const g = await openGame(browser, s.url, { save: baseSave({ settings: FAR }) });
    const pageErrors = g.errors.filter(e => e.startsWith("pageerror")); assert.deepEqual(pageErrors, []);
    await g.until(() => { const a = window.__snap().ads, n = window.__snap().brand.ads.length; return a.length === n ? !a.includes("loading") : false; }, null, 40000).catch(() => {});
    const v = await g.snap();
    const by = Object.fromEntries(v.brand.ads.map((a, i) => [a.src || a.title, v.ads[i]]));
    assert.equal(by["/brand/nope/missing.png"], "fallback");
    assert.equal(by["/favicon.svg.broken.jpg"], "fallback");
    assert.equal(by[O + "/nocors/a.svg"], "fallback", "no CORS headers: not usable, not tainting");
    assert.equal(by[O + "/cors/b.svg"], "image", "with CORS headers it works");
    assert.equal(by["http://127.0.0.1:9/refused.png"], "fallback");
    assert.equal(by["Plain"], "text");
    // the browser logs one network line per failed image at most, and it never repeats
    const n0 = g.errors.length;
    assert.ok(n0 <= 4, g.errors.join("\n"));
    assert.ok(g.errors.every(e => /Failed to load resource|ERR_|CORS|Access-Control/.test(e)), g.errors.join("\n"));
    await g.page.waitForTimeout(5000);
    assert.equal(g.errors.length, n0, "no error loop");
    assert.ok((await g.snap()).billboards.length > 0, "still there, still rendering");
    await g.page.close();
  } finally { await s.close(); other.close(); }
});

test("streaming the city doesn't pile up GPU textures or lose billboards", { timeout: 300000 }, async () => {
  const s = await serve("sample-parcel", FULL);
  try {
    const g = await openGame(browser, s.url, { id: "tumbleroo" });
    await g.page.waitForTimeout(1500);
    const a = await g.snap();
    // ride on boost so the world streams new chunks in
    await g.page.keyboard.down("ShiftLeft"); await g.page.keyboard.down("KeyW");
    // ride until the city has streamed past (a slow test machine needs longer), up to 2 minutes
    const same = v => a.billboards.map(key).join() === v.billboards.map(key).join();
    let b = a; for (let t = 0; t < 120 && (t < 25 || same(b)); t++) { await g.page.waitForTimeout(1000); b = await g.snap(); }
    await g.page.keyboard.up("KeyW"); await g.page.keyboard.up("ShiftLeft");
    assert.ok(b.billboards.length > 0, "billboards along the way");
    assert.ok(new Set(a.billboards.map(key)).size !== new Set(b.billboards.map(key)).size || a.billboards.map(key).join() !== b.billboards.map(key).join(), "the city actually changed");
    assert.ok(b.ads.length <= b.brand.ads.length, "one material per ad");
    assert.ok(b.gpu.tex - a.gpu.tex <= 8, "textures " + a.gpu.tex + " → " + b.gpu.tex);
    await g.page.close(); assert.deepEqual(g.errors, []);
  } finally { await s.close(); }
});
