# iSchedulEDU 1.8.1 (build 2): audit of the iPhone app

Read from the `main` branch of `iScheduleED`. The scheduling code was ported to JavaScript and run to confirm the
items marked **ran it**. The others were found by reading the code. Nothing here was tested on a phone, and no Swift
code was changed.

## Fix first if the iPhone app stays in the store

| # | What goes wrong | How sure |
|---|---|---|
| 1 | **On iOS 26, a schedule set to Monday–Friday only keeps its alarms for Friday.** Each day's setup first cancels every alarm with that schedule's id, wiping the day before (`UnifiedAlarmManager`). | ran it |
| 2 | **Saved schedules can be lost during an update.** The migration saves the old list before the converted schedules are put in it, then deletes the old file. If saved data can't be read, the app starts with an empty list and the next save overwrites it. | read |
| 3 | **A closing event makes the last class run through it.** With dismissal 2:15–2:30, the last class became 1:15–2:30, overlapping dismissal and 15 minutes longer than the rest. | ran it |

## Time-of-day page (the one you suspected)

| # | What goes wrong | How sure |
|---|---|---|
| 4 | The red "now" line is moved by a fixed 12 minutes to make it look right (`totalHours - 0.2`), so it drifts with text size. The iPad week view uses different fixed amounts. | read |
| 5 | The "now" line shows on every day, not just today. | read |
| 6 | An event's height is worked out from full dates. One created at 11:30 PM and then set to 9–10 AM drew 1500 points tall instead of 60. | ran it |
| 7 | Events added on different dates are listed out of order, for the same reason. | read |
| 8 | A/B rotation days never appear on the timeline and never set alerts, though the instructions say they do. | read |
| 9 | It opens at midnight instead of now, and doesn't move to the new day at midnight. | read |
| 10 | Overlapping events are squeezed more than needed. Widths are wrong in iPad split view. | read |

## Making equal classes

| # | What goes wrong | How sure |
|---|---|---|
| 11 | An event outside school hours still takes class time: a 7:00–7:30 duty left classes of 63 minutes and a last one of 90. | ran it |
| 12 | Overlapping events are accepted silently and give overlapping, unequal classes. | ran it |
| 13 | An end time before the start gives an empty schedule with no message. | ran it |
| 14 | An event left at its default time disappears without a message. | ran it |
| 15 | Leftover seconds create a 23-second "Rotation 1". | ran it |
| 16 | Rounding all lands on the last class: six of 54 minutes and one of 51. | ran it |

## Everything else

| # | What goes wrong | How sure |
|---|---|---|
| 17 | Times are stored as exact moments, so they shift when you travel or share across time zones. | read |
| 18 | The calendar adds the whole next month as blank rows: 9 rows for September 2026 instead of 5. | ran it |
| 19 | Deleting a schedule leaves rotation days pointing at it. | read |
| 20 | "Unsaved changes" appears even when nothing changed. | read |
| 21 | Saving with a name already in use does nothing and says nothing. Importing one is refused. | read |
| 22 | Shared schedules lose their colors and alert settings. | read |
| 23 | PDFs break on names containing a colon and stop at one page. | read |
| 24 | Alarm names are cut at " - ". | read |
| 25 | Changing the rotation's type or dates does nothing until Generate, then applies by itself at the next launch. | read |
| 26 | "Schedule Alerts" on a schedule only shows a message. The help describes a Reset button and sound choices that don't exist. | read |

A risk rather than a bug: the app allows four times the compressed size when it opens a shared link. Ordinary
schedules fit (16 events came to 801 bytes of 836), but a longer, repetitive one could fail to open.

## In the web app

The web app was written from scratch in `app/`, so none of these carried over. Times are plain clock times in whole
minutes, and one function answers "what happens on this date" for the timeline, calendar, bells and exports.
`app/src/engine/engine.test.ts` has tests for the scheduling, timeline, rotation and sharing problems above.

## Website

In `public/_redirects`, the catch-all `/*` line comes before the 301 rules, so Netlify never reaches them. Left as it was.
