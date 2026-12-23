# iSchedulEDU

The website at [ischeduledu.app](https://ischeduledu.app) and the web app it opens, at `/app/`. Pushing to `main` publishes both.

```bash
npm install
npm run dev         # the website
npm run app:dev     # the app
npm run app:test    # tests, then type checks for both
npm run build       # everything, into dist/
```

| Where | What |
|---|---|
| `app/` | The web app. It has [its own notes](app/README.md). |
| `src/pages/`, `src/posts/` | The website's pages and articles, listed in `src/pages.ts`. |
| `src/styles.css` | How the website looks. The colors match the app's. |
| `src/links.ts` | Email address and social pages. |
| `src/me.ts` | The maker's name and photo. |
| `app/src/coffee.ts` | The Buy Me a Coffee link. Empty it to hide the coffee buttons. |
| `public/shots/` | Pictures of the app. `scripts/shots.mjs` takes them all again. |

Every page is built as finished HTML, so it reads and searches well without JavaScript. Pages marked `live` in
`src/pages.ts` also run in the browser: the home page, and `/import`, which opens a shared schedule. The website uses
the app's own scheduler, so the examples always match what the app does.

Links from the old iPhone app (`/import?data=…`, `/faq`, `/privacy-policy`) must keep working.
