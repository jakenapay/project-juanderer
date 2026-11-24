// brand.json: what reaches the game, and the mistakes a build refuses.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import os from "node:os";
import path from "node:path";
import fs from "node:fs";
import { launch, serve, openGame, baseSave, buildBrand, buildFile, previewBuild, configFor, BRAND_ID } from "./helpers.mjs";
import { build } from "vite";

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

test("a build wears the brand in its brand.json, images included", { timeout: 120000 }, async () => {
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), "wl-json-"));
  try {
    await buildBrand("sample-parcel", outDir);
    assert.ok(!fs.existsSync(path.join(outDir, "brand.json")), "no settings file ships: the values are built in");
    const server = await previewBuild(outDir);
    try {
      const g = await openGame(browser, server.resolvedUrls.local[0], { id: BRAND_ID["sample-parcel"], save: baseSave() });
      const v = await g.snap();
      assert.equal(await g.page.title(), "Tumbleroo Parcels");
      assert.equal(v.brand.service, "delivery");
      assert.equal(await g.page.evaluate(async src => (await fetch(src)).status, v.brand.logo), 200);
      await g.page.close(); assert.deepEqual(g.errors, []);
    } finally { await new Promise(r => server.httpServer.close(r)); }
  } finally { fs.rmSync(outDir, { recursive: true, force: true }); }
});

test("a build for a sub-folder works from that sub-folder", { timeout: 120000 }, async () => {
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), "wl-sub-"));
  try {
    await buildBrand("sample-parcel", outDir, { base: "/game/" });
    const server = await previewBuild(outDir, { base: "/game/" });
    try {
      const url = server.resolvedUrls.local[0];
      assert.match(url, /\/game\/$/);
      const g = await openGame(browser, url, { id: BRAND_ID["sample-parcel"], save: baseSave() });
      assert.equal(await g.page.title(), "Tumbleroo Parcels");
      assert.match((await g.snap()).brand.logo, /^\/game\/brand\//);
      await g.page.close();
      assert.deepEqual(g.errors.filter(e => !e.includes("/brand/sample-")), []);   // the test brands' art is only served at the root
    } finally { await new Promise(r => server.httpServer.close(r)); }
  } finally { fs.rmSync(outDir, { recursive: true, force: true }); }
});

test("a broken brand.json in development still starts the game, and says why", { timeout: 90000 }, async () => {
  const s = await serve("default", '{"brand":{"name":"oops",}}');
  try {
    const warnings = [], g = await openGame(browser, s.url);
    g.page.on("console", m => { if (m.type() === "warning") warnings.push(m.text()); });
    await g.page.reload(); await g.page.waitForSelector("#splash", { state: "hidden", timeout: 30000 });
    assert.equal(await g.page.title(), "City Rider");
    assert.ok(warnings.some(w => w.includes("brand.json is not valid JSON")), warnings.join(" | "));
    await g.page.close(); assert.deepEqual(g.errors, []);
  } finally { await s.close(); }
});

const GOOD = { brand: { id: "acme", name: "Acme" } };
const inTempDir = async run => { const dir = fs.mkdtempSync(path.join(os.tmpdir(), "wl-src-")); try { await run(dir); } finally { fs.rmSync(dir, { recursive: true, force: true }); } };
// a build of the brand.json in dir, kept in memory
const buildIn = (dir, extra = {}) => build(configFor(path.join(dir, "brand.json"), { logLevel: "silent", ...extra, build: { write: false } }));
const write = (dir, settings) => fs.writeFileSync(path.join(dir, "brand.json"), typeof settings === "string" ? settings : JSON.stringify(settings));
const withGood = more => ({ ...GOOD, ...more, brand: { ...GOOD.brand, ...more.brand } });

for (const [why, settings, message] of [
  ["broken JSON", '{"brand":{"id":"acme","name":"Acme",}}', /brand\.json is not valid JSON/],
  ["a list instead of an object", "[]", /should be an object/],
  ["a misspelled setting", withGood({ theme: { primry: "#ff6600" } }), /theme\.primry is not a setting/],
  ["a misspelled section", withGood({ theem: {} }), /theem is not a setting/],
  ["a wrong colour", withGood({ theme: { primary: "orange" } }), /not a hex colour/],
  ["a wrong service", withGood({ gameplay: { service: "cargo" } }), /delivery, passenger or both/],
  ["cheats in quotes", withGood({ gameplay: { cheats: "true" } }), /true or false, without quotes/],
  ["a number in quotes", withGood({ billboards: { density: "0.5" } }), /number from 0 to 1/],
  ["a name over the limit", withGood({ brand: { name: "x".repeat(41) } }), /over 40 characters/],
  ["a blank brand name", { brand: { id: "acme" } }, /brand\.name is blank/],
  ["a missing logo", withGood({ brand: { logo: "/brand/nope.svg" } }), /brand\.logo is missing from public/],
  ["a missing ad image", withGood({ billboards: { ads: [{ image: "/brand/nope.png" }] } }), /item 1 is missing from public/],
  ["a leftover placeholder", withGood({ brand: { name: "<Client Name>" } }), /placeholder/],
]) {
  test(`a build refuses ${why}`, { timeout: 60000 }, () => inTempDir(async dir => {
    write(dir, settings);
    await assert.rejects(buildIn(dir), message);
  }));
}

test("a build accepts a good brand.json, with or without a UTF-8 BOM", { timeout: 60000 }, () => inTempDir(async dir => {
  write(dir, GOOD);
  await buildIn(dir);
  fs.writeFileSync(path.join(dir, "brand.json"), "﻿" + JSON.stringify(GOOD));
  await buildIn(dir);
}));
test("a build accepts comments in brand.json, and links keep their //", { timeout: 60000 }, () => inTempDir(async dir => {
  write(dir, `// the brand
{ "brand": { /* who */ "id": "acme", "name": "Acme", // the name
 "credit": { "name": "A", "url": "https://example.com/a" } } }`);
  await buildIn(dir);
}));
test("a build refuses a missing brand.json", { timeout: 60000 }, () => inTempDir(async dir => {
  await assert.rejects(buildIn(dir), /brand\.json is missing/);
}));
test("a build refuses a brand.json saved as UTF-16", { timeout: 60000 }, () => inTempDir(async dir => {
  fs.writeFileSync(path.join(dir, "brand.json"), Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(JSON.stringify(GOOD), "utf16le")]));
  await assert.rejects(buildIn(dir), /Save it as UTF-8/);
}));
test("a build refuses an old VITE_ setting in a .env file, so only brand.json decides", { timeout: 60000 }, () => inTempDir(async dir => {
  write(dir, GOOD);
  fs.writeFileSync(path.join(dir, ".env"), 'VITE_BRAND_NAME="Other"\n');
  await assert.rejects(buildIn(dir, { envDir: dir }), /VITE_BRAND_NAME .* settings now live in brand\.json/);
}));
test("a build refuses an old VITE_ setting from the terminal, so only brand.json decides", { timeout: 60000 }, () => inTempDir(async dir => {
  write(dir, GOOD);
  process.env.VITE_THEME_PRIMARY = "#ff0000";
  try { await assert.rejects(buildIn(dir), /VITE_THEME_PRIMARY .* settings now live in brand\.json/); }
  finally { delete process.env.VITE_THEME_PRIMARY; }
}));

test("the cheat codes are only in a build that turns them on", { timeout: 120000 }, () => inTempDir(async dir => {
  write(dir, withGood({ gameplay: { cheats: true } }));
  const outDir = path.join(dir, "out");
  await buildFile(path.join(dir, "brand.json"), outDir);
  const js = fs.readdirSync(path.join(outDir, "assets")).filter(f => f.endsWith(".js")).map(f => fs.readFileSync(path.join(outDir, "assets", f), "utf8")).join("");
  assert.ok(js.includes("paldo"), "cheats on, but the codes are missing");
}));
