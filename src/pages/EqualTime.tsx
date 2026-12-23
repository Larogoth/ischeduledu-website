import { Example, type Fixed } from "../ui/Day";
import { Article } from "../ui/Layout";

const LUNCH: Fixed[] = [["Lunch", "11:00", "11:30"]];

export default function EqualTime() {
  return (
    <Article path="/equal-time-planning/" title="Equal time for every class" lead="Dividing a school day by hand is easy until lunch lands in the middle of a class. iSchedulEDU does that part."
      next={[["Make a schedule", "/custom-schedule-guide/"], ["Delays, drills and assemblies", "/emergency-scheduling/"], ["How it works", "/features/"]]}>
      <h2>How the time is shared</h2>
      <ol className="steps">
        <li>Start with the whole day, from the first bell to the last.</li>
        <li>Take out lunch, recess and anything else with a set time.</li>
        <li>Take out the minutes students need between classes, if any.</li>
        <li>Divide what's left by the number of classes.</li>
      </ol>
      <p>If the minutes don't divide evenly, the first classes get one extra minute each. With 307 minutes and five classes, two classes get 62 and three get 61.</p>
      <h2>Lunch in the middle of a class</h2>
      <p>Say school runs from 7:55 to 3:00 with lunch at 11:00. Exactly equal time means one class stops for lunch and finishes afterward.</p>
      <Example split title="Exactly equal, one class split" start="07:55" end="15:00" fixed={LUNCH} />
      <p>If you'd rather not split a class, keep them whole. The lengths come out as close as lunch allows.</p>
      <Example title="No class split" start="07:55" end="15:00" fixed={LUNCH} />
      <p>It's one switch in the app, so you can look at both and pick.</p>
      <h2>When equal isn't what you want</h2>
      <p>Start from equal and adjust. Give math ten more minutes, turn on Move later classes too, and the rest of the day shifts with it. On a shortened day, classes shrink in proportion, so a ten-minute homeroom doesn't turn into a full period.</p>
    </Article>
  );
}
