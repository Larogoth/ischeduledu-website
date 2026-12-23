import { OpenApp, Shot } from "../ui/bits";
import { Article } from "../ui/Layout";

export default function EmergencyGuide() {
  return (
    <Article path="/emergency-schedule-guide/" title="Set up a late start, early release or assembly" lead="Two ways to do it: change one day when the news comes, or have a schedule waiting for it."
      next={[["Delays, drills and assemblies: worked examples", "/emergency-scheduling/"], ["Prepare weather delay schedules", "/blog/weather-delay-schedule-planning/"], ["Set up A/B days", "/rotating-schedule-guide/"]]}>
      <h2>Change one day</h2>
      <p>You need a schedule saved for that day first. If you don't have one, <a href="/custom-schedule-guide/">make it now</a>. It only takes a couple of minutes.</p>
      <Shot eager name="change-dialog" alt="The Change today window with 2 hours late chosen and the new times beside it" />
      <ol className="steps">
        <li><b>Open Today and press Change today.</b> For another date, move to it with the arrows first.</li>
        <li><b>Pick what happened.</b> Choose 1 hour late, 2 hours late, or out 1 or 2 hours early. For anything else, type the start and end times.</li>
        <li><b>Add the assembly or drill, if there is one.</b> Press Add an assembly or event and set its times.</li>
        <li><b>Check each class.</b> Adjust lets it shrink or grow. Keep time holds it where it is, as with lunch. Skip drops it for the day.</li>
        <li><b>Look at How the day will run.</b> The new times update as you go.</li>
        <li><b>Press Change this day.</b> The bells and the classroom display follow the new times. Tomorrow is back to normal without you doing anything.</li>
      </ol>
      <p>Changed your mind, or was the delay called off? Press Change today again, then Back to normal.</p>
      <h2>Have a schedule waiting</h2>
      <p>If your school has an official two-hour-delay schedule, save it once and use it all winter.</p>
      <ol className="steps">
        <li><b>Go to Schedules and press New schedule.</b> Choose Make equal classes to have the times worked out, or Enter my own times to copy the school's.</li>
        <li><b>Name it</b> something you'll recognize at 6 AM, like Two-hour delay.</li>
        <li><b>Leave the weekdays unselected</b> and save it.</li>
        <li><b>When the day comes,</b> press Change today, choose Another schedule, and pick it.</li>
      </ol>
      <h2>Tell everyone else</h2>
      <p>To send a saved schedule, open it in Schedules and press Share. You'll get a code to scan and a link that opens in any browser. <a href="/shareable-plans/">More about sharing</a></p>
      <p><OpenApp to="#/today">Open Today</OpenApp></p>
    </Article>
  );
}
