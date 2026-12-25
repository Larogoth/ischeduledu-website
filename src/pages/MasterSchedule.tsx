import type { ReactNode } from "react";
import { FOR } from "../../school/src/guide";
import { SCHOOL } from "../links";
import { Shot } from "../ui/bits";
import { Layout } from "../ui/Layout";
import { Part } from "../ui/Part";

const Open = ({ children = "Open the schedule maker" }: { children?: ReactNode }) => <a className="btn primary" href={SCHOOL}>{children}</a>;

export default function MasterSchedule() {
  return (
    <Layout path="/master-schedule/">
      <div className="wrap parts">
        <header>
          <h1>Make your school's master schedule</h1>
          <p className="lead">Every teacher, every class and every period on one board. When it's done, each teacher opens a link and has their own day, with the countdown and the bells.</p>
          <div className="buttons"><Open /><a className="btn clear" href="/master-schedule-guide/">Never made one? Read the guide</a></div>
          <p className="small">Free, with no account. {FOR}</p>
        </header>
        <Part id="paste" title="Bring in the spreadsheet you have" lead="Copy it from Excel or Google Sheets and paste it. Mistakes that hide in a spreadsheet show up right away." shot={<Shot eager name="school-sheet-desktop" alt="A pasted spreadsheet with a class in two places at once marked in red" />}>
          <li><b>Clashes.</b> A class or a teacher in two places at once, and anyone with no lunch or planning.</li>
          <li><b>Your layout.</b> Teachers or classes, down the side or across the top, with one table or one for each day.</li>
          <li><b>You see how it was read</b> before anything is made, and you can correct it.</li>
        </Part>
        <Part id="move" title="Move a class and see what else moves" lead="Tap a class. The board shows every time it could go to, and what would have to shift to make room." shot={<Shot name="school-move-desktop" alt="The whole school on one board, with one class tapped and the times it could move to listed below" />}>
          <li><b>By teacher, by class, or who's free.</b> The same schedule, three ways.</li>
          <li><b>Undo</b> anything. Lock the classes that can't move.</li>
          <li><b>Two sets of bells</b> when the elementary and middle grades keep different times.</li>
        </Part>
        <Part id="scratch" title="Or start from nothing" lead="Say when each grade eats, what it takes and who can teach it. The maker finds a time for everything." shot={<Shot name="school-guide-desktop" alt="The guide open at Place specials, with a short checklist" />}>
          <li><b>Eight steps</b> for someone who has never made one, and why they go in that order.</li>
          <li><b>Enough teachers?</b> You find out before you build, while there's still time to do something about it.</li>
          <li><b>When it won't fit,</b> it says why and offers changes it has already tried.</li>
          <li><b>Common planning,</b> co-teachers, double periods and specials that change by day.</li>
        </Part>
        <Part id="hand" title="Hand it out" lead="Teachers don't have to learn anything new. They open your link and pick their name." shot={<Shot name="school-staff-phone" alt="A teacher's phone with a list of names to pick from" />}>
          <li><b>One short link</b> for the whole staff, or a code to scan. It stays the same when you update the schedule.</li>
          <li><b>Their own week</b> goes into iSchedulEDU, with duties if you add them.</li>
          <li><b>Delays and early release</b> come along too, ready for a snow day.</li>
          <li><b>On paper:</b> a poster for the office, a sign for each door and a page for each teacher.</li>
          <li><b>Back to a spreadsheet</b> whenever you want it.</li>
        </Part>
        <Part id="now" title="Know where everyone is" lead="Keep it open in the office. It shows what every class is doing right now, and who could help." shot={<Shot name="school-now-desktop" alt="Every class in the school at 10:12, with its subject, teacher and room" />}>
          <li><b>Find</b> a class, a teacher or a room.</li>
          <li><b>Someone's out?</b> See who's free each period and spread the coverage around.</li>
          <li><b>Slide ahead</b> to see any time of the day.</li>
        </Part>
        <section className="part plain" aria-labelledby="private">
          <div><h2 id="private">It stays with you</h2><p>The schedule is saved on your device. There's no account, and you never enter a student's name. If you make a short link for your staff, a scrambled copy goes online that only the link can open. <a href="/privacy-policy/">See the privacy policy</a>.</p><Open /></div>
        </section>
      </div>
    </Layout>
  );
}
