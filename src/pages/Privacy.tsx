import { COFFEE_URL } from "../../app/src/coffee";
import { EMAIL } from "../links";
import { Article } from "../ui/Layout";

export default function Privacy() {
  return (
    <Article path="/privacy-policy/" title="Privacy policy" lead="Your schedules stay on your device unless you share them. There's no account, no advertising, and nothing for sale. Last updated December 2026.">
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
      <p>This covers ischeduledu.app/school. There's no account, no analytics and no ads, and it never asks for students' names.</p>
      <ul>
        <li><b>The school's schedule,</b> with its teachers' names, is saved in the browser on the device where it was made. A spreadsheet you bring in is read on your device. Neither is sent to us.</li>
        <li><b>A short link for staff</b> is the one thing that puts a copy online, and only when someone presses Make a short link or updates it. The next section says how that works.</li>
        <li><b>The long link and a copy for a helper</b> have the schedule inside the link itself, in a part that browsers don't send to us. Nothing is kept online.</li>
        <li><b>To delete it from your device,</b> open More and press Start over. If you made a short link, turn that off first.</li>
      </ul>
      <h3>The short link for staff</h3>
      <ul>
        <li><b>What's in the copy:</b> the school's name, and each teacher's name, classes, duties and times, with any delays or other special days. If the schedule uses A and B days, it has the first and last day of school too.</li>
        <li><b>Who can read it:</b> anyone with the link, so share it the way you'd share the schedule itself. It's encrypted on your device before it's sent. The key is made from the code at the end of the link, and that code is never sent to us, so we can't read the copy.</li>
        <li><b>What's kept with it:</b> the month it was last opened or updated, and a scrambled password that lets only the device that made the link change it. We don't keep a list of who opened it.</li>
        <li><b>Where it's kept:</b> with Netlify, the company that hosts this website. Its server records may show visitors' IP addresses for a time.</li>
        <li><b>How long:</b> until you turn the link off in Hand out, which deletes the copy. If nobody opens or updates it for a year, it's deleted within about a month after that.</li>
      </ul>
      <p>Teachers who added their schedule keep it on their own devices after the link is turned off. A backup file from the schedule maker can also change the link or turn it off, so keep that file private.</p>
      <h2>Schedules you share</h2>
      <p>A shared link or code contains the schedule: its name, class names, times and colors. Anyone with the link can read it. When someone opens the link, it goes to the company that hosts this website so the page can load, and it may appear in their server records for a time. We leave the schedule out of our website statistics. Please don't put student names in a schedule.</p>
      <h2>This website</h2>
      <p>The pages outside the app use Google Analytics to count visits and see which pages are useful. Google receives details such as the page, the kind of device and browser, and your approximate location, and uses cookies to do it. You can read <a href="https://policies.google.com/privacy" target="_blank" rel="noopener">Google's privacy policy</a> or <a href="https://tools.google.com/dlpage/gaoptout" target="_blank" rel="noopener">turn Google Analytics off in your browser</a>.</p>
      <p>The home page shows a badge from PeerPush, a site that lists apps. The picture comes from PeerPush, so its server sees your IP address and your kind of browser when the badge loads.</p>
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
