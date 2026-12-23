import { Shot } from "../ui/bits";
import { Article } from "../ui/Layout";

export default function Sharing() {
  return (
    <Article path="/shareable-plans/" title="Share the day with a sub, a team or the office" lead="One link shows the whole schedule. It opens in any browser, with nothing to install and no account."
      next={[["A checklist for sub days", "/blog/substitute-teacher-schedule-sharing/"], ["Make a schedule", "/custom-schedule-guide/"]]}>
      <div className="pair-shots">
        <figure><Shot eager name="share-phone" alt="Sharing a schedule from a phone: a code, a link and a PDF" /><figcaption>What you see</figcaption></figure>
        <figure><Shot eager name="shared-phone" alt="The same schedule opened in a browser" /><figcaption>What they see</figcaption></figure>
      </div>
      <h2>Ways to share</h2>
      <p>Open a schedule and press Share.</p>
      <dl>
        <dt>A code</dt><dd>Someone beside you scans it with their phone's camera.</dd>
        <dt>A link</dt><dd>Best for email and messages.</dd>
        <dt>Print or PDF</dt><dd>For the classroom door, the office, or a sub who'd rather have paper.</dd>
        <dt>Text</dt><dd>Copies the times as plain text, ready to paste anywhere.</dd>
        <dt>A schedule file</dt><dd>For keeping a copy, or opening on another device.</dd>
      </dl>
      <h2>If they use iSchedulEDU too</h2>
      <p>They press Add to my schedules and it's saved on their device, with its own bells. Your copy and theirs are separate, so if you change yours later, send it again.</p>
      <h2>What's in the link</h2>
      <p>The link holds the schedule itself: its name, class names, times and colors. Anyone who has the link can read that one schedule and nothing else of yours. Leave student names out of class names.</p>
    </Article>
  );
}
