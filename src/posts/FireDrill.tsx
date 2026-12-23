import { Example } from "../ui/Day";
import { PostPage } from "./PostPage";

export default function FireDrill() {
  return (
    <PostPage slug="fire-drill-schedule-disruption" lead="Twenty minutes gone, a room full of wound-up students, and five classes still to teach. Here's an order that works.">
      <h2>First, settle the room</h2>
      <p>The schedule can wait two minutes. Attendance, water, seats. If you use a classroom display, leave it up: students calm down faster when they can see what's happening now and what's next.</p>
      <h2>Then find out what you lost</h2>
      <p>Count from when the alarm rang to when everyone was seated again, not just the time outside. A 12-minute drill can easily be 20 minutes of lost class.</p>
      <h2>Share the loss</h2>
      <p>The easy mistake is to finish the class you were in and let the last one of the day pay for it. If that happens at every drill, the same subject loses every time. Spread the minutes over everything that's left.</p>
      <Example title="A drill at 10:15" start="08:00" end="15:00" fixed={[["Fire drill", "10:15", "10:35"], ["Lunch", "11:45", "12:15"], ["Recess", "12:15", "12:30"]]} />
      <h2>Doing it in iSchedulEDU</h2>
      <ol className="steps">
        <li>On Today, press <b>Change today</b>.</li>
        <li>Press <b>Add an assembly or event</b>, call it Fire drill, and set the times it really took.</li>
        <li>For any class that already finished, choose <b>Keep time</b> so it isn't moved.</li>
        <li>Press <b>Change this day</b>. The bells follow the new times.</li>
      </ol>
      <h2>Next time</h2>
      <p>If you hear a drill is coming that week, plan something that can stop in the middle and start again.</p>
    </PostPage>
  );
}
