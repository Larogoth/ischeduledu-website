import { Example } from "../ui/Day";
import { PostPage } from "./PostPage";

export default function Replan() {
  return (
    <PostPage slug="instantly-replan-school-day-teacher" lead="It's four steps on paper. Knowing them helps even if you let an app do the work.">
      <h2>The arithmetic</h2>
      <ol className="steps">
        <li><b>Count the minutes in the day.</b> 10:00 to 3:00 is 300.</li>
        <li><b>Take out what can't move.</b> Lunch is 30 and recess is 15, which leaves 255.</li>
        <li><b>Divide by your classes.</b> With five, that's 51 minutes each.</li>
        <li><b>Lay them out around lunch.</b> This is the part that goes wrong.</li>
      </ol>
      <p>Lunch at 11:45 leaves 105 minutes before it and 150 after. Two 51-minute classes fit in the morning with three minutes over, so you round, and round again, until it adds up:</p>
      <Example title="Two-hour delay" start="10:00" end="15:00" fixed={[["Lunch", "11:45", "12:15"], ["Recess", "12:15", "12:30"]]} />
      <h2>Rules of thumb</h2>
      <ul>
        <li><b>Keep the usual order.</b> Students handle shorter classes better than shuffled ones.</li>
        <li><b>Under 25 minutes, combine.</b> Two short classes back to back are often worse than one real one.</li>
        <li><b>Protect lunch.</b> The cafeteria is running everyone's schedule, not just yours.</li>
        <li><b>Post it.</b> A schedule only you know about gets you asked the time all day.</li>
      </ul>
      <h2>The faster way</h2>
      <p>iSchedulEDU does all four steps when you press <b>Change today</b>. You say what changed, it lays out the classes, and the bells and classroom display follow. You can <a href="/#try">try it on the home page</a> without opening the app.</p>
    </PostPage>
  );
}
