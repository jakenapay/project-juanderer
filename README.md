# White-label motorcycle rider game

## Overview
A 3D game in an endless procedural city, built with TypeScript, Vite and Three.js r128. The player is a motorcycle rider: a delivery starts on its own, you pick it up at the store (a beam of light marks it, and an arrow by your bike points the way), deliver it to the house, and score points: 100 per delivery plus a speed bonus by how much of the drop-off timer is left (half or more +100, a quarter or more +50, late scores 50 in total). Each round lasts 5 minutes (a small clock by the speedometer); then a results card shows the round's deliveries, points and best score. On the first visit there is no tutorial card: the first delivery is a guided one, with a banner saying what to do ("Go to {brand name} and pick up the food.", then "Now deliver it to the customer."), the clock paused and the bike kept within about 60 m of the way there. A banner button skips it; after the delivery a short note on scoring and a Start! button begin the real round. No fuel, hunger, damage, shops or police.

Everything a client would rebrand comes from one file, `brand.json`: name, logo, colours of the rider, bike, delivery box, houses and UI, billboards with the client's ads, and which of the two services the game offers. The client's images sit next to it in `public/brand/`.

**One client, one product, one repo.** Each repo holds exactly one brand: one `brand.json` and one `public/brand/` folder. This repo is the template, and its brand is the neutral "City Rider". To start a client's game, you duplicate it into a new repo and put the client's brand and any custom features there. Never add a second brand to a repo, apart from demo skins (below).

**Exception: demo skins.** To show prospects several looks from one deployment, extra brands can sit in `brands/<name>/brand.json` and be switched at runtime with `?skin=<name>`. `brand.json` stays the default. See [Demo skins](#demo-skins).

| Repo | Holds | Example name |
|---|---|---|
| The template | The neutral game, with no client's name, art or custom features | `white-label-rider` |
| A client repo | A full copy of the game, that client's `brand.json` and images, and their add-ons | `<client-name>-delivery` |

Client repos don't affect each other, so a feature for one client never reaches another.

This structure is called a **template repository with single-tenant repos**, also known as repo-per-client. Settings are **build-time configuration**: they're built into the game, so each client gets a separate build.

### How the brand gets into the game
```
brand.json ──► tools/brand-config.ts ──► virtual:brand ──► src/main.ts ──► src/game/00-brand.js ──► BRAND
 (you edit)     reads + checks it         (the JSON,        puts it in      checks each value,         frozen object every
                build: stops on a         built into        window.         falls back to a default    other game part reads
                mistake; dev: warns       the bundle)       __BRAND_CONFIG__ with a [brand] warning
```
1. You edit `brand.json` and put images in `public/brand/`.
2. When `npm run dev` or `npm run build` starts, `tools/brand-config.ts` reads `brand.json` and checks every value and image. A build stops on any mistake; dev only warns in the terminal, so you can keep editing.
3. It hands the JSON to the game as the module `virtual:brand`, so the values are built into the JavaScript. No `brand.json` is uploaded with the game.
4. `src/main.ts` puts the settings in `window.__BRAND_CONFIG__`, then starts the game.
5. `src/game/00-brand.js` turns them into the frozen `BRAND` object: it fills in defaults, works out the derived colours, and sets the page title, favicon, loading screen and CSS colours. Every other part of the game reads `BRAND`.

In dev, saving `brand.json` reloads the page.

## Setup
### Quick start
```bash
npm install
npm run dev
```
You need Node.js 22.18 or newer, because the tests and build tools run TypeScript directly.

### Commands
Every repo, template or client, uses the same commands.

| Command | When to use it | What it does |
|---|---|---|
| `npm run dev` | While you edit the brand or the code | Opens the game and reloads it when you save code or `brand.json`. After changing an image, refresh the page yourself |
| `npm run dev:jollibee` | To try the Jollibee demo skin | Same as `npm run dev`, opened at `/?skin=jollibee` |
| `npm run build` | When it's ready to host | Checks `brand.json`, then creates the files to upload, in `dist/` |
| `npm run preview` | After building, before uploading | Opens the finished build so you can try it |
| `npm test` | Before you release a change | Plays the game in Chrome and checks it. Takes several minutes |
| `npm run test:unit` | While you work on the code | The fast checks only |
| `npm run typecheck` | After you change a `.ts` file | Checks the TypeScript code. It should report no errors |
| `npm run typecheck:game` | When you want to look for problems in the game | Checks the JavaScript game parts. It lists known issues, so it isn't expected to be clean yet |

### Start a new client repo
In the commands below, replace everything in `<` and `>`, including the brackets. Use lowercase letters, digits and `-` in repo names.

#### What to get from the client
- Their **name** and a short **tagline**
- Their **logo**, ideally a square-ish SVG or PNG with a transparent background
- Their **colours** as hex codes (`#ff6600`)
- Which **service** the game should offer: delivery, passenger, or both
- Any **billboard ads**: images at 1024 × 512 px, or short text
- **Written permission** to use their name, logo and ads in the game

#### Step 1: Duplicate the template
Create an empty repo on Bitbucket, named `<client-name>-delivery` for example. Then run:
```bash
git clone <template-repo-url> <client-repo-name>
cd <client-repo-name>
git remote rename origin template
git remote set-url --push template no-push
git remote add origin <client-repo-url>
git push -u origin main
npm install
```
`origin` is now the client's repo. The `template` remote stays connected so you can [get fixes from the template](#get-fixes-from-the-template) later, and `no-push` stops anyone pushing client work to it by accident.

Then change `name` in `package.json` to the repo's name.

#### Step 2: Add the client's images
Put the logo and ad images in `public/brand/`. In `brand.json`, a path starting with `/brand/` points into that folder:

```
<client-repo>/
├── brand.json              the client's settings
└── public/
    └── brand/              the client's images, and nothing else
        ├── logo.svg
        ├── ad-1.png
        └── ad-2.png
```

#### Step 3: Fill in `brand.json`
```json
{
  "brand": {
    "id": "<client-name>",
    "name": "<Client Name>",
    "tagline": "Fast across town",
    "logo": "/brand/logo.svg",
    "credit": { "name": "", "url": "" }
  },
  "gameplay": { "service": "delivery" },
  "theme": {
    "primary": "#ff6600",
    "secondary": "#12355b"
  },
  "billboards": {
    "density": 0.35,
    "ads": [
      { "image": "/brand/ad-1.png" },
      { "title": "Fresh noodles", "subtitle": "Delivered in 20 minutes" }
    ]
  }
}
```
This is an example, so replace `<client-name>`, `<Client Name>` and the other sample values with the client's own. A build stops if `brand.id` or `brand.name` is blank, or if a name still has a `<placeholder>`. A blank tagline shows the default text.

A colour left out, or set to `""`, is worked out from the primary and secondary colours, so two colours are enough to start with. The template's `brand.json` lists every setting, so you can fill in the ones you need and leave the rest as they are.

**Rules for writing values (JSON with comments):**
- **Text and colours go in double quotes:** `"#ff6600"`.
- **Numbers go without quotes:** `"density": 0.35`. A build stops on `"0.35"`.
- **No comma after the last item** in a list or object. That's the most common JSON mistake.
- **Comments are allowed:** `// to the end of the line` or `/* across lines */`. They're for people only; the build removes them. A `//` inside quotes, as in `"https://..."`, is part of the text, not a comment.
- `#`, `$` and `&` need no escaping. A `"` inside text is written `\"`.

The template's `brand.json` has a comment with examples above every setting, so you can fill it in without this README. `.vscode/settings.json` tells VS Code that `brand.json` has comments, so it doesn't mark them as errors. In other editors, choose "JSON with Comments" (JSONC) as the file's language if they complain.

A build stops if it finds one of these mistakes, a misspelled setting, or a logo or ad image that isn't in `public/`. Check the exact capitals in file names, because most hosts treat `Logo.svg` and `logo.svg` as different files. [Settings](#settings) explains every value.

#### Step 4: Preview it
```bash
npm run dev
```
The page reloads when you save `brand.json`. Check the terminal for `Fix these settings in brand.json`, and the browser console (F12) for messages starting with `[brand]`. Then check this list:

- [ ] The loading screen shows the logo clearly. Its background is `theme.primary`, so a logo in the same colour disappears; pick another primary if it does.
- [ ] The rider, bike and delivery box are in the client's colours.
- [ ] The menu button and gauges look right, and the logo is readable in the menu, where it's small (34 × 34 px).
- [ ] Billboards show the client's ads. Ride around to find them, or temporarily set `billboards.density` to `1`.
- [ ] The delivery chip at the top shows only the right kind of jobs.

#### Step 5: Build it and commit
```bash
npm test
npm run build
npm run preview
git add .
git commit -m "Add <Client Name> brand"
git push
```
Then upload `dist/` to the host. See [Build](#build).

### Get fixes from the template
Client repos don't update on their own. Make a fix that every client needs in the template first, then bring it into each client's repo:
```bash
git fetch template
git merge template/main
npm test
git push
```
Then build and upload that client's game again.

If `brand.json` or a file in `public/brand/` conflicts, keep the client's version with `git checkout --ours <file>`, then `git add <file>`. If the template added a new setting, add it to the client's `brand.json` by hand.

### Add a feature for one client
Make the change in that client's repo. Their code is theirs to change, so an add-on can touch anything in `src/` and doesn't need a setting in `brand.json`.

Keep in mind that the more a client's repo differs from the template, the harder template fixes are to merge. Where you can, put an add-on in a new file in `src/game/` rather than editing existing ones. [How the game parts work](#how-the-game-parts-work) explains how to add one.

## App settings
### Settings
`brand.json` is committed to the repo, so each client's settings stay with their code. It is the only place settings come from: there are no `.env` files, local overrides or per-environment variants. A build stops if it finds an old `VITE_BRAND_*`, `VITE_THEME_*`, `VITE_GAMEPLAY_*` or `VITE_BILLBOARDS_*` variable in a `.env` file or the terminal, because it would look like it works but change nothing.

**Values in `brand.json` are built into the public files of the game, so anyone can read them. Never put a secret in it.**

`brand.id` and `brand.name` are required for a build. Every other setting is optional: leave it out, or use `""` for text and colours, to get its default.

| Setting | Default | What it does |
|---|---|---|
| `brand.id` | `"rider"` | Keeps this brand's saves and settings separate in the browser (`wl_<id>_save_v1`). Lowercase letters, digits, `-`, `_`. Up to 40 characters. **Changing it starts players on a fresh save.** |
| `brand.name` | `"City Rider"` | Page title, loading screen, tutorial banner, menu, box label, text billboards. Up to 40 characters. |
| `brand.tagline` | `"Keep the city moving"` | Loading screen, menu, brand-name billboard. Up to 70 characters. |
| `brand.logo` | none | Image path under `public/` or an `https://` URL. Loading screen (up to 220 px wide), menu (34 × 34 px) and browser tab icon. Without one, the tab icon is a letter badge in the primary colour. |
| `brand.credit.name` | none | "Made by" row in the menu. No name means no row. |
| `brand.credit.url` | none | Optional `https://` link for that row. It needs a credit name. |
| `gameplay.service` | `"both"` | `"delivery"`, `"passenger"` or `"both"`. Which jobs are offered. |
| `theme.primary` | `"#f6c900"` (NuWorks yellow) | Loading screen background, text billboards, tab icon, source of the derived colours. |
| `theme.secondary` | `"#0a0a0a"` (NuWorks black) | Billboard frames and bands, box trim, source of the derived colours. |
| `theme.accent` | primary | HUD and menus. Text on it picks white or near-black for itself; as text on the light panels it is darkened until readable, and gauges use that darker shade if the accent is very pale. |
| `theme.shirt` | primary | The rider's shirt. |
| `theme.helmet` | secondary | The rider's helmet, and the passenger's spare one. |
| `theme.bike` | primary | Tank, covers and fenders. |
| `theme.box` | secondary | The delivery box on the rear rack. |
| `theme.houseWall` | pale tint of primary | Walls of the themed houses. |
| `theme.houseRoof` | secondary tinted with primary | Roofs of the themed houses and of the garage of a home for sale. |
| `theme.rider` | `"person"` | Who rides the bike: `"person"`, or `"bee"` for an original cartoon bee courier in the brand's helmet and a vest in the shirt colour. |
| `theme.houseShare` | `0.5` | Share of the houses that are themed, `0` to `1`. The rest keep assorted colours; `1` paints them all. |
| `billboards.ads` | a brand-name ad and "Your ad here" | The ads, see below. An empty list `[]` means the brand-name ad alone. |
| `billboards.density` | `0.35` | Share of city blocks that try to place a billboard, `0` to `1`. `0` = none at all. |

Colours are `"#rgb"` or `"#rrggbb"`, in quotes.

### Billboard ads
`billboards.ads` is a list, rotated across the billboards. Use as many ads as you like. Each ad is either:

- **An image:** `{ "image": "/brand/ad-1.png" }`, a path under `public/` or a full URL. Recommended **1024 × 512 px** (2:1) PNG, JPG, WebP or SVG. Other shapes are scaled to fill and cropped. An SVG needs its own `width` and `height`.
- **Text:** `{ "title": "Fresh noodles", "subtitle": "Delivered in 20 minutes" }`, drawn in the brand's colours with the brand's name on a band. The title can be up to 48 characters and the optional subtitle up to 70.

Images from another site need CORS headers (`Access-Control-Allow-Origin`). An image that is missing, broken or blocked shows the brand-name text ad instead: one `console.warn`, plus the browser's own one-line network error, and the game carries on.

### Change a client's brand later
Edit `brand.json` in that client's repo, then repeat steps 4 and 5. Settings are built into the game, so even a colour change needs a new build and upload.

**Don't change `brand.id` on a live game.** Saves are stored per ID, so every player would start over. Each client also needs its own ID, so that two brands on one domain keep separate saves.

### Demo skins
One `npm run dev` (or one build) can serve several brands, switched at runtime:

| URL | Skin |
|---|---|
| `/` | `brand.json` (the default) |
| `/?skin=jollibee` | `brands/jollibee/brand.json` |

An unknown name shows the default. A "Skin: Default → Jollibee" button at the top right reloads the page on the next skin; it's hidden when there's only the default.

**Add a skin:**
1. Create `brands/<name>/brand.json`. The name is lowercase letters, digits and `-`. It takes the same settings as `brand.json`.
2. Put its images in `public/brands/<name>/` and point to them as `/brands/<name>/logo.svg`.
3. Give it its own `brand.id`, so its saves stay separate (`wl_<id>_save_v1`).

Skins are checked like `brand.json`: a build stops on a mistake, `npm run dev` warns. Saving a file under `brands/` reloads the page.

Every skin is built into the same JavaScript, so anyone can read all of them.

### What `brand.json` can't change
These are in the game's code, so changing them is an add-on in that client's repo:
- Gameplay rules (auto deliveries, points)
- Menu and tutorial wording, apart from the brand's name and tagline
- The Metro Manila jeepney signs and Filipino passenger names
- Points and km/h

The loading screen always shows `brand.name` under the logo, so a logo that includes the name shows it twice.

## Build
```bash
npm run build
npm run preview
```
`npm run build` checks `brand.json`, then creates the files to upload, in `dist/`. `npm run preview` opens the finished build so you can try it.

`dist/` is a plain static site with no server to run, so it works on any static host.

A normal build has no source maps, so `dist/` is safe to upload as it is. To debug a build locally, run `npm run build -- --sourcemap`, and don't upload the `*.map` files it creates, because they hold the game's readable source code.

To host the game in a sub-folder, like `example.com/game/`, change `base` in `vite.config.ts` to `"/game/"` before you build.

## Troubleshooting
| What you see | Cause and fix |
|---|---|
| `Fix these settings in brand.json` | The message lists each mistake and its setting. A build stops until they're fixed. `npm run dev` only warns. |
| `brand.json is not valid JSON` | A typing mistake, usually a comma after the last item or a missing quote. The message gives the position. `a /* comment is never closed` means a `/*` without its `*/`. |
| `... is not a setting` | A misspelled name. Compare it with the template's `brand.json`; names are case-sensitive (`houseWall`, not `housewall`). |
| `... without quotes` | A number or `true`/`false` written in quotes. Remove the quotes. |
| `... settings now live in brand.json` | An old `VITE_*` setting in a `.env` file or the terminal. Move its value into `brand.json` and remove the variable. |
| `brand.json can't be read` | Save the file as UTF-8. Some Windows tools default to UTF-16. |
| `... is missing from public/` | The image isn't there, or its capitals don't match. `/brand/logo.svg` means `public/brand/logo.svg`. |
| The game shows "City Rider" | `brand.json` still has the template's values. In dev, it can also mean `brand.json` can't be read: check the terminal. |
| `[brand] ...` in the console | A value the game couldn't use, so it's using the default instead. |
| The logo doesn't show | Check `brand.logo`: `/brand/logo.svg` means the file is at `public/brand/logo.svg`. |
| A billboard shows the brand's name instead of its image | The image is missing or broken. Images on another site also need CORS headers (`Access-Control-Allow-Origin`). |
| Players lost their saves | `brand.id` changed. Change it back to bring the saves back. |
| A change to `brand.json` doesn't appear on the live site | Settings are built in, so build and upload again. |

## Project layout
- `brand.json`: this repo's one brand. In the template, the neutral brand with every setting and a comment with examples above each one
- `.vscode/settings.json`: tells VS Code that `brand.json` may have comments
- `public/brand/`: this repo's logo and ads. Empty in the template
- `brands/<name>/brand.json`, `public/brands/<name>/`: demo skins and their images, switched with `?skin=<name>`
- `index.html`: the page markup (HUD, menus, panels)
- `src/style.css`: all styles. `--accent`, `--on-accent`, `--accent-ink`, `--primary`, `--secondary` are set from the brand at boot
- `src/main.ts`: entry point. Passes the settings to the game, then starts it
- `src/skins.ts`: picks the skin from `?skin=` and adds the skin switch button
- `vite.config.ts` also has the `skins` plugin, which checks `brands/*/brand.json` and builds them in as `virtual:skins`
- `src/brand-config.ts`: the list of settings and their types, shared by the checks and the tests
- `src/game/NN-*.js`: the game, split by topic. `00-brand.js` is the only part that reads the settings; everything else reads the frozen `BRAND` object
- `tools/brand-config.ts`: Vite plugin that reads and checks `brand.json` and builds it in as `virtual:brand`
- `tools/game-parts.ts`: Vite plugin that joins `src/game/` back together
- `public/vendor/three.min.js`: Three.js r128, bundled so the game doesn't depend on a CDN
- `vite.config.ts`: build settings, including `base` for hosting in a sub-folder
- `tsconfig.json`, `tsconfig.game.json`: type-checking settings for the TypeScript code and the game parts
- `test/`: unit and browser tests. `test/fixtures/brands/`: the tests' own made-up brands, and `test/fixtures/brand/` their art

### How the game parts work
The game is one big closure: every part can use every function and variable of the others.
So the parts in `src/game/` are not ES modules with imports/exports; the plugin joins them
in order of file name into a single function at build time (`npm run dev` and `--sourcemap` builds
point errors to the real file and line). Code that runs while the game loads can only use things from parts
that sort earlier; code inside functions can use anything. Give a new part its own number.
