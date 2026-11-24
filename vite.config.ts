import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin, type UserConfig } from "vite";
import { gameParts } from "./tools/game-parts.ts";
import { brandConfig, BRAND_FILE, cheatsOn, imageErrors, readBrandFile, requiredErrors, validateBrand } from "./tools/brand-config.ts";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const SKINS_DIR = path.join(ROOT, "brands");
const SKIN_NAME = /^[a-z0-9-]+$/;
const VIRTUAL_SKINS = "virtual:skins", RESOLVED_SKINS = "\0" + VIRTUAL_SKINS;

// brands/<name>/brand.json: the demo skins that ?skin=<name> switches to. brand.json stays the default
function skinFiles(dir: string | null): Record<string, string> {
  if (!dir || !fs.existsSync(dir)) return {};
  const files: Record<string, string> = {};
  for (const name of fs.readdirSync(dir).sort()) {
    const file = path.join(dir, name, "brand.json");
    if (SKIN_NAME.test(name) && fs.existsSync(file)) files[name] = file;
  }
  return files;
}

// the first skin with cheats on, so its codes are joined into the game. Each skin's own BRAND.cheats still decides at runtime
function cheatsFile(dir: string | null): string | undefined {
  return Object.values(skinFiles(dir)).find(file => cheatsOn(readBrandFile(file).settings));
}

// `virtual:skins` = { [name]: settings } for each skin. Checked like brand.json: a build stops on a mistake, dev only warns
function skins(dir: string | null): Plugin {
  let publicDir = "";
  const check = (isBuild: boolean): string[] => Object.entries(skinFiles(dir)).flatMap(([name, file]) => {
    const { settings, errors } = readBrandFile(file);
    if (!errors.length) errors.push(...validateBrand(settings), ...imageErrors(settings, [publicDir]), ...(isBuild ? requiredErrors(settings) : []));
    return errors.map(e => `brands/${name}/brand.json: ${e}`);
  });
  const message = (errors: string[]) => "Fix these skin settings:\n  - " + errors.join("\n  - ");
  return {
    name: "skins",
    configResolved(config) {
      publicDir = config.publicDir;
      const isBuild = config.command === "build", errors = check(isBuild);
      if (!errors.length) return;
      if (isBuild) throw new Error(message(errors));
      config.logger.warn(message(errors));
    },
    resolveId(id) { if (id === VIRTUAL_SKINS) return RESOLVED_SKINS; },
    load(id) {
      if (id !== RESOLVED_SKINS) return;
      const all: Record<string, unknown> = {};
      for (const [name, file] of Object.entries(skinFiles(dir))) {
        this.addWatchFile(file);
        const { settings, errors } = readBrandFile(file);
        if (!errors.length) all[name] = settings;
      }
      return `export default ${JSON.stringify(all)};\n`;
    },
    handleHotUpdate({ file, server }) {
      if (!dir || !path.resolve(file).startsWith(dir + path.sep)) return;
      const errors = check(false);
      if (errors.length) server.config.logger.warn(message(errors));
      server.moduleGraph.invalidateAll();
      server.ws.send({ type: "full-reload" });
      return [];
    },
  };
}

// brandFile is this repo's brand.json. Only the tests pass another one, to try their own made-up brands.
// AI-CONTEXT(skins): the tests' builds leave the demo skins out, so their checks see only the test brand
export function createConfig(brandFile: string = BRAND_FILE): UserConfig {
  const skinsDir = brandFile === BRAND_FILE ? SKINS_DIR : null;
  return {
    root: ROOT,
    base: "/",                                                     // where the game is hosted. For example.com/game/, change it to "/game/"
    plugins: [
      gameParts({ brandFile: cheatsFile(skinsDir) ?? brandFile }), // gameParts joins src/game/NN-*.js into one closure (with the cheats part if a skin turns them on)
      brandConfig({ file: brandFile }),                            // brandConfig checks brand.json and builds it in (see each file)
      skins(skinsDir),                                             // skins checks brands/*/brand.json and builds them in, for ?skin=
    ],
    optimizeDeps: { noDiscovery: true },                           // no npm packages in the browser code (Three.js is a plain script) → skip the dependency scan
    server: { open: true },                                        // opens the game in your browser on `npm run dev`
    build: { outDir: "dist", chunkSizeWarningLimit: 2000 },        // no source maps: dist/ goes to the host as it is, and maps would publish the source. To debug a build: npm run build -- --sourcemap
  };
}

export default defineConfig(createConfig());
