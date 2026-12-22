# iSchedulEDU web app

Served at `/app/` on the website. It installs on phones, tablets, Chromebooks and computers, and works offline.

## Work on it

```bash
npm install --legacy-peer-deps
npm run app:dev     # http://localhost:5173/app/
npm run app:test    # scheduling, sharing and alert tests, then type checks
npm run build       # the website plus the app, into dist/
```

Pushing to the branch your host deploys publishes both. Open copies notice the new version within an hour, or the next
time they're brought to the front, and offer **Update now**.

| Where | What |
|---|---|
| `src/engine/` | Times, equal classes, rotation, sharing, bells, calendar and PDF files. No screens, all tested. |
| `src/screens/`, `src/ui/` | What people see. |
| `src/store.ts` | Saved data, kept in the browser. |
| `src/sw.js` | Offline copy, updates and closed-app bells. |
| `brand/logo.mjs` | Draws every icon. Change it, run `node app/brand/logo.mjs` (Node 22.18+), and raise `-v1` in the file names, because icons are cached for a year. |

Share links must keep opening in the iPhone app: see `encodeShare` before changing their format.

## Bells when the app is closed (optional)

Without this, bells ring while the app is open, and people can add them to their phone's calendar. This adds real
notifications. It needs Netlify; on another host the option stays hidden.

1. Make keys: `npx web-push generate-vapid-keys`
2. In Netlify, add the environment variables `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY`. Keep the private one secret.
   `VAPID_CONTACT` is optional: a `mailto:` or `https:` address for push services to reach you.
3. In `netlify.toml`, remove the `#` from the two `[functions."ring"]` lines and deploy.

It runs once a minute, about 43,800 times a month, so check that against your Netlify plan. The server stores each
device's push address and bell times, never schedule or class names. iPhones and iPads need iOS 16.4 or later with the
app added to the Home Screen.
