// The brand config: validation and defaults (no browser), the brand files, what ends up in a build, and what must not be in this folder.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SETTINGS } from "../src/brand-config.ts";
import { validateBrand, readBrandFile, requiredErrors, imageErrors, legacyEnvErrors, cheatsOn, stripComments } from "../tools/brand-config.ts";
import { buildBrand } from "./helpers.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = fs.readFileSync(path.join(ROOT, "src/game/00-brand.js"), "utf8");
// the real parser out of the real part (the DOM half of the part isn't needed: it starts at the page-identity comment)
const parser = new Function("window", "__BASE__", "console", SRC.slice(0, SRC.indexOf("// page identity")).replace(/import\.meta\.env\.BASE_URL/g, "__BASE__") + "\nreturn { BRAND, SAVE_KEY, parseBrand };");
function brand(config, base = "/") {
  const warnings = [], { BRAND, SAVE_KEY } = parser({ __BRAND_CONFIG__: config }, base, { warn: m => warnings.push(m) });
  return { b: BRAND, warnings, SAVE_KEY };
}
const FIXTURES = path.join(ROOT, "test", "fixtures");
const readJson = f => JSON.parse(fs.readFileSync(f, "utf8"));
const file = name => readJson(path.join(FIXTURES, "brands", name + ".json"));
const repoBrand = () => readBrandFile(path.join(ROOT, "brand.json")).settings;   // it has comments, so it is read the way the build reads it
const REAL = /\b(Grab|GrabFood|Gojek|GoJek|Angkas|JoyRide|Joyride|Lalamove|Uber|Lyft|foodpanda|Foodpanda|DoorDash|Deliveroo|Shopee|Lazada|FedEx|DHL|UPS)\b/;   // no real ride-hailing or delivery brands in what ships
const contrast = (a, b) => { const lum = h => { const [r, g, bl] = [1, 3, 5].map(i => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * bl; }; const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const theme = t => ({ theme: t }), bill = t => ({ billboards: t }), who = t => ({ brand: t }), play = t => ({ gameplay: t });

test("no settings at all gives a full, neutral default brand and no warnings", () => {
  for (const config of [{}, undefined, null]) {
    const { b, warnings, SAVE_KEY } = brand(config);
    assert.deepEqual(warnings, []);
    assert.equal(b.service, "both");
    assert.deepEqual([...b.jobTypes].sort(), ["parcel", "taxi"]);
    assert.equal(b.id, "rider");
    assert.equal(SAVE_KEY, "wl_rider_save_v1");
    assert.equal(b.cheats, false);
    assert.ok(b.name && b.tagline);
    assert.equal(b.credit, null);
    assert.ok(b.billboardDensity > 0 && b.ads.length >= 1);
    assert.equal(b.colors.shirt, b.colors.primary, "shirt derives from primary");
    assert.equal(b.colors.helmet, b.colors.secondary, "helmet derives from secondary");
    assert.equal(b.colors.bike, b.colors.primary, "bike derives from primary");
    assert.equal(b.colors.box, b.colors.secondary, "box derives from secondary");
    for (const c of Object.values(b.colors)) assert.match(c, /^#[0-9a-f]{6}$/);
  }
});

test("BRAND is deeply frozen", () => {
  const { b } = brand(bill({ ads: [{ title: "a" }, { title: "b" }] }));
  for (const o of [b, b.colors, b.ads, b.ads[0], b.jobTypes]) assert.ok(Object.isFrozen(o));
});

test("invalid colours fall back with a warning, and never crash", () => {
  for (const bad of ["red", "#12", "#gggggg", "rgb(1,2,3)", "javascript:alert(1)", "#1234567", 123, true, ["#fff"], {}]) {
    const { b, warnings } = brand(theme({ primary: bad, shirt: bad }));
    assert.equal(b.colors.primary, "#f6c900", String(bad));
    assert.equal(b.colors.shirt, b.colors.primary);
    assert.equal(warnings.length, 2, String(bad));
  }
});

test('colours are normalised; "" means the default, with no warning', () => {
  assert.equal(brand(theme({ primary: "#ABC" })).b.colors.primary, "#aabbcc");
  assert.equal(brand(theme({ primary: "ff6600" })).b.colors.primary, "#ff6600");
  assert.equal(brand(theme({ primary: " #FF6600 " })).b.colors.primary, "#ff6600");
  const { b, warnings } = brand(theme({ primary: "", shirt: "" }));
  assert.equal(b.colors.primary, "#f6c900");
  assert.deepEqual(warnings, []);
});

test("the service mode: known values, any case; unknown falls back to both with a warning", () => {
  assert.deepEqual([...brand(play({ service: "delivery" })).b.jobTypes], ["parcel"]);
  assert.deepEqual([...brand(play({ service: "passenger" })).b.jobTypes], ["taxi"]);
  assert.deepEqual([...brand(play({ service: " PASSENGER " })).b.jobTypes], ["taxi"]);
  for (const bad of ["cargo", "constructor", "toString", "__proto__"]) {
    const { b, warnings } = brand(play({ service: bad }));
    assert.equal(b.service, "both", bad);
    assert.equal(warnings.length, 1, bad);
  }
});

test("brand id namespaces the save and is cleaned up", () => {
  assert.equal(brand(who({ id: "acme" })).SAVE_KEY, "wl_acme_save_v1");
  assert.notEqual(brand(who({ id: "acme" })).SAVE_KEY, brand(who({ id: "other" })).SAVE_KEY);
  const { b, warnings } = brand(who({ id: "Acme Rides!" }));
  assert.equal(b.id, "acme-rides");
  assert.equal(warnings.length, 1);
});

test("billboard density: 0 stays 0, out of range clamps, junk falls back", () => {
  assert.equal(brand(bill({ density: 0 })).b.billboardDensity, 0);
  assert.equal(brand(bill({ density: 0.5 })).b.billboardDensity, 0.5);
  assert.equal(brand(bill({ density: "0.5" })).b.billboardDensity, 0.5, "a number in quotes is forgiven");
  const hi = brand(bill({ density: 7 })); assert.equal(hi.b.billboardDensity, 1); assert.equal(hi.warnings.length, 1);
  const lo = brand(bill({ density: -1 })); assert.equal(lo.b.billboardDensity, 0); assert.equal(lo.warnings.length, 1);
  for (const junk of ["lots", true, [], {}]) { const j = brand(bill({ density: junk })); assert.equal(j.b.billboardDensity, 0.35, String(junk)); assert.equal(j.warnings.length, 1, String(junk)); }
});

test("ads: images and text, with unsafe URLs and junk dropped", () => {
  const { b, warnings } = brand(bill({ ads: [{ image: "/brand/a.png" }, { image: " https://cdn.example.com/b.webp?x=1 " }, { title: "Hello there", subtitle: "Small print" }, { title: "/not/an/image.png" }, { image: "/weird/path" }, { image: "javascript:alert(1)" }, { image: "data:text/html,x" }, "just a string", 5, null, {}] }));
  assert.deepEqual(b.ads.map(a => a.kind), ["image", "image", "text", "text", "image"]);
  assert.equal(b.ads[0].src, "/brand/a.png");
  assert.equal(b.ads[1].src, "https://cdn.example.com/b.webp?x=1");
  assert.deepEqual([b.ads[2].title, b.ads[2].sub], ["Hello there", "Small print"]);
  assert.equal(b.ads[3].title, "/not/an/image.png");
  assert.equal(warnings.length, 6);
  // root-relative paths follow a sub-folder deploy
  assert.equal(brand(bill({ ads: [{ image: "/brand/a.png" }] }), "/game/").b.ads[0].src, "/game/brand/a.png");
});

test("no ads setting gives two default ads; an empty or unusable list gives the brand's own ad, not another brand's text", () => {
  assert.deepEqual(brand({}).b.ads.map(a => a.title), ["City Rider", "Your ad here"]);
  for (const ads of [[], [{}], "not a list"]) {
    const { b } = brand({ brand: { name: "Acme" }, billboards: { ads } });
    assert.deepEqual(b.ads.map(a => a.title), ["Acme"], JSON.stringify(ads));
  }
});

test("a misspelled or misplaced setting warns instead of silently doing nothing", () => {
  for (const [config, name] of [[{ theme: { primry: "#fff" } }, "theme.primry"], [{ theem: {} }, "theem"], [{ primary: "#fff" }, "primary"], [{ brand: { credit: { label: "x" } } }, "brand.credit.label"], [{ billboards: { ads: [{ title: "x", sub: "y" }] } }, "billboards.ads.sub"], [JSON.parse('{"__proto__":{"x":1}}'), "__proto__"]]) {
    const { warnings } = brand(config);
    assert.equal(warnings.length, 1, name);
    assert.ok(warnings[0].includes("[brand] " + name + ":"), warnings[0]);
  }
});

test("wrong shapes never crash", () => {
  for (const config of [[], [1], 5, "str", true, { brand: 5 }, { theme: null }, { gameplay: [] }, { billboards: "x" }, { brand: { name: 5, tagline: {}, logo: [], id: null, credit: "me" } }, { gameplay: { service: 5 } }]) {
    const { b } = brand(config);
    assert.ok(b.name && b.ads.length >= 1 && b.jobTypes.length >= 1, JSON.stringify(config));
  }
  assert.equal(brand(who({ name: 5 })).b.name, "City Rider");
  assert.equal(brand(who({ name: 5 })).warnings.length, 1);
});

test("logo and credit: only safe links get through", () => {
  assert.equal(brand(who({ logo: "javascript:alert(1)" })).b.logo, "");
  assert.equal(brand(who({ logo: "/brand/x/logo.svg" })).b.logo, "/brand/x/logo.svg");
  assert.deepEqual({ ...brand(who({ credit: { name: "Acme", url: "https://a.example/" } })).b.credit }, { label: "Acme", url: "https://a.example/" });
  assert.deepEqual({ ...brand(who({ credit: { name: "Acme" } })).b.credit }, { label: "Acme", url: "" });
  assert.equal(brand(who({ credit: { name: "", url: "" } })).b.credit, null);
  const bad = brand(who({ credit: { name: "Acme", url: "javascript:alert(1)" } }));
  assert.deepEqual({ ...bad.b.credit }, { label: "Acme", url: "" });
  assert.equal(bad.warnings.length, 1);
});

test("cheats only with true", () => {
  for (const v of [undefined, null, false]) { const { b, warnings } = brand(play({ cheats: v })); assert.equal(b.cheats, false, String(v)); assert.deepEqual(warnings, []); }
  for (const v of ["true", "", 1, "yes"]) { const { b, warnings } = brand(play({ cheats: v })); assert.equal(b.cheats, false, String(v)); assert.equal(warnings.length, 1, String(v)); }
  assert.equal(brand(play({ cheats: true })).b.cheats, true);
});

test("text on the accent stays readable, whatever the accent", () => {
  for (const accent of ["#ffff00", "#f59f00", "#ffffff", "#000000", "#0b7285", "#d6336c", "#7fff00"]) {
    const { colors: c } = brand(theme({ accent })).b;
    assert.ok(contrast(c.onAccent, c.accent) >= 4.5, accent + " on-accent " + contrast(c.onAccent, c.accent));
    assert.ok(contrast(c.accentInk, "#ffffff") >= 4.5, accent + " ink " + contrast(c.accentInk, "#ffffff"));
  }
});

test("the test brands load cleanly and are deliberately different", () => {
  const load = mode => brand(file(mode));
  const p = load("sample-parcel"), r = load("sample-ride"), d = load("default");
  for (const x of [p, r, d]) assert.deepEqual(x.warnings, [], "no warnings");
  assert.deepEqual([...p.b.jobTypes], ["parcel"]);
  assert.deepEqual([...r.b.jobTypes], ["taxi"]);
  assert.equal(d.b.service, "both");
  for (const k of ["shirt", "helmet", "bike", "houseWall", "houseRoof", "accent"]) {
    assert.notEqual(p.b.colors[k], r.b.colors[k], k);
    assert.notEqual(p.b.colors[k], d.b.colors[k], k);
    assert.notEqual(r.b.colors[k], d.b.colors[k], k);
  }
  for (const x of [p, r]) {
    assert.ok(x.b.ads.length >= 3);
    for (const a of x.b.ads) if (a.kind === "image") assert.ok(fs.existsSync(path.join(FIXTURES, a.src)), a.src + " is in the fixtures");
  }
  assert.notEqual(p.b.ads[0].src, r.b.ads[0].src);
});

test("this repo's brand.json loads cleanly, and its images are in public/", () => {
  const { b, warnings } = brand(repoBrand());
  assert.deepEqual(warnings, []);
  for (const src of [b.logo, ...b.ads.filter(a => a.kind === "image").map(a => a.src)]) {
    if (src && src[0] === "/") assert.ok(fs.existsSync(path.join(ROOT, "public", src)), src + " is missing from public/");
  }
});

test("this repo's brand.json passes the build's checks", () => {
  const { settings, errors } = readBrandFile(path.join(ROOT, "brand.json"));
  assert.deepEqual(errors, []);
  assert.deepEqual([...validateBrand(settings), ...requiredErrors(settings)], []);
});

test("one repo, one brand: a single brand.json, plus demo skins only in brands/<name>/brand.json", () => {
  assert.deepEqual(fs.readdirSync(ROOT).filter(f => /brand|\.env/i.test(f)).filter(f => f !== "brands"), ["brand.json"]);
  const skins = path.join(ROOT, "brands");
  if (!fs.existsSync(skins)) return;
  for (const name of fs.readdirSync(skins)) {
    assert.match(name, /^[a-z0-9-]+$/, "skin folder name");
    assert.deepEqual(fs.readdirSync(path.join(skins, name)), ["brand.json"], `brands/${name} holds only brand.json (its images go in public/brands/${name}/)`);
  }
});

test("the template's brand.json is the neutral brand", () => {
  const mine = repoBrand();
  if (mine.brand.id === "rider") assert.deepEqual(mine, file("default"));   // a client repo has its own ID, and its own values
});

test("the neutral brand lists every setting, so a new client can fill it in", () => {
  const d = file("default");
  assert.deepEqual(Object.keys(d), Object.keys(SETTINGS));
  for (const [section, keys] of Object.entries(SETTINGS)) assert.deepEqual(Object.keys(d[section]), [...keys], section);
  assert.deepEqual(d.billboards.ads, [], "no ad text to forget to change: a new brand's billboards show its own name");
});

test("reading brand.json: a BOM is fine; broken JSON, UTF-16 and a missing file are named", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "wl-read-")), f = path.join(dir, "brand.json");
  try {
    fs.writeFileSync(f, '﻿{"brand":{"name":"A"}}'); assert.deepEqual(readBrandFile(f), { settings: { brand: { name: "A" } }, errors: [] });
    fs.writeFileSync(f, '{"brand":{"name":"A",}}'); assert.match(readBrandFile(f).errors[0], /not valid JSON/);
    fs.writeFileSync(f, Buffer.from('{"a":1}', "utf16le")); assert.match(readBrandFile(f).errors[0], /UTF-8/);
    assert.match(readBrandFile(path.join(dir, "nope.json")).errors[0], /missing/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test("the build's checks accept good values and name the bad one", () => {
  assert.deepEqual(validateBrand({ theme: { primary: "#abc", accent: "", houseShare: 0.5 }, billboards: { ads: [{ title: "a" }, { image: "/brand/a.png" }], density: 0 }, gameplay: { cheats: false, service: "Delivery" } }), []);
  for (const [settings, what] of [
    [{ theme: { houseShare: 2 } }, "theme.houseShare"], [{ theme: { houseShare: "0.5" } }, "theme.houseShare"], [{ brand: { id: "Has Space" } }, "brand.id"],
    [{ gameplay: { cheats: "maybe" } }, "gameplay.cheats"], [{ billboards: { ads: {} } }, "billboards.ads"], [{ billboards: { ads: [{}] } }, "billboards.ads"],
    [{ billboards: { ads: [{ titel: "a" }] } }, "titel"], [{ theme: 5 }, "theme should be an object"], [{ theme: { primary: 123 } }, "theme.primary"], [{ brand: { name: 5 } }, "brand.name"],
  ]) {
    const errors = validateBrand(settings);
    assert.ok(errors.length && errors[0].includes(what), JSON.stringify(settings) + " → " + errors);
  }
  for (const bad of [null, [], "x", 5]) assert.equal(validateBrand(bad).length, 1, JSON.stringify(bad));
  assert.deepEqual(requiredErrors({ brand: { id: "a", name: "A" } }), []);
  assert.equal(requiredErrors({ brand: { id: " ", name: "A" } }).length, 1);
  assert.equal(requiredErrors(undefined).length, 2);
});

test("comments in brand.json: // and /* */ go, text in quotes stays, positions are kept", () => {
  const text = '// top\n{\n  "a": "https://x.example/path", // a link keeps its //\n  /* a\n     block */ "b": "/* not a comment */",\n  "c": "say \\"hi\\" // still text"\n}';
  const out = stripComments(text);
  assert.deepEqual(JSON.parse(out), { a: "https://x.example/path", b: "/* not a comment */", c: 'say "hi" // still text' });
  assert.equal(out.length, text.length, "same length, so error positions still point at the right place");
  assert.equal(out.split("\n").length, text.split("\n").length, "same lines");
  assert.throws(() => stripComments('{ /* never closed }'), /never closed/);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "wl-cmt-")), f = path.join(dir, "brand.json");
  try {
    fs.writeFileSync(f, '{ /* oops'); assert.match(readBrandFile(f).errors[0], /never closed/);
    fs.writeFileSync(f, '// a comment\n{ "brand": { "name": "A" } }'); assert.deepEqual(readBrandFile(f).settings, { brand: { name: "A" } });
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test("this repo's brand.json explains every setting in a comment", () => {
  const text = fs.readFileSync(path.join(ROOT, "brand.json"), "utf8");
  for (const keys of Object.values(SETTINGS)) for (const k of keys) {
    const at = text.indexOf('"' + k + '":'); assert.ok(at > 0, k);
    const before = text.slice(0, at).split("\n").slice(-2, -1)[0] || "";
    assert.match(before, /^\s*\/\//, k + " has a comment on the line above");
  }
});

test("old VITE_ settings are named, other variables are left alone", () => {
  assert.deepEqual(legacyEnvErrors({ VITE_USER_NODE_ENV: "x", MODE: "y", BASE_URL: "/" }, { VITE_CJS_IGNORE_WARNING: "1" }), []);
  const errors = legacyEnvErrors({ VITE_BRAND_NAME: "A" }, { VITE_BRAND_NAME: "A", VITE_BILLBOARDS_ADS: "[]" });
  assert.equal(errors.length, 2, "each name once");
  assert.ok(errors.every(e => e.includes("brand.json")));
});

test("cheats only with true, without quotes", () => {
  assert.equal(cheatsOn({ gameplay: { cheats: true } }), true);
  for (const s of [{ gameplay: { cheats: "true" } }, { gameplay: { cheats: 1 } }, { gameplay: {} }, {}, undefined, null, []]) assert.equal(cheatsOn(s), false, JSON.stringify(s));
});

test("a build carries no settings file and no test brand", { timeout: 120000 }, async () => {
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), "wl-brand-"));
  try {
    await buildBrand("sample-ride", outDir);
    assert.ok(!fs.readdirSync(path.join(outDir, "assets")).some(f => f.endsWith(".map")), "source maps would publish the source");
    assert.ok(!fs.existsSync(path.join(outDir, "brand", ".gitkeep")), "the placeholder file ships");
    const shipped = [path.join(outDir, "index.html"), ...fs.readdirSync(path.join(outDir, "assets")).map(f => path.join(outDir, "assets", f))].map(f => fs.readFileSync(f, "utf8")).join("");
    assert.ok(!/claude/i.test(shipped), "the old host's name ships");
    for (const code of ["paldo", "omsim", "Cheat activated"]) assert.ok(!shipped.includes(code), code + " ships with cheats off");
    assert.ok(!fs.existsSync(path.join(outDir, "brand.json")));
    const js = fs.readdirSync(path.join(outDir, "assets")).filter(f => f.endsWith(".js")).map(f => fs.readFileSync(path.join(outDir, "assets", f), "utf8")).join("");
    assert.ok(!js.includes("import.meta.env"), "import.meta.env left in the bundle");
    assert.ok(js.includes("Pillionaire Rides"), "the brand's settings are built in");
    assert.ok(!js.includes("Tumbleroo Parcels"), "another brand in the code");
    assert.ok(!fs.existsSync(path.join(outDir, "brand", "sample-ride")), "a test brand's art in the build");
  } finally { fs.rmSync(outDir, { recursive: true, force: true }); }
});

test("this folder has no analytics, secrets, ENV settings or leftover branding", () => {
  for (const gone of [".env", ".env.local", "src/brand-env.ts", "tools/brand-env.ts", "tools/client.js", "api", "tools/analytics.js", "tools/admin.html", "src/analytics.js", "test/analytics.test.mjs", "data", "vercel.json"]) assert.ok(!fs.existsSync(path.join(ROOT, gone)), gone);
  assert.ok(fs.existsSync(path.join(ROOT, "brand.json")), "settings live in brand.json");
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));
  assert.ok(!/juanderer/i.test(pkg.name));
  const deps = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies }).join(" ");
  assert.ok(!/neon|pglite/.test(deps), deps);
  const lock = fs.readFileSync(path.join(ROOT, "package-lock.json"), "utf8");
  assert.ok(!/neondatabase|pglite/.test(lock), "lockfile");
  const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
  const files = [...walk(path.join(ROOT, "src")), ...walk(path.join(ROOT, "public")).filter(f => !f.includes("vendor") && !f.includes(path.join("public", "brand"))), path.join(ROOT, "index.html")];
  for (const f of files) {
    const t = fs.readFileSync(f, "utf8");
    assert.ok(!/juanderer|roamer_save|jakenapay|privacyNote|\/api\/track|sendBeacon/i.test(t), f);
    assert.ok(!REAL.test(t), f + " names a real brand");
    if (f.includes(path.join("src", "game"))) assert.ok(!/import\.meta\.env\.VITE_/.test(t), f + " should read BRAND, not the environment");
  }
  assert.ok(!/ADMIN_|DATABASE_URL|PASS(WORD)?\b|api[_-]?key|"token"/i.test(fs.readFileSync(path.join(ROOT, "brand.json"), "utf8")), "brand.json must hold no secrets");
  for (const n of ["default", "sample-parcel", "sample-ride"]) assert.ok(!REAL.test(fs.readFileSync(path.join(FIXTURES, "brands", n + ".json"), "utf8")), n + " names a real brand");
  assert.match(fs.readFileSync(path.join(ROOT, "README.md"), "utf8"), /public file/);
});

test("the build's image check finds missing and unsafe images", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "wl-art-"));
  try {
    fs.mkdirSync(path.join(dir, "brand")); fs.writeFileSync(path.join(dir, "brand", "logo.svg"), "<svg/>");
    const errs = (logo, image) => imageErrors({ brand: { logo }, billboards: { ads: image === undefined ? [] : [{ image }] } }, [dir]);
    for (const good of ["/brand/logo.svg", "/brand/logo.svg?v=2", "https://example.com/a.png", "data:image/png;base64,AAAA"]) assert.deepEqual(errs(good), [], good);
    for (const bad of ["/brand/missing.svg", "/brand/LOGO.svg", "/brand", "banana", "javascript:alert(1)", "http://example.com/a.png"]) {
      assert.equal(errs(bad).length, 1, "logo " + bad);
      assert.equal(errs("", bad).length, 1, "ad " + bad);
    }
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test("the build's checks refuse placeholders, bad credit links and ad values that aren't text", () => {
  for (const [env, what] of [
    [{ brand: { name: "<Client Name>" } }, "placeholder"],
    [{ brand: { credit: { name: "A", url: "http://a.com" } } }, "https://"],
    [{ brand: { credit: { name: "A", url: "javascript:alert(1)" } } }, "https://"],
    [{ brand: { credit: { url: "https://a.com" } } }, "brand.credit.name"],
    [{ brand: { credit: { name: "A", link: "x" } } }, "brand.credit.link"],
    [{ brand: { credit: "me" } }, "brand.credit should be"],
    [{ billboards: { ads: [{ title: 123 }] } }, "text in quotes"],
  ]) {
    const errors = validateBrand(env);
    assert.ok(errors.some(e => e.includes(what)), JSON.stringify(env) + " → " + errors);
  }
});
