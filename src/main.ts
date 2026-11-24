// Entry point: the game parts in src/game/ are joined into one scope by tools/game-parts.ts.
// Three.js r128 is loaded before this as a classic script (public/vendor/three.min.js → window.THREE).
// The game reads its settings while it loads (src/game/00-brand.js), so they are set first.
// The settings are brand.json, or the demo skin that ?skin= names (src/skins.ts).
import { currentSkin, mountSkinSwitch, skinSettings } from "./skins.ts";

const skin = currentSkin();
window.__BRAND_CONFIG__ = skinSettings(skin);
import("virtual:game").then(() => mountSkinSwitch(skin)).catch(e => console.error(e));
