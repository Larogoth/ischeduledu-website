import { OpenApp, Shot } from "../ui/bits";
import { Article } from "../ui/Layout";

export default function Display() {
  return (
    <Article path="/classroom-display/" title="A classroom timer that follows your bell schedule" lead="Put it on the projector in the morning. It counts down each class until dismissal, and you never have to set it."
      next={[["Make a schedule", "/custom-schedule-guide/"], ["Delays, drills and assemblies", "/emergency-scheduling/"], ["How it works", "/features/"]]}>
      <Shot eager name="board-desktop" alt="The classroom display: a large clock with a colored slice, the word Reading, and 22 minutes 39 seconds left" />
      <h2>What students see</h2>
      <ul>
        <li><b>The time left,</b> in numbers big enough for the back row.</li>
        <li><b>A clock with a colored slice.</b> The slice shrinks as the class runs, so it makes sense even to students who can't read a clock yet.</li>
        <li><b>What's next.</b> The coming classes and their start times are along the bottom.</li>
        <li><b>The color of the class.</b> The whole screen changes when the class does.</li>
      </ul>
      <h2>Set it up</h2>
      <ol className="steps">
        <li><b>Make your schedule once.</b> Use equal classes or your school's own bell times.</li>
        <li><b>Open Today and press Classroom display.</b> Do it on the computer that runs your projector.</li>
        <li><b>Press Full screen.</b> The buttons fade away after a few seconds. Move the mouse to bring them back.</li>
      </ol>
      <p>While the display is showing, most browsers let it keep the screen awake. A bell can ring at the end of each class too.</p>
      <p><OpenApp to="#/board">Open the classroom display</OpenApp></p>
      <h2>On a two-hour delay</h2>
      <p>Change the day in the app and the display follows the new times. There's nothing to change on the projector. <a href="/emergency-scheduling/">Try a delay schedule</a></p>
      <h2>When a plain timer is better</h2>
      <p>This one follows your bell schedule, not a single activity. For a five-minute quiz or a cleanup countdown, a simple countdown timer is quicker.</p>
    </Article>
  );
}
