import { Shot } from "../ui/bits";
import { PostPage } from "./PostPage";

export default function Substitute() {
  return (
    <PostPage slug="substitute-teacher-schedule-sharing" lead="A sub walks into a room they've never seen. The one thing they'll look at all day is the clock.">
      <h2>What a sub needs from a schedule</h2>
      <ul>
        <li>When each class starts and ends, in order</li>
        <li>Lunch and recess, and who takes the students there</li>
        <li>Which class they're in right now</li>
        <li>What time the day really ends for students</li>
      </ul>
      <h2>Send the link</h2>
      <p>In iSchedulEDU, open the schedule and press <b>Share</b>. The link opens in any browser, on a phone or on your classroom computer. The class in session is marked, with the minutes left.</p>
      <Shot name="shared-phone" alt="A shared schedule in a phone browser, with the current class marked" />
      <h2>Leave a paper copy too</h2>
      <p>Phones die and passwords go missing. Press <b>Print</b> on the schedule and put a copy in the sub folder. Print a new one when your times change.</p>
      <h2>Before you're out</h2>
      <ol className="steps">
        <li>Check the schedule is right for <b>that</b> day. If it's an early release, share the early release schedule.</li>
        <li>Send the link to the sub, or to the office if you don't know who's coming.</li>
        <li>Put the lesson for each class next to its time in your sub plans, using the same class names.</li>
        <li>Tell them where the display is, if you use one. The countdown answers "how much longer?" for them.</li>
      </ol>
      <h2>When it's not planned</h2>
      <p>You can send the link from bed. That's the case for having your regular day saved before you need it.</p>
      <p>One caution: anyone with the link can read the schedule, so leave student names out of it. Put those in the sub folder.</p>
    </PostPage>
  );
}
