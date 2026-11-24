// The game is one closure split across ordered files in src/game/ (00-core.js, 01-…).
// They share every top-level binding, so instead of import/export they are joined back
// into a single IIFE at build time. Add a part by giving it a number in the right place:
// later parts can use anything declared earlier at load time, and anything at all inside functions.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";
import { BRAND_FILE, cheatsOn, readBrandFile } from "./brand-config.ts";

export const GAME_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../src/game");
export const VIRTUAL_ID = "virtual:game";
// a (non-existent) file next to the parts, so source maps keep their sources
const RESOLVED_ID = GAME_DIR.replace(/\\/g, "/") + "/__joined.js";
const HEAD = "(function(){\"use strict\";\n", TAIL = "})();\n";

export function listParts(dir = GAME_DIR): string[] {
  return fs.readdirSync(dir).filter(f => /^\d+-.*\.js$/.test(f)).sort().map(f => path.join(dir, f));
}

// --- line-level source map (each output line → same line of its part) ---
const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
function vlq(n: number): string {
  let v = n < 0 ? (-n << 1) | 1 : n << 1, s = "";
  do { let d = v & 31; v >>>= 5; if (v) d |= 32; s += B64[d]; } while (v);
  return s;
}

// src/game/44-cheats.js only joins the game when brand.json has "cheats": true, so a normal build doesn't contain the codes at all
export const CHEATS_PART = "44-cheats.js";

export function joinParts(dir = GAME_DIR, leaveOut: string[] = []) {
  const files = listParts(dir).filter(f => !leaveOut.includes(path.basename(f)));
  let code = HEAD, mappings = ";", prevSrc = 0, prevLine = 0;
  const sources: string[] = [], sourcesContent: string[] = [];
  files.forEach((file, si) => {
    let text = fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");
    if (!text.endsWith("\n")) text += "\n";
    code += text;
    sources.push(path.basename(file));
    sourcesContent.push(text);
    const n = text.split("\n").length - 1;
    for (let ln = 0; ln < n; ln++) {
      mappings += "A" + vlq(si - prevSrc) + vlq(ln - prevLine) + "A;";
      prevSrc = si; prevLine = ln;
    }
  });
  code += TAIL;
  return { code, files, map: { version: 3, sources, sourcesContent, names: [], mappings } };
}

export interface GamePartsOptions { brandFile?: string }

export function gameParts(options: GamePartsOptions = {}): Plugin {
  let brandFile = "";
  return {
    name: "game-parts",
    configResolved(config) { brandFile = path.resolve(config.root, options.brandFile ?? BRAND_FILE); },
    resolveId(id) { if (id === VIRTUAL_ID) return RESOLVED_ID; },
    load(id) {
      if (id !== RESOLVED_ID) return;
      const leaveOut = cheatsOn(readBrandFile(brandFile).settings) ? [] : [CHEATS_PART];   // read on every load, so editing brand.json in dev adds or removes them
      const { code, files, map } = joinParts(GAME_DIR, leaveOut);
      files.forEach(f => this.addWatchFile(f));
      return { code, map };
    },
    // the parts share one scope, so any edit means a full reload
    handleHotUpdate({ file, server }) {
      if (path.resolve(file).startsWith(GAME_DIR)) {
        const mod = server.moduleGraph.getModuleById(RESOLVED_ID);
        if (mod) server.moduleGraph.invalidateModule(mod);
        server.ws.send({ type: "full-reload" });
        return [];
      }
    },
  };
}
