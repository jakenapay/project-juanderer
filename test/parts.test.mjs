// Static checks on the split game source (fast, no browser).
import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import vm from "node:vm";
import { listParts, joinParts } from "../tools/game-parts.ts";

// import.meta only parses in a module, and Vite replaces it long before the browser sees it
const asScript = code => code.replace(/import\.meta\.env/g, "({})");

test("parts have ordered number prefixes, and only the known groups share a number", () => {
  const names = listParts().map(f => path.basename(f));
  assert.ok(names.length > 1, "no parts found in src/game");
  const byNum = {};
  for (const n of names) (byNum[parseInt(n, 10)] ||= []).push(n);
  const shared = Object.fromEntries(Object.entries(byNum).filter(([, v]) => v.length > 1).map(([k, v]) => [k, v.length]));
  // order within a group is alphabetical: brand before core (it needs nothing, core needs the save key), billboards before furniture,
  // bake before generate (generate calls it, but only inside functions), and the 34s are independent
  assert.deepEqual(shared, { 0: 2, 6: 2, 7: 2, 34: 3 }, "a new part shares a number with another");
  assert.equal(names[0], "00-brand.js", "the brand comes first: everything else may read it");
});

test("joined game compiles as one script (catches syntax errors and duplicate top-level names)", () => {
  const { code } = joinParts();
  assert.doesNotThrow(() => new vm.Script(asScript(code), { filename: "joined-game.js" }));
});

test("the whole game runs in strict mode, whichever part sorts first", () => {
  assert.ok(joinParts().code.startsWith('(function(){"use strict";'));
});

test("source map has one entry per generated line", () => {
  const { code, map } = joinParts();
  assert.equal(map.mappings.split(";").length, code.split("\n").length - 1);
  assert.equal(map.sources.length, listParts().length);
});

test("nothing but the brand part reads import.meta.env", () => {
  const { map } = joinParts();
  const readers = map.sources.filter((s, i) => /import\.meta\.env/.test(map.sourcesContent[i]));
  assert.deepEqual(readers, ["00-brand.js"]);
});
