import type { ReactNode } from "react";
import { EMAIL } from "../links";
import { Questions } from "../ui/bits";
import { Article } from "../ui/Layout";

const B = ({ children }: { children: ReactNode }) => <b>{children}</b>;

/** Plain-text twins feed the search-engine data, so keep both columns saying the same thing. */
export const ANSWERS: [string, string][] = [
  ["Is it really free?", "Yes. Every feature is free on every device, with no account and no ads."],
  ["What does it run on?", "Any phone, tablet, Chromebook or computer with an up-to-date browser. Open it in the browser, or add it to your Home Screen so it opens like any other app."],
  ["Can I still get the iPhone app?", "No, it's no longer in the App Store. The web app does the same jobs on an iPhone or iPad, and on everything else too. If the old app is still on your phone it keeps working, but don't delete it until you've moved your schedules."],
  ["Will bells ring when my phone is locked?", "Not from the web app alone, because phones don't let web pages do that. Keep it on the screen, or go to Settings and put the bells in your phone's calendar, which can alert you when the phone is locked."],
  ["Who can see my schedules?", "Only you. They stay on your device. When you share one, the link holds that schedule, so anyone with the link can see that one."],
];
const MORE: [string, ReactNode][] = [
  ["How does it make classes equal?", "It takes your school day, sets aside lunch and anything else with a set time, and divides what's left. If the minutes don't divide evenly, the first classes get one extra minute each. You choose whether a class may split around lunch for exactly equal minutes, or stay in one piece."],
  ["Can I give one class more time?", "Yes. Make the equal schedule first, then press Edit and change any start or end time. Turn on Move later classes too if the rest of the day should shift with it."],
  ["What if only today is different?", "On Today, press Change today. Pick a late start or early release, add an assembly, or skip a class. Only that date changes."],
  ["Can I save schedules for delays and early release?", "Yes. Save as many as you like, then use Change today and choose Another schedule when the day comes."],
  ["Can it make a schedule for the whole school?", <p>Yes, for elementary and middle schools. The <a href="/master-schedule/">master schedule maker</a> is its own page for principals. Each teacher gets their own day from it by link.</p>],
  ["Does it handle A/B days?", <p>Yes, and cycles up to eight letters. Turn on <B>Rotating days</B> in Calendar. The <a href="/rotating-schedule-guide/">A/B day guide</a> shows each step.</p>],
];
const MOVE: [string, ReactNode][] = [
  ["How do I move my schedules from the iPhone app?", (
    <ol>
      <li>In the iPhone app, open a schedule and share it as a link or a code.</li>
      <li>On your new device, open iSchedulEDU, go to <B>Schedules</B>, press <B>New schedule</B>, then <B>Import</B>.</li>
      <li>Scan the code or paste the link, then press <B>Add to my schedules</B>.</li>
      <li>Do this once for each schedule. A/B days and days off need setting up again in Calendar.</li>
    </ol>
  )],
  ["How do I move to another device later?", "In Settings, press Save a backup. On the other device, open Settings and press Restore a backup. Everything comes across, including the calendar."],
  ["I put it on my Home Screen and my schedules are missing", "On an iPhone or iPad, the Home Screen app and Safari keep separate storage. Save a backup in Safari, then restore it in the Home Screen app."],
];
const HELP: [string, ReactNode][] = [
  ["Why didn't I hear a bell?", "Browsers stay silent until you've tapped the page once after opening it. Check the volume too, then the bell icon on that class, and the bell for that weekday in Calendar."],
  ["Does it work without internet?", "Yes. After your first visit it runs from your device, and new versions arrive the next time you're online."],
  ["Does the sub need the app?", "No. The link opens in any browser and shows the whole day. They can print it from there."],
  ["Will clearing my browser delete my schedules?", "Yes, if you clear site data. Save a backup in Settings now and then so you always have a copy."],
  ["Something's wrong, or missing", <p>Please <a href={`mailto:${EMAIL}`}>email me</a>. Say what device you're on and what you expected to happen.</p>],
];

export default function Faq() {
  return (
    <Article path="/faq/" title="Questions" lead="Quick answers about the web app. If yours isn't here, email me." next={[["How it works", "/features/"], ["Set up a late start", "/emergency-schedule-guide/"]]}>
      <Questions list={ANSWERS} />
      <h2>Making schedules</h2><Questions list={MORE} />
      <h2>Moving your schedules</h2><Questions list={MOVE} />
      <h2>When something isn't right</h2><Questions list={HELP} />
    </Article>
  );
}
