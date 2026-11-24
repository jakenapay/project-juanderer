// The three brands really look different in the running game: rider, bike, houses, UI, identity.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { launch, serve, openGame, baseSave, FAST, BRAND_ID } from "./helpers.mjs";

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });
const FAR = { ...FAST, view: "far" };

test("rider, bike, UI and identity differ by brand and survive a save with other colours", { timeout: 120000 }, async () => {
  const seen = {};
  for (const mode of ["default", "sample-parcel", "sample-ride"]) {
    const s = await serve(mode);
    try {
      const g = await openGame(browser, s.url, { id: BRAND_ID[mode], save: baseSave({ color: "#ff00ff", car: "garbage", settings: FAR }) });
      const v = await g.snap();
      const ui = await g.page.evaluate(() => { const c = getComputedStyle(document.documentElement), m = getComputedStyle(document.getElementById("menuBtn")); return { accent: c.getPropertyValue("--accent").trim(), onAccent: c.getPropertyValue("--on-accent").trim(), menuBg: m.backgroundColor, menuFg: m.color, title: document.title, icon: document.querySelector('link[rel="icon"]').href, fill: document.getElementById("fuelFill").style.background }; });
      assert.equal(ui.title, v.brand.name);
      assert.equal(ui.accent, v.brand.colors.accent);
      assert.equal(ui.onAccent, v.brand.colors.onAccent);
      assert.ok(ui.menuBg !== "rgb(255, 255, 255)", "the menu button wears the accent");
      seen[mode] = { shirt: v.shirt, helmet: v.helmet, bike: v.color, accent: ui.accent, icon: ui.icon, name: v.brand.name, id: v.saveKey };
      assert.notEqual(v.color, "#ff00ff", "a saved paint job is ignored");
      await g.page.close(); assert.deepEqual(g.errors, []);
    } finally { await s.close(); }
  }
  const [a, b, c] = Object.values(seen);
  for (const k of Object.keys(a)) { assert.notEqual(a[k], b[k], k); assert.notEqual(b[k], c[k], k); assert.notEqual(a[k], c[k], k); }
});

test("a visible share of the houses is themed, and the share setting works", { timeout: 150000 }, async () => {
  const count = async env => { const s = await serve("sample-ride", env); try { const g = await openGame(browser, s.url, { id: BRAND_ID["sample-ride"], save: baseSave({ settings: FAR }) }); const { houses } = await g.snap(); await g.page.close(); assert.deepEqual(g.errors, []); return { themed: houses.themed.length, other: houses.other }; } finally { await s.close(); } };
  const def = await count({}), all = await count({ theme: { houseShare: 1 } }), none = await count({ theme: { houseShare: 0 } });
  assert.ok(def.themed > 0 && def.other > 0, "a mix: " + JSON.stringify(def));
  assert.equal(all.other, 0); assert.ok(all.themed > 0);
  assert.equal(none.themed, 0); assert.ok(none.other > 0);
  assert.equal(def.themed + def.other, all.themed, "the same houses whatever the colours");
  assert.equal(all.themed, none.other, "the same houses whatever the colours");
});

test("all menus are free of removed features", { timeout: 60000 }, async () => {
  const s = await serve();
  try {
    const { page, errors } = await openGame(browser, s.url);
    for (const gone of ["#carMenu", "#carBtn", "#dealerMenu", "#colorMenu", "#colorBtn", '[data-gps="paint"]', '[data-gps="dealer"]', "#privacyNote"]) assert.equal(await page.$(gone), null, gone);
    await page.click("#menuBtn"); await page.waitForTimeout(200);
    const menu = await page.textContent("#mainMenu");
    assert.ok(/Jobs/.test(menu) && /AFK/.test(menu) && !/Choose car|paint|dealer/i.test(menu), menu);
    assert.ok(!/Made by/.test(menu), "no credit row without a credit");
    await page.close(); assert.deepEqual(errors, []);
  } finally { await s.close(); }
});

test("bad settings and markup in brand text can't break the page", { timeout: 60000 }, async () => {
  const s = await serve("default", { gameplay: { service: "cargo" }, theme: { primary: "not-a-colour", accent: "#zzz" }, billboards: { density: "many" },
    brand: { name: "<img src=x onerror=window.__xss=1>Acme", tagline: "<b onmouseover=window.__xss=1>hi</b>", credit: { name: "<i>me</i>", url: "javascript:alert(1)" }, logo: "javascript:alert(1)" } });
  try {
    const { page, errors, snap } = await openGame(browser, s.url, { tutorialDone: false, save: baseSave() });
    const v = await snap();
    assert.equal(v.brand.service, "both", "unknown mode falls back");
    assert.equal(v.brand.colors.primary, "#4f5bd5", "bad colour falls back");
    assert.equal(v.brand.billboardDensity, 0.35, "bad density falls back");
    assert.ok(v.offers.length === 0 || v.offers.every(t => ["taxi", "parcel"].includes(t)));
    await page.waitForTimeout(600);
    await page.click("#tutSkip"); await page.click("#menuBtn"); await page.waitForTimeout(200);
    assert.equal(await page.evaluate(() => window.__xss), undefined, "brand text is never treated as markup");
    assert.equal(await page.$("#mainMenu img, #mainMenu b b, #tutBody img"), null);
    assert.equal(await page.$("#mainMenu a.mm-dev"), null, "no javascript: link");
    await page.close(); assert.deepEqual(errors, []);
  } finally { await s.close(); }
});
