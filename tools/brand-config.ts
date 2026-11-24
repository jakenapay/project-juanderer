// Reads and checks brand.json, the only source of this repo's brand, and hands it to the game as `virtual:brand`.
// A build stops on a mistake, so it can't reach players; `npm run dev` only warns, so you can keep editing.
import fs from "node:fs";
import path from "node:path";
import type { Plugin } from "vite";
import { SETTINGS } from "../src/brand-config.ts";

export const BRAND_FILE = "brand.json";
export const VIRTUAL_BRAND = "virtual:brand";
const RESOLVED_BRAND = "\0" + VIRTUAL_BRAND;

type Obj = Record<string, unknown>;
type Get = (key: string) => unknown;
const isObject = (v: unknown): v is Obj => v !== null && typeof v === "object" && !Array.isArray(v);
const has = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k);
const PLACEHOLDER = /<[^<>]*>/;   // <Client Name>, left over from the README's example
const COLOURS = ["primary", "secondary", "accent", "shirt", "helmet", "bike", "box", "houseWall", "houseRoof"].map(k => "theme." + k);
const LIMITS: Record<string, number> = { "brand.id": 40, "brand.name": 40, "brand.tagline": 70 };
const LEGACY_ENV = /^VITE_(BRAND|GAMEPLAY|THEME|BILLBOARDS)_/;   // the settings' old home, before brand.json

export interface BrandFile { settings: unknown; errors: string[] }

// brand.json may have // and /* */ comments ("JSON with comments", as in VS Code's settings), to explain each setting.
// Each comment becomes spaces, so JSON.parse still reports the right line and column. Text in quotes is left alone: "https://..." keeps its //
export function stripComments(text: string): string {
  let out = "", i = 0, inString = false;
  while (i < text.length) {
    const c = text[i], next = text[i + 1];
    if (inString) { out += c; if (c === "\\" && i + 1 < text.length) { out += next; i += 2; continue; } if (c === '"') inString = false; i++; continue; }
    if (c === '"') { inString = true; out += c; i++; continue; }
    if (c === "/" && next === "/") { while (i < text.length && text[i] !== "\n") { out += text[i] === "\r" ? "\r" : " "; i++; } continue; }
    if (c === "/" && next === "*") {
      const end = text.indexOf("*/", i + 2);
      if (end < 0) throw new Error("a /* comment is never closed with */");
      for (; i < end + 2; i++) out += text[i] === "\n" || text[i] === "\r" ? text[i] : " ";
      continue;
    }
    out += c; i++;
  }
  return out;
}

export function readBrandFile(file: string): BrandFile {
  const name = path.basename(file);
  if (!file || !fs.existsSync(file)) return { settings: undefined, errors: [`${name} is missing. Copy it from the template`] };
  const bytes = fs.readFileSync(file);
  const utf16 = (bytes[0] === 0xff && bytes[1] === 0xfe) || (bytes[0] === 0xfe && bytes[1] === 0xff) || bytes.includes(0);
  if (utf16) return { settings: undefined, errors: [`${name} can't be read. Save it as UTF-8`] };
  try { return { settings: JSON.parse(stripComments(bytes.toString("utf8").replace(/^﻿/, ""))), errors: [] }; }
  catch (e) { return { settings: undefined, errors: [`${name} is not valid JSON: ${(e as Error).message}`] }; }
}

// a value by its full name, "theme.primary"; undefined when its section is missing or not an object
function getter(settings: Obj): Get {
  return key => { const [section, k] = key.split("."); const s = settings[section]; return isObject(s) && has(s, k) ? s[k] : undefined; };
}

function unknownKeys(settings: Obj): string[] {
  const errors: string[] = [];
  for (const section of Object.keys(settings)) {
    if (!has(SETTINGS, section)) { errors.push(`${section} is not a setting (check the spelling)`); continue; }
    const values = settings[section];
    if (!isObject(values)) { errors.push(`${section} should be an object {...}`); continue; }
    const known: readonly string[] = SETTINGS[section as keyof typeof SETTINGS];
    for (const k of Object.keys(values)) if (!known.includes(k)) errors.push(`${section}.${k} is not a setting (check the spelling)`);
  }
  return errors;
}

function textErrors(get: Get): string[] {
  const errors: string[] = [];
  const text = (key: string) => { const v = get(key); return typeof v === "string" ? v.trim() : ""; };
  for (const key of ["brand.id", "brand.name", "brand.tagline", "brand.logo"]) {
    const v = get(key);
    if (v !== undefined && typeof v !== "string") errors.push(`${key} should be text in quotes`);
  }
  for (const [key, max] of Object.entries(LIMITS)) if (text(key).length > max) errors.push(`${key} is over ${max} characters`);
  for (const key of ["brand.name", "brand.tagline"]) if (PLACEHOLDER.test(text(key))) errors.push(`${key} still has a placeholder: ${text(key)}`);
  if (text("brand.id") && !/^[a-z0-9_-]+$/.test(text("brand.id"))) errors.push("brand.id should be lowercase letters, digits, - or _");
  return errors;
}

function colourErrors(get: Get): string[] {
  const errors: string[] = [];
  for (const key of COLOURS) {
    const v = get(key);
    if (v === undefined || v === "") continue;
    if (typeof v !== "string") errors.push(`${key} should be a hex colour in quotes: "#ff6600"`);
    else if (!/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v.trim())) errors.push(`${key} is not a hex colour: ${v}`);
  }
  return errors;
}

function gameplayErrors(get: Get): string[] {
  const errors: string[] = [];
  const service = get("gameplay.service"), cheats = get("gameplay.cheats");
  if (service !== undefined && (typeof service !== "string" || !["delivery", "passenger", "both"].includes(service.trim().toLowerCase()))) errors.push("gameplay.service should be delivery, passenger or both");
  if (cheats !== undefined && typeof cheats !== "boolean") errors.push("gameplay.cheats should be true or false, without quotes");
  for (const key of ["theme.houseShare", "billboards.density"]) {
    const v = get(key);
    if (v !== undefined && (typeof v !== "number" || !Number.isFinite(v) || v < 0 || v > 1)) errors.push(`${key} should be a number from 0 to 1, without quotes`);
  }
  return errors;
}

function creditErrors(credit: unknown): string[] {
  if (credit === undefined) return [];
  if (!isObject(credit)) return ['brand.credit should be {"name": ..., "url": ...}'];
  const errors: string[] = [];
  for (const k of Object.keys(credit)) if (k !== "name" && k !== "url") errors.push(`brand.credit.${k} is not a setting (check the spelling)`);
  for (const k of ["name", "url"]) if (credit[k] !== undefined && typeof credit[k] !== "string") errors.push(`brand.credit.${k} should be text in quotes`);
  const name = typeof credit.name === "string" ? credit.name.trim() : "", url = typeof credit.url === "string" ? credit.url.trim() : "";
  if (PLACEHOLDER.test(name)) errors.push(`brand.credit.name still has a placeholder: ${name}`);
  if (url && !/^https:\/\/\S+$/i.test(url)) errors.push(`brand.credit.url should start with https://: ${url}`);
  if (url && !name) errors.push("brand.credit.url needs brand.credit.name, or the link won't show");
  return errors;
}

function adErrors(list: unknown): string[] {
  if (list === undefined) return [];
  if (!Array.isArray(list)) return ["billboards.ads should be a list: [...]"];
  const errors: string[] = [];
  list.forEach((ad: unknown, i: number) => {
    const where = `billboards.ads item ${i + 1}`;
    if (!isObject(ad)) { errors.push(`${where} should be {"image": ...} or {"title": ..., "subtitle": ...}`); return; }
    for (const key of Object.keys(ad)) {
      const v = ad[key];
      if (!["image", "title", "subtitle"].includes(key)) errors.push(`${where}: "${key}" is not a setting`);
      else if (typeof v !== "string") errors.push(`${where}: "${key}" should be text in quotes`);
      else if (PLACEHOLDER.test(v)) errors.push(`${where}: replace the placeholder in "${key}": ${v}`);
    }
    if (typeof ad.title === "string" && ad.title.length > 48) errors.push(`${where}: the title is over 48 characters`);
    if (typeof ad.subtitle === "string" && ad.subtitle.length > 70) errors.push(`${where}: the subtitle is over 70 characters`);
    if (!ad.image && !ad.title && !ad.subtitle) errors.push(`${where} has no image, title or subtitle`);
  });
  return errors;
}

// the values in brand.json, once it has been read
export function validateBrand(settings: unknown): string[] {
  if (!isObject(settings)) return ["brand.json should be an object {...} with brand, gameplay, theme and billboards"];
  const get = getter(settings);
  return [...unknownKeys(settings), ...textErrors(get), ...colourErrors(get), ...gameplayErrors(get), ...creditErrors(get("brand.credit")), ...adErrors(get("billboards.ads"))];
}

// a build needs to know whose game it is; dev can run on the defaults
export function requiredErrors(settings: unknown): string[] {
  const get = getter(isObject(settings) ? settings : {});
  return ["brand.id", "brand.name"].filter(key => { const v = get(key); return typeof v !== "string" || !v.trim(); }).map(key => `${key} is blank in brand.json. Every build needs it`);
}

// exact case too: Windows forgives Logo.svg for logo.svg, but most hosts don't
function fileExists(dir: string, relative: string): boolean {
  let at = dir;
  for (const part of relative.split("/").filter(Boolean)) {
    if (part === "..") return false;
    if (!fs.existsSync(at) || !fs.statSync(at).isDirectory() || !fs.readdirSync(at).includes(part)) return false;
    at = path.join(at, part);
  }
  return fs.statSync(at).isFile();
}

function imageError(where: string, raw: string, dirs: string[]): string | null {
  if (/^https:\/\//i.test(raw) || /^data:image\//i.test(raw)) return null;
  if (/^[a-z][a-z0-9+.-]*:/i.test(raw)) return `${where} should be https:// or a file in public/: ${raw}`;
  const file = raw.split(/[?#]/)[0].replace(/^\.?\/+/, "");
  if (!/\.(?:png|jpe?g|webp|gif|svg|avif)$/i.test(file)) return `${where} is not an image file: ${raw}`;
  return dirs.some(dir => fileExists(dir, file)) ? null : `${where} is missing from public/ (check the capitals too): ${raw}`;
}

// the logo and ad images: the game can only drop a bad one, so a build catches it first
export function imageErrors(settings: unknown, dirs: string[]): string[] {
  if (!isObject(settings)) return [];
  const get = getter(settings), errors: string[] = [];
  const add = (e: string | null) => { if (e) errors.push(e); };
  const logo = get("brand.logo");
  if (typeof logo === "string" && logo.trim()) add(imageError("brand.logo", logo.trim(), dirs));
  const ads = get("billboards.ads");
  if (Array.isArray(ads)) ads.forEach((ad: unknown, i: number) => {
    if (isObject(ad) && typeof ad.image === "string" && ad.image.trim()) add(imageError(`billboards.ads item ${i + 1}`, ad.image.trim(), dirs));
  });
  return errors;
}

// the old VITE_* settings are no longer read: one left in a .env file or the terminal would look like it works, but change nothing
export function legacyEnvErrors(...sources: Record<string, unknown>[]): string[] {
  const names = new Set(sources.flatMap(s => Object.keys(s)).filter(n => LEGACY_ENV.test(n)));
  return [...names].map(n => `${n} is set in a .env file or your terminal, but settings now live in brand.json. Move the value there and remove ${n}`);
}

export const cheatsOn = (settings: unknown): boolean => isObject(settings) && isObject(settings.gameplay) && settings.gameplay.cheats === true;

// the code of `virtual:brand`. A file that can't be read gives the default brand and says why in the console, so dev keeps running
function brandModule({ settings, errors }: BrandFile): string {
  if (errors.length) return `console.warn(${JSON.stringify("[brand] " + errors[0] + ". Using the default brand")});\nexport default undefined;\n`;
  return `export default ${JSON.stringify(settings)};\n`;
}

export interface BrandConfigOptions { file?: string }

export function brandConfig(options: BrandConfigOptions = {}): Plugin {
  let file = "", outDir = "", dirs: string[] = [];
  const check = (isBuild: boolean, env: Record<string, unknown>): string[] => {
    const { settings, errors } = readBrandFile(file);
    if (!errors.length) errors.push(...validateBrand(settings), ...imageErrors(settings, dirs), ...(isBuild ? requiredErrors(settings) : []));
    return [...errors, ...legacyEnvErrors(env, process.env)];
  };
  const message = (errors: string[]) => "Fix these settings in brand.json:\n  - " + errors.join("\n  - ");
  return {
    name: "brand-config",
    configResolved(config) {
      file = path.resolve(config.root, options.file ?? BRAND_FILE);
      outDir = path.resolve(config.root, config.build.outDir);
      const extraArt = process.env.BRAND_TEST_ART;   // the tests keep their brands' art outside public/, so it never ships
      dirs = [config.publicDir, extraArt].filter((d): d is string => !!d);
      const isBuild = config.command === "build", errors = check(isBuild, config.env);
      if (!errors.length) return;
      if (isBuild) throw new Error(message(errors));
      config.logger.warn(message(errors));
    },
    resolveId(id) { if (id === VIRTUAL_BRAND) return RESOLVED_BRAND; },
    load(id) {
      if (id !== RESOLVED_BRAND) return;
      this.addWatchFile(file);
      return brandModule(readBrandFile(file));
    },
    // brand.json reaches the whole game (and decides whether the cheats part is in it), so a change reloads everything
    handleHotUpdate({ file: changed, server }) {
      if (path.resolve(changed) !== file) return;
      const errors = check(false, server.config.env);
      if (errors.length) server.config.logger.warn(message(errors));
      server.moduleGraph.invalidateAll();
      server.ws.send({ type: "full-reload" });
      return [];
    },
    // public/brand/.gitkeep only keeps the empty folder in git; players don't need it
    closeBundle() { if (outDir) fs.rmSync(path.join(outDir, "brand", ".gitkeep"), { force: true }); },
  };
}
