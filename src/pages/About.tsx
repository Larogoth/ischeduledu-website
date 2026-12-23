import { COFFEE_URL } from "../../app/src/coffee";
import { EMAIL } from "../links";
import { NAME, PHOTO } from "../me";
import { CoffeeButton } from "../ui/bits";
import { Article } from "../ui/Layout";

export default function About() {
  return (
    <Article path="/about/" title={`Hi, I'm ${NAME}`} lead="I'm an elementary math teacher, and I make iSchedulEDU. It started with one grade level's schedule and a lot of last-minute changes." photo={PHOTO && <img className="me" src={PHOTO} width={960} height={1200} alt={NAME} />} next={[["How it works", "/features/"], ["Questions", "/faq/"]]}>
      <h2>How it started</h2>
      <p>As an elementary math teacher, I became the go-to person in my grade level whenever our schedule would deviate from our regular routine. I'd have to work around schedule changes for things like MAP testing, 4-H events, grade-level parties, RTI days, and assemblies.</p>
      <p>I had been wanting to create an app of my own for a while but never could come up with the right idea. One day I got the idea to see if I could automate the process of generating schedules with evenly distributed times and began the journey to what is now iSchedulEDU.</p>
      <h2>From iPhone app to every device</h2>
      <p>The first version came out in June 2024 for iPhone and iPad. That was a good start, but schools run on all kinds of devices. A Chromebook cart, a classroom PC and an Android phone couldn't open it.</p>
      <p>So iSchedulEDU is now a web app. It opens in the browser on any of them, and you can add it to your Home Screen so it feels like any other app. It still makes equal schedules, handles A/B days, shares by link and rings at the end of class. It also gained a classroom display, one-day changes and a week view.</p>
      <p>The iPhone app is no longer in the App Store. If you still have it, you can <a href="/faq/">move your schedules over</a>.</p>
      <h2>If you bought the iPhone app</h2>
      <p>Thank you. You paid for the first version, and that helped it get this far. The web app is free for you like it is for everyone, and you don't owe anything more.</p>
      <h2>What I care about</h2>
      <ul>
        <li><b>Fair time.</b> The class after the assembly shouldn't lose half its lesson.</li>
        <li><b>Speed.</b> You find out about a delay at 6 AM, not during planning time.</li>
        <li><b>Privacy.</b> Your schedules stay on your device.</li>
        <li><b>Free.</b> Teachers buy enough for their classrooms already.</li>
      </ul>
      <h2>Say hello</h2>
      <p>Questions and ideas are welcome. So is the strangest schedule your school has ever sent you. <a href={`mailto:${EMAIL}`}>{EMAIL}</a></p>
      {COFFEE_URL && <><p>And if iSchedulEDU has saved you some mornings, you can buy me a coffee.</p><p><CoffeeButton /></p></>}
    </Article>
  );
}
