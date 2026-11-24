// The game parts, joined by tools/game-parts.ts
declare module "virtual:game" {}

// brand.json, read by tools/brand-config.ts. undefined when the file can't be read in dev (the game then uses the default brand)
declare module "virtual:brand" {
  const settings: unknown;
  export default settings;
}

// brands/<name>/brand.json, by name, read by the "skins" plugin in vite.config.ts. Empty in the tests' builds
declare module "virtual:skins" {
  const skins: Record<string, unknown>;
  export default skins;
}
