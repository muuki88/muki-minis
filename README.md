# muki minis

Small [web tiles](https://dasl.ing/tiles.html), published to [apps.atmo.tools](https://apps.atmo.tools).

| Mini                                    | What it does                           |
| --------------------------------------- | -------------------------------------- |
| [meme-generator](minis/meme-generator/) | A random meme at the press of a button |

## Develop

Needs Node 24 or later.

```sh
npm install
npm run dev
```

The gallery at http://127.0.0.1:5600 shows every mini at the size its manifest asks for. Each mini
runs on a port of its own (5601 and up) with live reload and the security headers a tile host sends.
`npm run dev -- meme-generator` starts only that one.

| Command                              | What it does                                                    |
| ------------------------------------ | --------------------------------------------------------------- |
| `npm run new -- my-mini`             | Makes `minis/my-mini` with a fixed record key                   |
| `npm run cover -- my-mini`           | Takes the store cover (`public/cover.jpg`) from the mini        |
| `npm run build`                      | Builds and checks every mini into `dist/`                       |
| `npm test`                           | Unit tests: `test/unit` and `minis/*/src/*.test.ts`             |
| `npx playwright install chromium`    | Once, before `cover` and `test:smoke`                           |
| `npm run test:smoke`                 | Runs each built mini in Chromium under the tile security policy |
| `npm run check`, `lint`, `format`    | Types and formatting                                            |
| `npm run publish:minis -- --dry-run` | Lists what would be published                                   |

## A mini

```
minis/my-mini/
  index.html       start page
  manifest.json    name, description, pictures and size, as the store shows them
  publish.json     record key; keep it, it is the mini's address
  public/          icon.png, cover.jpg, anything served as it is
  src/             TypeScript, CSS
  e2e.ts           optional: export default async (page) => { … }, run by the smoke test
```

A tile has no network: everything it uses has to be in its folder. It cannot open windows, and its
storage may be cleared when it closes. Inline scripts, downloads and dialogs work. Limits: 10 MiB a
file, 25 MiB and 256 files in all. Everything in a published mini is public.

## Publish

A push to `main` runs the checks and then publishes the minis that changed. Publishing is off until
the GitHub repository has both of these (Settings > Secrets and variables > Actions):

- Variable `ATPROTO_IDENTIFIER`: handle or DID of the account
- Secret `ATPROTO_APP_PASSWORD`: an app password, not the main one

An update keeps the mini's address and creation date, so installs keep working. Removing a folder
here does not delete a published mini; do that on its page at apps.atmo.tools.

To publish from your machine, copy `.env.example` to `.env`, fill it in, then run
`npm run build && npm run publish:minis`. Or drop `dist/my-mini` on
[apps.atmo.tools/new](https://apps.atmo.tools/new), which makes a separate entry with a new address.
