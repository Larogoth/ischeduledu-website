import { OpenApp, Shot } from "../ui/bits";
import { Article } from "../ui/Layout";

export default function RotatingGuide() {
  return (
    <Article path="/rotating-schedule-guide/" title="Set up A/B days" lead="Tell the calendar your cycle and it works out which letter every school day gets, holidays included."
      next={[["Make a schedule", "/custom-schedule-guide/"], ["Set up a late start", "/emergency-schedule-guide/"]]}>
      <Shot eager name="calendar-desktop" alt="The calendar showing A and B days in January, with three days off" />
      <h2>Before you start</h2>
      <p>Save one schedule for each letter, such as A day and B day. If you only have one, press Duplicate on its page and change what's different.</p>
      <h2>Turn on the rotation</h2>
      <ol className="steps">
        <li><b>Open Calendar and turn on Rotating days.</b></li>
        <li><b>Choose the cycle.</b> A/B is two letters. You can go up to eight, A through H.</li>
        <li><b>Set the first and last day.</b> The first day is an A day.</li>
        <li><b>Choose a schedule for each letter.</b> A letter without one uses that weekday's schedule.</li>
        <li><b>Mark the days off.</b> Tap a date in the calendar and mark it off. You can do a whole break at once.</li>
      </ol>
      <h2>After a snow day, does B day wait?</h2>
      <p>Schools do this differently, so you choose under After a day off.</p>
      <dl>
        <dt>Pick up where we left off</dt><dd>If Tuesday was meant to be a B day and school was closed, Wednesday becomes the B day.</dd>
        <dt>Skip that letter</dt><dd>Wednesday stays an A day, as printed on the school calendar. Tuesday's B day is lost.</dd>
      </dl>
      <h2>See it working</h2>
      <p>Each date on the calendar shows its letter. On Today, press Week to see five days side by side.</p>
      <Shot name="week-desktop" alt="A week with A and B days alternating, each class in its own color" />
      <p><OpenApp to="#/calendar">Open the calendar</OpenApp></p>
    </Article>
  );
}
