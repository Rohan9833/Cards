# Scanner app — the "no more store reviews" playbook (final)

This source is verified: `npm run build` passes. It contains everything —
the config-driven scanner system, the erase engine, and the Capgo OTA
updater.

## What's inside

- `src/engines/` — engine registry. Home screen is built from the
  backend manifest (`GET /api/mr/scanners`); unknown engines show
  "update required" instead of crashing.
- `src/engines/erase/` — the erase engine (marker tracking + cursor +
  ERASER_START/MOVE/STOP streaming). All tuning values come from
  `scanner.config` in the backend.
- `src/updater.js` + `capacitor.config.json` plugin block — Capgo OTA.
- `.env.example` — copy to `.env`: `VITE_API_URL` (no trailing `/api`)
  and `VITE_APP_VERSION` (bump on every native release).

## One-time setup (do this once, then never again)

1. `cp .env.example .env`, set `VITE_API_URL=https://activa-new.digilateral.com`
   and `VITE_APP_VERSION=1.0.0`.
2. `npm install` (includes `@capgo/capacitor-updater` already in
   package.json) then `npx cap sync`.
3. Create a free account at https://capgo.app, copy your API key.
4. `npx @capgo/cli@latest init YOUR_API_KEY` — registers
   `com.digilateral.activa`, follow the prompts.
5. `npm run build && npx cap sync`, then build the AAB/IPA and publish
   to Play Store / App Store **one last time**. This bakes the updater
   into the native shell.

## The new normal (no store review)

```
npm run build
npx @capgo/cli@latest bundle upload -c production
```

Users get the update on next app start. Check rollout with
`npx @capgo/cli@latest app debug`. Add `--delta` to upload only changed
files. A bad bundle auto-rolls back to the last working one, so users
never see a broken app.

## What still needs a store release

Only native-layer changes: new Capacitor plugin, permission, app icon,
splash. For this app that's effectively never. Everything else —
screens, engines, scanner configs, bug fixes — goes over the air.

## How the three layers fit together

1. **Backend config** (instant): tune any scanner value, add scanners on
   existing engines, toggle per division — pure API calls.
2. **OTA bundle** (minutes): new engine or screen — build + upload.
3. **Store release** (rare): native changes only.
