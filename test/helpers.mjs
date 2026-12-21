// Shared by the browser tests: Chrome, a server for a test brand, and a game page with a chosen save.
// The tests use their own brands in test/fixtures/brands/, so they still work once a client's brand is in this repo's brand.json.
// Game state is read through the game's own window.__gameTest.snapshot hook.
// Needs Google Chrome installed (set CHROME_CHANNEL=msedge to use Edge instead).
import { build, createServer, preview, mergeConfig } from "vite";
import { chromium } from "playwright-core";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createConfig } from "../vite.config.ts";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export const launch = () => chromium.launch({
  channel: process.env.CHROME_CHANNEL || "chrome",
  headless: true,
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--autoplay-policy=no-user-gesture-required"],
});

// test brands → the save-key namespace of that brand
export const BRAND_ID = { default: "rider", "sample-parcel": "tumbleroo", "sample-ride": "pillionaire" };
export const IGNORED = /fonts\.(googleapis|gstatic)/;   // web fonts may be offline


const FIXTURES = path.join(ROOT, "test", "fixtures");
process.env.BRAND_TEST_ART = FIXTURES;   // the build's image check also looks here, because this art stays out of public/
export const brandFile = name => path.join(FIXTURES, "brands", name + ".json");

const isObject = v => v !== null && typeof v === "object" && !Array.isArray(v);
const merge = (base, over) => Object.fromEntries([...new Set([...Object.keys(base), ...Object.keys(over)])].map(k => [k, isObject(base[k]) && isObject(over[k]) ? merge(base[k], over[k]) : (k in over ? over[k] : base[k])]));

// a brand.json to run: a test brand as it is, or with some values changed (as sections), or text written as it is (to try a broken file)
export function brandWith(name = "default", settings) {
  if (settings === undefined) return { file: brandFile(name), cleanup() {} };
  const text = typeof settings === "string" ? settings : JSON.stringify(merge(JSON.parse(fs.readFileSync(brandFile(name), "utf8")), settings), null, 2);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "wl-brand-")), file = path.join(dir, "brand.json");
  fs.writeFileSync(file, text);
  return { file, cleanup: () => fs.rmSync(dir, { recursive: true, force: true }) };
}

// the repo's own Vite settings, pointed at another brand.json. configFile: false, so vite.config.ts isn't loaded a second time with this repo's brand
export const configFor = (file, extra = {}) => mergeConfig(createConfig(file), { configFile: false, ...extra });

// the test brands' art lives in test/fixtures/brand/, so it never ships in a build
function fixtureArt() {
  const serveArt = (req, res, next) => {
    const url = req.url.split("?")[0];
    if (!/^\/brand\/sample-[\w-]+\/[\w.-]+$/.test(url)) return next();
    const file = path.join(FIXTURES, url);
    if (!fs.existsSync(file)) return next();
    res.setHeader("Content-Type", "image/svg+xml");
    res.end(fs.readFileSync(file));
  };
  return { name: "test-art", configureServer(s) { s.middlewares.use(serveArt); }, configurePreviewServer(s) { s.middlewares.use(serveArt); } };
}

// a dev server for a test brand. `settings` overrides some of its values, as sections
export async function serve(name = "default", settings) {
  const brand = brandWith(name, settings);
  const server = await createServer(configFor(brand.file, { logLevel: "silent", plugins: [fixtureArt()], server: { port: 0, open: false } }));
  await server.listen();
  return { url: server.resolvedUrls.local[0], close: async () => { await server.close(); brand.cleanup(); } };
}

// a production build of a test brand
export const buildFile = (file, outDir, options = {}) => build(configFor(file, { logLevel: "error", ...options, build: { outDir, emptyOutDir: true } }));
export const buildBrand = (name, outDir, options = {}) => buildFile(brandFile(name), outDir, options);
export const previewBuild = (outDir, options = {}) => preview({ logLevel: "error", plugins: [fixtureArt()], ...options, build: { outDir }, preview: { port: 0, open: false } });

// the settings a test save carries (graphics are fixed in the game, see 40-settings-save.js)
export const FAST = { fines: false };   // graphics and world density are fixed in the game now, so a save can't make it lighter
export const SEED = 12345;
export const baseSave = (extra = {}) => ({ seed: SEED, x: -1.5, z: 0, h: 0, fuel: 1, health: 1, hunger: 1, hour: 10, weather: "clear", money: 1000, settings: FAST, ...extra });

export async function openGame(browser, url, { id = "rider", save = baseSave(), tutorialDone = true } = {}) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } }), errors = [];
  page.on("pageerror", e => errors.push("pageerror: " + e.message));
  page.on("console", m => { if (m.type() === "error" && !IGNORED.test(m.location().url) && !IGNORED.test(m.text())) errors.push("console: " + m.text() + " @ " + m.location().url); });
  await page.addInitScript(({ id, save, tutorialDone }) => {
    if (save) localStorage.setItem("wl_" + id + "_save_v1", JSON.stringify(save));
    if (tutorialDone) localStorage.setItem("wl_" + id + "_tutorial_done", "1");
    localStorage.setItem("wl_" + id + "_hud_open", "");
    window.__gameTest = { snapshot(fn) { window.__snap = fn; }, goTo(fn) { window.__goTo = fn; } };   // goTo: test harness only, places the bike
  }, { id, save, tutorialDone });
  await page.goto(url);
  await page.waitForFunction(() => typeof window.__snap === "function", null, { timeout: 60000 });
  await page.waitForSelector("#splash", { state: "hidden", timeout: 30000 });
  const snap = () => page.evaluate(() => window.__snap(true));
  const until = (fn, arg, timeout = 60000) => page.waitForFunction(fn, arg, { timeout, polling: 100 });
  const hold = async (keys, ms) => { for (const k of keys) await page.keyboard.down(k); await page.waitForTimeout(ms); for (const k of keys) await page.keyboard.up(k); };
  return { page, errors, snap, until, hold };
}
