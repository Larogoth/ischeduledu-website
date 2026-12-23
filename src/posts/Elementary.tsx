import { Example, type Fixed } from "../ui/Day";
import { PostPage } from "./PostPage";

const DAY: Fixed[] = [["Morning meeting", "08:00", "08:15"], ["Lunch", "11:15", "11:45"], ["Recess", "11:45", "12:05"], ["Specials", "13:20", "14:05"]];

export default function Elementary() {
  return (
    <PostPage slug="tools-elementary-teacher-last-minute-scheduling" lead="In elementary you have the same students all day. When something takes 30 minutes, nobody else's class absorbs it.">
      <h2>Your day has more fixed points than most</h2>
      <p>Lunch, recess, specials, intervention and dismissal all belong to someone else's schedule. What's left is yours, and it's usually in uneven pieces.</p>
      <Example title="Four subjects around a busy day" classes={4} start="08:00" end="15:00" fixed={DAY} />
      <p>Now school starts an hour late. The specials teacher still expects you at 1:20.</p>
      <Example title="The same day, one hour late" classes={4} start="09:00" end="15:00" from="08:00" fixed={DAY.slice(1)} />
      <h2>What helps</h2>
      <ul>
        <li><b>Something that knows what can't move.</b> Mark specials and lunch as fixed once, and stop working around them in your head.</li>
        <li><b>A clock students can read.</b> Many of yours are still learning to tell time. A shrinking slice of color makes sense to a six-year-old.</li>
        <li><b>A bell for you.</b> It's easy to lose ten minutes in a good read-aloud. A quiet warning five minutes before the end gives you time to wrap up.</li>
        <li><b>A quick way to tell the team.</b> If one person works out the delay schedule, everyone in the grade can use it from a link.</li>
      </ul>
      <h2>Set it up once</h2>
      <p>iSchedulEDU does each of these. Start with <a href="/custom-schedule-guide/">your regular day</a>, then <a href="/blog/weather-delay-schedule-planning/">save a delay schedule or two</a>.</p>
    </PostPage>
  );
}
