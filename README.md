# muki minis

Small [web tiles](https://dasl.ing/tiles.html), published to [apps.atmo.tools](https://apps.atmo.tools).

| Mini                                    | What it does                                               |
| --------------------------------------- | ---------------------------------------------------------- |
| [meme-generator](minis/meme-generator/) | A random meme at the press of a button                     |
| [sky-bricks](minis/sky-bricks/)         | A brick breaker that climbs the atmosphere in eight levels |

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
  publish.json     record key, the mini's address when CI publishes it
  public/          icon.png, cover.jpg, anything served as it is
  src/             TypeScript, CSS
  e2e.ts           optional: export default async (page) => { … }, run by the smoke test
```

A tile has no network: everything it uses has to be in its folder. It cannot open windows, and its
storage may be cleared when it closes. Inline scripts, downloads and dialogs work. Limits: 10 MiB a
file, 25 MiB and 256 files in all. Everything in a published mini is public.

## Publish by hand

Works with any account server, such as eurosky.social: you sign in on the server's own page and need
no app password.

First time:

1. Run `npm install` (once), then `npm run build`. The mini is now in `dist/my-mini`.
2. Open [apps.atmo.tools/new](https://apps.atmo.tools/new) and sign in with your full handle, for
   example `you.eurosky.social`.
3. Press **Choose folder** and pick `dist/my-mini`: the folder in `dist`, not the one in `minis`.
   Name, description, pictures and size are filled in from its manifest.
4. Press **Run** to try it, then **Publish**.

Update:

1. Run `npm run build` again.
2. Open the mini's page on apps.atmo.tools while signed in and press **Edit**. Do not use `/new`
   again: that makes a second entry.
3. Choose `dist/my-mini` again and press **Save**. The address stays, so installs keep working.

An edit replaces the files, but the form keeps the name, description, category and size it had. If you
changed those in `manifest.json`, change them in the form too.

Without a local build, download the `dist` artifact from a green run under
[Actions](https://github.com/muuki88/muki-minis/actions), unzip it, and choose the mini's folder in it.

## Publish from CI (optional)

A push to `main` runs the checks and then publishes the minis listed in `publish.config.json`, if they
changed. The list is empty for now, so nothing is published:

```json
{ "autoPublish": ["meme-generator"] }
```

Taking a mini off the list stops updates; what is published stays. Listed minis need two repository
secrets on GitHub (Settings > Secrets and variables > Actions):

- Secret `ATPROTO_IDENTIFIER`: handle or DID of the account
- Secret `ATPROTO_APP_PASSWORD`: an app password, never the main one. For an account on another server,
  such as eurosky.social, sign in to bsky.app with it and make one in the settings there

CI writes to the record key in the mini's `publish.json`. For a mini first published by hand, put the
last part of its address (`apps.atmo.tools/app/<did>/<key>`) there before turning this on, or CI makes
a second entry.

To do the same from your machine, copy `.env.example` to `.env`, fill it in, then run
`npm run build && npm run publish:minis`. Name minis to publish them whether listed or not:
`npm run publish:minis -- my-mini`.

Removing a folder here does not delete a published mini; do that on its page at apps.atmo.tools.
