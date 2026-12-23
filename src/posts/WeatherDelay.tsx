import { Example, type Fixed } from "../ui/Day";
import { PostPage } from "./PostPage";

const REST: Fixed[] = [["Lunch", "11:45", "12:15"], ["Recess", "12:15", "12:30"]];

export default function WeatherDelay() {
  return (
    <PostPage slug="weather-delay-schedule-planning" lead="The call comes before sunrise. If the schedule already exists, all you have to do is pick it.">
      <h2>Four schedules to save now</h2>
      <p>These examples use an 8:00 to 3:00 day with lunch at 11:45. Yours will have its own times.</p>
      <Example title="One-hour delay" start="09:00" end="15:00" from="08:00" fixed={REST} />
      <Example title="Two-hour delay" start="10:00" end="15:00" from="08:00" fixed={REST} />
      <Example title="Out one hour early" start="08:00" end="14:00" to="15:00" fixed={REST} />
      <Example title="Out at 12:30, early lunch" start="08:00" end="12:30" to="15:00" fixed={[["Lunch", "11:15", "11:45"]]} />
      <h2>Ask the office first</h2>
      <ul>
        <li>Does lunch move on a two-hour delay, or stay put?</li>
        <li>Do specials still meet, or are they dropped?</li>
        <li>Is breakfast served, and does it come out of first period?</li>
        <li>On A/B days, does a closed day use up its letter?</li>
      </ul>
      <p>The answers change the schedule more than the arithmetic does.</p>
      <h2>Save them</h2>
      <p>In iSchedulEDU, go to <b>Schedules</b>, press <b>New schedule</b> and choose <b>Make equal classes</b>. Set the shorter hours, name it, leave the weekdays unselected and save.</p>
      <h2>On the morning</h2>
      <p>Open Today, press <b>Change today</b>, choose <b>Another schedule</b> and pick the one you need. If you didn't save one, the <b>2 hours late</b> button works out the times on the spot.</p>
      <p>If you already know about tomorrow, use the arrows to go to that date and change it the night before.</p>
    </PostPage>
  );
}
