import { OpenApp, Shot } from "../ui/bits";
import { Layout } from "../ui/Layout";
import { Part } from "../ui/Part";

export default function Features() {
  return (
    <Layout path="/features/">
      <div className="wrap parts">
        <header><h1>How iSchedulEDU works</h1><p className="lead">You make a schedule once. After that, most days need nothing from you, and the odd ones take a minute or two.</p><OpenApp /></header>
        <Part id="make" title="Make the schedule" lead="Say when school starts and ends, how many classes you have and when lunch is. The times are worked out for you." shot={<Shot eager name="build-desktop" alt="Making equal classes: hours, lunch and class names on the left, the finished day on the right" />}>
          <li><b>Set times.</b> Lunch, recess, homeroom and dismissal keep their place.</li>
          <li><b>Time between classes.</b> Add up to ten minutes for students to move.</li>
          <li><b>Your own times.</b> Or type every class yourself. Overlaps are pointed out before you save.</li>
          <li><b>Names and colors.</b> Each class has its own, everywhere it appears.</li>
        </Part>
        <Part id="change" title="Change one day" lead="For delays, early release, assemblies and drills. The saved schedule stays as it was." shot={<Shot name="change-dialog-assembly" alt="Adding an assembly to one day, with the other classes fitted around it" />}>
          <li><b>One press</b> for one or two hours late, or out early.</li>
          <li><b>Keep, adjust or skip</b> any class.</li>
          <li><b>Add an event</b> and the classes fit around it.</li>
          <li><b>Another schedule</b> for a day you planned earlier, or no school at all.</li>
        </Part>
        <Part id="run" title="Run the day" lead="Today shows the class you're in, the time left and what's next." shot={<Shot name="board-desktop" alt="The classroom display with 22 minutes left in Reading" />}>
          <li><b>Bells.</b> A ding, a school bell or chimes, once or until you stop it.</li>
          <li><b>A warning</b> up to ten minutes before a class ends.</li>
          <li><b>Classroom display.</b> A big <a href="/classroom-display/">countdown clock for the projector</a>. The screen stays awake.</li>
          <li><b>Calendar alerts.</b> Put the bells in your phone's calendar for when the app is closed.</li>
        </Part>
        <Part id="plan" title="Plan the year" lead="Give each weekday a schedule, or set up rotating days." shot={<Shot name="calendar-desktop" alt="A month of A and B days with holidays marked" />}>
          <li><b>A/B days</b> and longer cycles, up to eight letters.</li>
          <li><b>Days off.</b> Mark a holiday or a whole break. The rotation picks up after it, or keeps to its dates.</li>
          <li><b>Week view.</b> See five days side by side.</li>
        </Part>
        <Part id="share" title="Share and print" lead="For subs, your grade-level team and the office." shot={<Shot name="share-phone" alt="A code to scan, with buttons to copy the link or save a PDF" />}>
          <li><b>A link or a code</b> that opens in any browser.</li>
          <li><b>Print or save a PDF</b> for the door or the sub folder.</li>
          <li><b>Copy as text</b> to paste into a message.</li>
          <li><b>Import</b> from a photo of the code, the camera, a link or a file.</li>
        </Part>
        <Part id="keep" title="Keep it yours" lead="Your schedules live on your device, not on a server." shot={<Shot name="today-phone" alt="Today on a phone, with 22 minutes left in Reading" />}>
          <li><b>No account</b> to make or forget.</li>
          <li><b>Works offline</b> after the first visit.</li>
          <li><b>Backups.</b> Save one file to move everything to another device.</li>
          <li><b>Light and dark,</b> and a 12 or 24 hour clock.</li>
        </Part>
        <Part id="school" title="Make one for the whole school" lead="For principals. Bring in the spreadsheet or start from nothing, and give every teacher their own day by link." shot={<Shot name="school-board-desktop" alt="One board with a row for every teacher in a K-8 school" />}>
          <li><b>Clashes</b> in the schedule are found for you.</li>
          <li><b>For elementary and middle schools,</b> where a class moves through the day together.</li>
          <li><a href="/master-schedule/">See the master schedule maker</a></li>
        </Part>
      </div>
    </Layout>
  );
}
