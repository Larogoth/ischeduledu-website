# iSchedulEDU School

The master schedule maker at `ischeduledu.app/school/`. Principals build the whole school's schedule here. Teachers only get a link, which puts their own day in the app at `/app/`.

- `npm run school:dev` starts it, `npm run school:test` checks it, and `npm run build` builds it along with the website and the app.
- It uses the app's own pieces from `../app/src` (time, dialogs, PDFs, codes, the service worker), so a change there can change this too. Run both sets of tests.
- Everything is saved in the browser under `ischeduledu:school`. There are no accounts.
- A short staff link (`/s#k7pm-2qxd`) is the only thing that goes online. `../app/src/engine/online.ts` locks the schedule in the browser with a key made from the code, and `../netlify/lib/staff.mts` keeps the locked copy in Netlify Blobs. The code never leaves the browser. `../public/s/index.html` opens the app with it. Changing how the key is made breaks every link already sent.
- That needs Netlify's functions. On another host, or offline, the long link still works.

## Where things are

| File | What it does |
| --- | --- |
| `src/engine/types.ts` | What a school is: bells, grades, classes, subjects, teachers, lessons |
| `src/engine/solve.ts` | Makes a schedule, and tells whether there are enough teachers |
| `src/engine/review.ts` | Checks a schedule. It shares no code with `solve.ts` on purpose |
| `src/engine/move.ts` | Where one class can go, and what else has to move |
| `src/engine/advice.ts` | When it won't fit: why, and changes it has tested |
| `src/engine/sheets.ts`, `read.ts` | Reads a pasted spreadsheet, a CSV or an Excel file |
| `src/engine/special.ts` | Delays, early release and assemblies |
| `src/online.ts` | The short links made on this device. Kept apart from the school, so Undo and copies leave them alone |
| `src/engine/hand.ts` | Staff link, coverage, duties, and what's happening right now |
| `src/engine/poster.ts`, `table.ts`, `copy.ts` | Printed board, spreadsheet, and a copy to send to a helper |
| `icons/`, `src/ui/logo.tsx` | The schoolhouse. Both are drawn from `src/ui/schoolhouse.ts`; run `node app/brand/logo.mjs` after changing it |
| `src/guide.ts` | The eight steps. The website's guide page uses the same words |

No student names go anywhere in here. It's for schools where a class of students moves through the day together, not for ones where every student has a schedule of their own.
