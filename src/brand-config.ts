// The shape of brand.json, the one file that brands this repo. tools/brand-config.ts checks it at build time;
// src/game/00-brand.js reads it in the browser. The values are built into the game and are public: nothing secret belongs in brand.json.

// every setting, by section, in the order brand.json lists them
export const SETTINGS = {
  brand: ["id", "name", "tagline", "logo", "credit"],
  gameplay: ["service"],
  theme: ["primary", "secondary", "accent", "shirt", "helmet", "bike", "box", "houseWall", "houseRoof", "houseShare", "rider"],
  billboards: ["density", "ads"],
} as const;

export type Section = keyof typeof SETTINGS;

export interface BrandAd { image?: string; title?: string; subtitle?: string }

export interface BrandSettings {
  brand: { id: string; name: string; tagline?: string; logo?: string; credit?: { name?: string; url?: string } };
  gameplay?: { service?: "delivery" | "passenger" | "both" };
  theme?: {
    primary?: string; secondary?: string; accent?: string; shirt?: string; helmet?: string; bike?: string; box?: string;
    houseWall?: string; houseRoof?: string; houseShare?: number; rider?: "person" | "bee";
  };
  billboards?: { density?: number; ads?: BrandAd[] };
}
