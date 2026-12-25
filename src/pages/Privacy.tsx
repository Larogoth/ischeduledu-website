import { COFFEE_URL } from "../../app/src/coffee";
import { EMAIL } from "../links";
import { Article } from "../ui/Layout";

export default function Privacy() {
  return (
    <Article path="/privacy-policy/" title="Privacy policy" lead="Your schedules stay on your device. There's no account, no advertising, and nothing for sale. Last updated December 2026.">
      <h2>The web app</h2>
      <p>This covers iSchedulEDU at ischeduledu.app/app, in a browser or added to your Home Screen.</p>
      <ul>
        <li><b>Your schedules, calendar and settings</b> are saved in your browser's storage on your device. They aren't sent to us.</li>
        <li><b>No account.</b> The app doesn't ask for your name, email address or school.</li>
        <li><b>No analytics and no ads</b> inside the app.</li>
        <li><b>The camera</b> is used only while you scan a code. Pictures are read on your device and aren't kept or sent.</li>
        <li><b>Notifications</b> are shown only if you allow them.</li>
      </ul>
      <p>To delete everything, go to Settings and press Erase everything, or clear this site's data in your browser. Backups you saved are ordinary files, so delete those yourself.</p>
      <h2>The master schedule maker</h2>
      <p>This covers ischeduledu.app/school. A school's schedule, with its teachers' names, is saved in the browser on the device where it was made. It isn't sent to us, and there's no account, no analytics and no ads. It never asks for students' names. A spreadsheet you bring in is read on your device. To delete it all, open More and press Start over.</p>
      <p>The link for staff holds everyone's schedule: teachers' names, classes, rooms and times. Anyone with the link can read it, so send it the way you'd send the schedule itself.</p>
      <h2>Schedules you share</h2>
      <p>A shared link or code contains the schedule: its name, class names, times and colors. Anyone with the link can read it. When someone opens the link, it goes to the company that hosts this website so the page can load, and it may appear in their server records for a time. We leave the schedule out of our website statistics. Please don't put student names in a schedule.</p>
      <h2>This website</h2>
      <p>The pages outside the app use Google Analytics to count visits and see which pages are useful. Google receives details such as the page, the kind of device and browser, and your approximate location, and uses cookies to do it. You can read <a href="https://policies.google.com/privacy" target="_blank" rel="noopener">Google's privacy policy</a> or <a href="https://tools.google.com/dlpage/gaoptout" target="_blank" rel="noopener">turn Google Analytics off in your browser</a>.</p>
      {COFFEE_URL && <p>If you use the Buy me a coffee button, you go to another company's site, which handles the payment under its own privacy policy. We never see your card details.</p>}
      <h2>The older iPhone and iPad app</h2>
      <p>The iPhone app is no longer in the App Store, but it still works for people who have it. It keeps schedules on the device. It uses Firebase Analytics, a Google service, to collect anonymous usage statistics: which features are used, how long the app is open, crashes, and the device model and system version. That information isn't used for advertising and isn't sold. See <a href="https://firebase.google.com/support/privacy" target="_blank" rel="noopener">Firebase's privacy information</a>.</p>
      <h2>Students</h2>
      <p>iSchedulEDU is made for teachers. It has no student accounts and doesn't ask for any information about students.</p>
      <h2>Changes and questions</h2>
      <p>If this policy changes, the new version will be on this page with a new date. Questions are welcome at <a href={`mailto:${EMAIL}`}>{EMAIL}</a>.</p>
    </Article>
  );
}
