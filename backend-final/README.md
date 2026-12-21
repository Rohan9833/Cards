# Backend — deploy guide (final)

This backend is verified: all files parse, all 7 scanner configs
(rotate, sequence, equalizer, remove, animation, puzzle, **erase**)
pass validation, all routes mount.

## 1. Deploy

1. Copy this folder to the server (e.g. `/var/www/scanner-backend`).
2. `cp .env.example .env` and fill in real values:
   - `MONGO_URI` — your MongoDB connection string
   - `JWT_SECRET` — long random string (generate fresh, never reuse)
   - `EMAIL_*` — Gmail + app password (needed for MR OTP login)
3. `npm install --omit=dev`
4. `node seedScanners.js` — inserts the 7 scanners (safe to re-run;
   existing rows are kept, `--force` overwrites).
   Expect: `rotate..puzzle: kept existing`, `erase: created`
   (or `created` for all on a fresh DB).
5. Run it: `npm start` (or `pm2 start index.js --name scanner-backend`).
   Listens on port 8002.

## 2. Switch scanners on per division

Erase ships **off** everywhere, like all scanners. Enable per division:

```
PATCH /api/superadmin/division/<divisionId>/scanners
{ "erase": true }
```

## 3. The ongoing flow (no store releases involved)

| What you want | What you do |
|---|---|
| Tune a scanner (marker id, thresholds, brush) | `PATCH /api/superadmin/scanners/<key>` with new `config` |
| New scanner on an existing engine | `POST /api/superadmin/scanners` + division PATCH |
| New engine type (new behavior/UI) | Add component to app, `npm run build`, Capgo bundle upload |
| Show/hide per division | division `scanners` PATCH |

Backend code changes are only needed if you add a brand-new API.
Everything else is data.
