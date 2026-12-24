import { Coffee, Icon } from "../ui/bits";

const GUIDES: [string, string, string[]][] = [
  ["Make equal classes", "#/build", ["Enter when school starts and ends, and how many classes you teach.", "Add lunch, recess or homeroom under Set times. They stay put and classes share the rest.", "Add minutes between classes if students need time to move.", "Check the day on the right, choose its weekdays and save."]],
  ["Enter your own times", "#/schedules/new", ["Name the schedule, then add each class with its start and end.", "Tap the colored square to pick a color, or the bell to turn that class's bell off.", "Turn on Move later classes too when one change should push the rest of the day.", "Overlaps and long gaps are pointed out before you save."]],
  ["Add a duty during class", "#/schedules", ["Open a schedule, press Edit, then Add a duty. Something short inside a longer class becomes a duty by itself.", "Choose Just for me to keep it off the classroom display, the student copy and anything you share.", "Choose Show everyone for things like announcements or a pull-out group.", "On Today, your class keeps the big countdown and the duty gets a small one."]],
  ["Set up A/B days", "#/calendar", ["In Calendar, turn on Rotating days and choose the cycle, from A/B up to eight letters.", "Set the first and last day, then choose a schedule for each letter.", "Tap a date to mark a day off or a whole break. The letters adjust.", "A letter with no schedule uses that weekday's plan."]],
  ["Handle a late start or assembly", "#/today", ["On Today, press Change today.", "Pick a preset or type new hours. Classes shrink to fit and lunch keeps its time.", "Mark any class Skip, or add an assembly.", "Only that date changes. Press Back to normal to undo it later."]],
];
const FAQ: [string, string][] = [
  ["Will bells ring if my phone is locked?", "Not from a web page by itself. In Settings you can put bells in your phone's calendar, which rings when locked."],
  ["Why didn't I hear a bell?", "Browsers stay silent until you've tapped the page once after opening it. Also check the device volume, silent mode on an iPhone or iPad, the bell icon on that class, and the bell for that weekday in Calendar."],
  ["Does it work without internet?", "Yes. After the first visit everything runs on your device. Updates arrive the next time you're online."],
  ["How do I move schedules from the iPhone app?", "In the iPhone app, open a schedule and share it as a code or link. Open it here with Import. Do this once for each schedule, and don't delete the iPhone app until you're done: it's no longer in the App Store."],
  ["How do I use it on another device?", "Save a backup in Settings and restore it on the other device, or share single schedules by code or link."],
  ["Can students see the time left?", "Open Classroom display from Today and put it on your projector. The colored slice shrinks until class ends, and the screen stays awake."],
  ["Who can see my schedules?", "They stay on your device. A shared link holds the whole schedule inside it, so anyone with the link can read that one schedule."],
];

export const Help = () => (
  <main className="page">
    <a className="back" href="#/settings"><Icon name="left" size={18} />Settings</a>
    <header className="page-head"><h1>Guides and questions</h1></header>
    <div className="settings">
      {GUIDES.map(([t, to, steps]) => (
        <section className="card stack" key={t}><h2>{t}</h2><ol className="steps">{steps.map((s) => <li key={s}>{s}</li>)}</ol><a className="btn" href={to}>Go there</a></section>
      ))}
    </div>
    <section className="faq card">
      <h2>Questions</h2>
      {FAQ.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
    </section>
    <Coffee />
  </main>
);
