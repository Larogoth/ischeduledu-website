import { STEPS } from "../../school/src/guide";
import { SCHOOL } from "../links";
import { Shot } from "../ui/bits";
import { Article } from "../ui/Layout";

export default function MasterGuide() {
  return (
    <Article path="/master-schedule-guide/" title="How to make a master schedule" lead="For someone who has never made one. Eight steps, in an order that saves you from starting over."
      start={{ title: "Do it step by step", text: "The schedule maker has these same steps and checks some of them for you. Free, with no account.", to: SCHOOL, go: "Open the schedule maker" }}
      next={[["What the schedule maker does", "/master-schedule/"], ["Set up A/B days", "/rotating-schedule-guide/"], ["Plan for a late start", "/emergency-schedule-guide/"]]}>
      <p>A master schedule is one plan for the whole building: which teacher has which class, in every period. This guide is for elementary and middle schools, where a class of students moves through the day together. High schools where every student has their own schedule need a different kind.</p>
      <p>The order matters more than anything else. Place what can't move first, then what's shared by the whole school, then everything else.</p>
      <Shot eager name="school-board-desktop" alt="A finished master schedule for a made-up K-8 school, one row for each teacher" />
      {STEPS.map((s, i) => (
        <section key={s.name} className="guide-part">
          <h2><i>{i + 1}</i>{s.name}</h2>
          <p>{s.what}</p>
          <h3>Before you go on</h3>
          <ul>{s.checks.map((c) => <li key={c.id}>{c.text}</li>)}</ul>
          {s.why && <p><b>Why now?</b> {s.why}</p>}
          <p><b>Easy mistake:</b> {s.trap}</p>
        </section>
      ))}
    </Article>
  );
}
