// Demo skins: brand.json is "default"; brands/<name>/brand.json adds a skin that ?skin=<name> switches to (see the README).
// `virtual:brand` and `virtual:skins` are built in by tools/brand-config.ts and the "skins" plugin in vite.config.ts.
import brand from "virtual:brand";
import extra from "virtual:skins";

export const DEFAULT_SKIN = "default";
export const SKINS: Record<string, unknown> = { [DEFAULT_SKIN]: brand, ...extra };

// ?skin=<name>, trimmed and lowercased. An unknown name gives the default
export function currentSkin(search: string = location.search): string {
  const name = (new URLSearchParams(search).get("skin") ?? "").trim().toLowerCase();
  return Object.prototype.hasOwnProperty.call(SKINS, name) ? name : DEFAULT_SKIN;
}

export const skinSettings = (name: string): unknown => SKINS[name];

function label(name: string): string {
  if (name === DEFAULT_SKIN) return "Default";
  const s = SKINS[name] as { brand?: { name?: unknown } } | undefined;
  const brandName = s?.brand?.name;
  return typeof brandName === "string" && brandName.trim() ? brandName.trim() : name.charAt(0).toUpperCase() + name.slice(1);
}

// a pill at the top right, under #hint: "Skin: Default → Jollibee". A click reloads on the next skin
export function mountSkinSwitch(active: string): void {
  const names = Object.keys(SKINS);
  if (names.length < 2) return;
  const next = names[(names.indexOf(active) + 1) % names.length];
  const button = document.createElement("button");
  button.type = "button";
  button.id = "skinSwitch";
  button.className = "panel";
  button.textContent = `Skin: ${label(active)} → ${label(next)}`;
  button.title = "Switch the demo skin (reloads the page)";
  Object.assign(button.style, {
    position: "fixed", top: "calc(env(safe-area-inset-top, 0px) + 56px)", right: "16px", zIndex: "11",
    padding: "7px 13px", borderRadius: "999px", font: "inherit", fontSize: "12px", fontWeight: "700",
    color: "var(--ink)", cursor: "pointer",
  });
  button.addEventListener("click", () => {
    const url = new URL(location.href);
    if (next === DEFAULT_SKIN) url.searchParams.delete("skin");
    else url.searchParams.set("skin", next);
    location.assign(url.toString());
  });
  document.body.appendChild(button);
}
