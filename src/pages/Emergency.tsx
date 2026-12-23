import { Example, type Fixed } from "../ui/Day";
import { Article } from "../ui/Layout";

const LUNCH: Fixed[] = [["Lunch", "11:45", "12:15"], ["Recess", "12:15", "12:30"]];
const DAY = { from: "08:00", to: "15:00" };

export default function Emergency() {
  return (
    <Article path="/emergency-scheduling/" title="Emergency schedules for when the day changes" lead="Tell iSchedulEDU what's left of the day. It gives every class a fair share, keeps lunch where it is, and has the new schedule ready in a minute or two."
      next={[["Step by step: late start, early release or assembly", "/emergency-schedule-guide/"], ["Fire drill recovery", "/blog/fire-drill-schedule-disruption/"], ["When an assembly eats the morning", "/blog/assembly-interruption-classroom-management/"]]}>
      <p>Here's one regular day, and what happens to it. Every picture on this page comes from the app's own scheduler.</p>
      <Example title="Regular day" start="08:00" end="15:00" fixed={LUNCH} {...DAY} />
      <h2>Weather delay</h2>
      <p>School starts two hours late and lunch doesn't move. The classes shrink by about the same amount, so nobody's lesson disappears.</p>
      <Example title="Two-hour delay" start="10:00" end="15:00" fixed={LUNCH} {...DAY} />
      <h2>Assembly</h2>
      <p>The assembly takes 45 minutes from the morning. Instead of one class losing all of it, the whole day gives a little.</p>
      <Example title="Assembly at 9:00" start="08:00" end="15:00" fixed={[["Assembly", "09:00", "09:45"], ...LUNCH]} {...DAY} />
      <h2>Fire drill</h2>
      <p>You're back in the room 20 minutes later. Add the drill as an event and the rest of the day adjusts around it.</p>
      <Example title="Fire drill at 10:15" start="08:00" end="15:00" fixed={[["Fire drill", "10:15", "10:35"], ...LUNCH]} {...DAY} />
      <h2>Early release</h2>
      <p>Everyone leaves at 12:30 and lunch moves up. All five classes still meet.</p>
      <Example title="Out at 12:30" start="08:00" end="12:30" fixed={[["Lunch", "11:15", "11:45"]]} {...DAY} />
      <h2>Then what?</h2>
      <p>The bells, the countdown and the classroom display all follow the new times. The change is for that one date, so tomorrow is a regular day again. If you teach with a team, <a href="/shareable-plans/">send them the link</a>.</p>
    </Article>
  );
}
