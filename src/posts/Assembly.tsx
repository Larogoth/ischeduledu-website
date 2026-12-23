import { Example, type Fixed } from "../ui/Day";
import { PostPage } from "./PostPage";

const REST: Fixed[] = [["Lunch", "11:45", "12:15"], ["Recess", "12:15", "12:30"]];

export default function Assembly() {
  return (
    <PostPage slug="assembly-interruption-classroom-management" lead="A 45-minute assembly doesn't have to cost one class its whole lesson.">
      <h2>What usually happens</h2>
      <p>The assembly lands on second period, so second period disappears. Next month it lands on second period again, because that's when the gym is free. By spring, one subject is a week behind.</p>
      <h2>What to do about it</h2>
      <p>Treat the assembly like lunch: it has a set time, and the classes share what's left.</p>
      <Example title="Before" start="08:00" end="15:00" fixed={REST} />
      <Example title="With an assembly at 9:00" start="08:00" end="15:00" fixed={[["Assembly", "09:00", "09:45"], ...REST]} />
      <p>Every class still meets. Some are longer than others here, because none of them was split around the assembly or lunch. If you'd rather have exactly equal minutes, let a class split:</p>
      <Example split title="Exactly equal" start="08:00" end="15:00" fixed={[["Assembly", "09:00", "09:45"], ...REST]} />
      <h2>Add walking time</h2>
      <p>Getting thirty students to the gym and back takes longer than the program says. If the assembly is 9:00 to 9:45, put 8:55 to 9:55 in your schedule and nobody has to rush.</p>
      <h2>In iSchedulEDU</h2>
      <p>On Today, press <b>Change today</b>, then <b>Add an assembly or event</b>. The switch <b>Let classes split around lunch</b> covers assemblies as well.</p>
      <p>If you know the date already, go to it with the arrows and change it now. It'll be ready when the day comes.</p>
    </PostPage>
  );
}
