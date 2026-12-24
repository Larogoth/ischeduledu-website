import { OpenApp, Shot } from "../ui/bits";
import { Article } from "../ui/Layout";

export default function CustomGuide() {
  return (
    <Article path="/custom-schedule-guide/" title="Make a schedule" lead="Let the app work out equal times, or type in the ones your school gave you."
      next={[["Set up A/B days", "/rotating-schedule-guide/"], ["Set up a late start", "/emergency-schedule-guide/"], ["Share it with a sub", "/shareable-plans/"]]}>
      <h2>Equal classes, worked out for you</h2>
      <Shot eager name="build-desktop" alt="Making equal classes, with the finished day drawn on the right" />
      <ol className="steps">
        <li><b>Go to Schedules, press New schedule, then Make equal classes.</b></li>
        <li><b>Enter when school starts and ends,</b> and how many classes you have.</li>
        <li><b>Under Set times, fix lunch and anything else that can't move.</b> Homeroom, recess and dismissal are one tap each.</li>
        <li><b>Choose whether to keep Equal minutes for every class.</b> With it on, a class may split around lunch. With it off, classes stay in one piece and some may be longer than others.</li>
        <li><b>Name your classes</b> and tap a square to change its color.</li>
        <li><b>Name the schedule, choose its weekdays and save.</b></li>
      </ol>
      <h2>Your own times</h2>
      <p>Use this when the bell schedule is already decided.</p>
      <Shot name="editor-desktop" alt="The editor, with a name, start, end and bell for each class" />
      <ol className="steps">
        <li><b>Go to Schedules, press New schedule, then Enter my own times.</b></li>
        <li><b>Press Add a class</b> and give it a name, a start and an end. The next one starts where the last one ended.</li>
        <li><b>Turn off the bell</b> on any class that doesn't need one.</li>
        <li><b>Fix anything marked in red.</b> Overlaps and long gaps are pointed out too.</li>
        <li><b>Save,</b> then choose the weekdays it's for.</li>
      </ol>
      <p>Changing a time later? Turn on Move later classes too, and everything after it shifts by the same amount.</p>
      <h2>Schedules worth having ready</h2>
      <ul>
        <li>Your regular day</li>
        <li>One-hour and two-hour delays</li>
        <li>Early release</li>
        <li>RTI or testing days</li>
        <li>The day before a break, whatever your school calls it</li>
      </ul>
      <p><OpenApp to="#/build">Make equal classes</OpenApp></p>
    </Article>
  );
}
