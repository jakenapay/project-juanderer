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

// a "Skin" row in Settings: "Default → Jollibee". A click reloads on the next skin.
// The game rebuilds Settings each time it opens and fires "settings-render" with the panel (40-settings-save.js)
export function mountSkinSwitch(active: string): void {
  const names = Object.keys(SKINS);
  if (names.length < 2) return;
  const next = names[(names.indexOf(active) + 1) % names.length];
  addEventListener("settings-render", (e: Event) => {
    const box = (e as CustomEvent<HTMLElement>).detail;
    const head = document.createElement("div");
    head.className = "set-head";
    head.textContent = "Skin";
    const row = document.createElement("div");
    row.className = "set-row";
    const button = document.createElement("button");
    button.type = "button";
    button.id = "skinSwitch";
    button.className = "set-reload";
    button.textContent = `${label(active)} → ${label(next)}`;
    button.title = "Switch the demo skin (reloads the page)";
    button.addEventListener("click", () => {
      const url = new URL(location.href);
      if (next === DEFAULT_SKIN) url.searchParams.delete("skin");
      else url.searchParams.set("skin", next);
      location.assign(url.toString());
    });
    row.appendChild(button);
    box.append(head, row);
  });
}
