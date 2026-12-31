# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Several small [web tiles](https://dasl.ing/tiles.html) ("minis") in one repository, published to
[apps.atmo.tools](https://apps.atmo.tools) as `ing.dasl.masl` records on an AT Protocol account.
README.md has the user-facing guide, including publishing by hand.

## Commands

npm, Node 24+. The scripts are TypeScript that Node runs directly, with no build step.

```sh
npm run dev [-- <mini>]            # gallery on :5600, each mini on its own port from :5601
npm run new -- <mini>              # scaffold; does not build until description, icon and cover exist
npm run cover -- <mini>            # screenshot the mini into public/cover.jpg (random content differs each time)
npm run build [-- <mini>]          # Vite build into dist/<mini>, then validate it as a tile
npm test                           # unit tests
node --test minis/meme-generator/src/meme.test.ts     # one test file
node --test --test-name-pattern="wrap" "minis/*/src/*.test.ts"
npm run test:smoke                 # Chromium run of dist/; needs a build and `npx playwright install chromium`
npm run check && npm run lint      # tsc, prettier (`npm run format` fixes)
npm run publish:minis -- --dry-run # list what CI would publish
```

`npm run publish:minis` without `--dry-run` writes public records to the live account.

## Adding a mini

The main job in this repository. A mini does one thing, works at once without setup or explanation,
and fits a phone-sized frame. `minis/meme-generator` is the reference.

1. `npm run new -- <mini>`, then build it in `src/`. Plain TypeScript, DOM and canvas unless the idea
   needs a library. Give it a look of its own rather than copying the last mini's.
2. Keep logic apart from DOM code, with a `src/*.test.ts` where there is logic worth testing. Add an
   `e2e.ts` that uses the main interaction once.
3. Fill in `manifest.json`: description (300 characters at most), colours, one `sizing` from the table
   below, and one category the store offers: games, entertainment, music, social, utilities,
   education or productivity. It has to work down to `minWidth` × `minHeight`, by touch and by keyboard.

   | Shape     | `width` × `height` | `minWidth` × `minHeight` |
   | --------- | ------------------ | ------------------------ |
   | Portrait  | 400 × 600          | 280 × 420                |
   | Square    | 480 × 480          | 280 × 280                |
   | Landscape | 800 × 500          | 320 × 200                |

4. Make `public/icon.png` (512×512): draw it as SVG or canvas and screenshot it with a throwaway
   Playwright script outside the repository. Then `npm run cover -- <mini>`. Look at both pictures, and
   take the cover again if random content came out badly.
5. Run `npm run format`, `check`, `test`, `build` and `test:smoke`. Add a row to the table in README.md.
6. Leave `autoPublish` alone unless the user asks to publish the mini.

Artwork and text have to be original or freely licensed: a published mini is public.

## Architecture

- `minis/<slug>/` is a Vite root of its own: `index.html`, `src/`, `public/`, plus `manifest.json`
  (store metadata, copied into `dist/<slug>` and published), `publish.json` (the record key, never
  published) and an optional `e2e.ts` whose default export gets the Playwright page in the smoke test.
  Minis share one root `package.json`.
- `scripts/lib/minis.ts` finds minis, loads `dist/<slug>` as a map of URL path to bytes (`index.html`
  is `/`) and validates it (`problemsOf`). Build, publish and smoke test all go through `loadBuilt`.
- `scripts/lib/tile-server.ts` holds `TILE_HEADERS`, the spec's CSP and sandbox. The dev server and
  smoke test both use it. The smoke test fails on any console error, which is how blocked requests
  show up. Dev leaves out `connection-allowlist` because of Vite's live-reload socket.
- `scripts/lib/atproto.ts` signs in and publishes. It writes under the fixed key in `publish.json`,
  keeps `createdAt`, reuses stored blobs, skips unchanged minis by manifest CID, and guards with
  `swapRecord`. This is why the official `atile` CLI is not used: it resets `createdAt` and needs a
  system keychain.

## Constraints

- Tiles have no network: no CDN fonts, remote images or API calls. Everything ships in the mini's
  folder. No popups; storage may be cleared on close.
- Icons and screenshots must be bitmaps; the store ignores SVG.
- The record key is the mini's address. Changing it creates a second store entry and orphans installs.
- No TypeScript syntax that needs compiling (enums, parameter properties), and relative imports carry
  the `.ts` extension, because Node strips types only.

## Publishing

CI (`.github/workflows/ci.yml`) checks every PR and push. On `main` it then publishes the minis listed
in `publish.config.json` (`autoPublish`), using the `dist` artifact the checks ran on. So pushing to
`main` with a mini on that list goes live. An empty list means none, although `findMinis([])` means
all: use `autoPublished()` for the list. Credentials are the repository secrets `ATPROTO_IDENTIFIER`
and `ATPROTO_APP_PASSWORD`.
