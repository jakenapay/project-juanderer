# Deploy guide (DevOps)

The game is a **static site**. You build it once, then upload the `dist/` folder. There's no server, database or API.

## Requirements
- Node.js **22.18 or newer**
- npm (comes with Node)

## Build
```bash
npm ci
npm run test:unit   # optional, ~1 min, no browser needed
npm run build
```
- Output: `dist/`. Upload **only** this folder.
- The build **fails** if `brand.json` or any `brands/*/brand.json` has a mistake. The error lists what to fix.
- `npm test` (full suite) needs Google Chrome and takes ~10 min. Run it locally before a release, not in CI.

## Settings
- **No environment variables, no `.env`, no secrets.** All settings come from `brand.json` and `brands/<name>/brand.json` in the repo.
- A build **fails** if it finds an old `VITE_BRAND_*`, `VITE_THEME_*`, `VITE_GAMEPLAY_*` or `VITE_BILLBOARDS_*` variable. Remove them from CI.
- Everything in the brand files is public in the built JavaScript.

## URLs
| URL | Shows |
|---|---|
| `/` | Default brand (`brand.json`) |
| `/?skin=jollibee` | Jollibee skin |
| `/?skin=<unknown>` | Default brand |

There's only one page, so no SPA rewrite rules are needed.

**Sub-folder hosting** (e.g. `example.com/game/`): set `base: "/game/"` in `vite.config.ts` before building.

## Caching
| Path | Cache |
|---|---|
| `/assets/*` | Long: `public, max-age=31536000, immutable` (file names have a content hash) |
| `/index.html` | None: `no-cache` |
| Everything else (`/vendor/`, `/brand/`, `/brands/`, `/favicon.svg`) | Short, e.g. `max-age=3600` (names don't change when content does) |

## External requests
The page loads web fonts from Google. If you set a Content-Security-Policy, allow:
- `style-src https://fonts.googleapis.com`
- `font-src https://fonts.gstatic.com`

Ad images on another domain need CORS (`Access-Control-Allow-Origin`). If they're blocked, the game shows a text ad instead.

## Bitbucket Pipelines example
```yaml
image: node:22

pipelines:
  branches:
    main:
      - step:
          name: Build
          caches: [node]
          script:
            - npm ci
            - npm run test:unit
            - npm run build
          artifacts:
            - dist/**
      # - step:
      #     name: Deploy
      #     script:
      #       - <upload dist/ to your host: S3, Netlify, Cloudflare Pages, server via rsync, ...>
```

## Check after deploy
1. Open `/`: the title and loading screen say **City Rider**.
2. Open `/?skin=jollibee`: the title says **Jollibee** and the logo shows.
3. The "Skin: …" button at the top right switches between them.
4. Browser console (F12): no red errors, no `[brand]` warnings.

## Don't upload
- `*.map` files (only made by `npm run build -- --sourcemap`; they expose the source)
- `node_modules/`, `.claude/`, the repo itself
