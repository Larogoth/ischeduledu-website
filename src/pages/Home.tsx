import { useState, type ReactNode } from "react";
import { COFFEE_URL } from "../../app/src/coffee";
import { CoffeeButton, OpenApp, Questions, Shot } from "../ui/bits";
import { HeroClock } from "../ui/HeroClock";
import { Layout } from "../ui/Layout";
import { TryIt } from "../ui/TryIt";
import type { SampleDay } from "../ui/sampleDay";
import { ANSWERS } from "./Faq";
import { NAME, PHOTO_SMALL } from "../me";

const Hour = ({ at, color, title, children, shot, tall }: { at: string; color: string; title: string; children: ReactNode; shot: ReactNode; tall?: boolean }) => (
  <li className={`hour${tall ? " tall" : ""}`}>
    <time>{at}</time>
    <div className="hour-block" style={{ background: color }}>
      <div className="hour-text"><h3>{title}</h3>{children}</div>
      {shot}
    </div>
  </li>
);

export default function Home() {
  const [day, setDay] = useState<SampleDay>();
  return (
    <Layout path="/">
      <section className="hero">
        <div className="wrap">
          <div className="hero-text">
            <h1>When the day changes, fix the schedule in two minutes.</h1>
            <p>A late start, a fire drill, an assembly nobody mentioned. iSchedulEDU divides the time you have left so every class gets a fair part, then rings when each one ends.</p>
            <div className="buttons"><OpenApp /><a className="btn clear" href="#try">Try it on this page</a></div>
            <p className="small">A free bell schedule maker for teachers. No account. Works on any phone, tablet, Chromebook or computer.</p>
          </div>
          <HeroClock day={day} />
        </div>
      </section>
      <div className="wrap"><TryIt onDay={setDay} /></div>

      <section className="wrap" aria-labelledby="day-title">
        <h2 className="big" id="day-title">One school day, start to finish</h2>
        <ol className="hours">
          <Hour at="6:10 AM" color="#FFD02E" title="The district calls a two-hour delay" shot={<Shot name="change-dialog" alt="Changing one day: two hours late, with the new class times listed beside it" />}>
            <p>Press <b>Change today</b>, then <b>2 hours late</b>. Classes shrink to fit and lunch keeps its time. Tomorrow goes back to normal by itself.</p>
          </Hour>
          <Hour at="8:00 AM" color="#5BB8FF" title="Every class ends on time" shot={<Shot name="today-desktop" alt="Today's schedule beside a clock that counts down the current class" />}>
            <p>Leave it open on your computer or phone. It counts down each class, warns you a few minutes ahead if you like, and rings at the end.</p>
          </Hour>
          <Hour tall at="10:07 AM" color="#FF9A3D" title="Nobody asks how much time is left" shot={<Shot name="board-desktop" alt="The classroom display: a large clock with a colored slice, and 22 minutes left in Reading" />}>
            <p>Put the classroom display on your projector. The colored slice shrinks as the class runs, so even students who can't read a clock yet can see it.</p>
          </Hour>
          <Hour at="1:15 PM" color="#C08BFF" title="You need a sub tomorrow" shot={<Shot name="share-phone" alt="Sharing a schedule as a code to scan, a link or a PDF" />}>
            <p>Send one link, or let them scan a code. The day opens in any browser with nothing to install. You can print it too.</p>
          </Hour>
          <Hour at="2:50 PM" color="#4CC38A" title="Is Monday an A day or a B day?" shot={<Shot name="calendar-desktop" alt="A month of A and B days, with holidays marked off" />}>
            <p>Set the rotation once, from A/B up to eight letters. Mark the holidays and the letters adjust around them.</p>
          </Hour>
        </ol>
      </section>

      <section className="wrap story" aria-labelledby="story-title">
        <h2 className="big" id="story-title">Made by the teacher everyone asked</h2>
        <div>
          <p>When I taught elementary math, I became the go-to person in my grade level whenever our schedule would deviate from our regular routine. I'd have to work around schedule changes for things like MAP testing, 4-H events, grade-level parties, RTI days, and assemblies.</p>
          <p>One day I got the idea to see if I could automate the process of generating schedules with evenly distributed times and began the journey to what is now iSchedulEDU.</p>
          <p>It began as an iPhone and iPad app, which left out anyone with a Chromebook, a PC or an Android phone. Now it's a web app, so it runs on whatever you have.</p>
          <a className="maker" href="/about/">
            {PHOTO_SMALL && <img src={PHOTO_SMALL} width={228} height={285} alt="" loading="lazy" />}
            <span><b>{NAME}</b><u>More about me and iSchedulEDU</u></span>
          </a>
        </div>
      </section>

      <section className="wrap" aria-labelledby="free-title">
        <div className="free">
          <h2 className="big" id="free-title">Free, all of it</h2>
          <div>
            <p>Every feature, on every device you own. There's no account to make, no ads, and nothing locked behind a price.</p>
            <p>Did you buy the iPhone app? Then you've already done your part. Thank you. You helped make this one.</p>
            {COFFEE_URL && <p>If it saved your morning, you can buy me a coffee. It's a thank-you, never a fee.</p>}
            <CoffeeButton />
          </div>
        </div>
      </section>

      <section className="wrap" aria-labelledby="said-title">
        <h2 className="big" id="said-title">What teachers said about the iPhone app</h2>
        <div className="said">
          <blockquote>
            <p>As a teacher, schedule disruptions are inevitable—whether it's an assembly, a special program, or testing, something always seems to throw off our regular routine. I would normally manually adjust our schedule on paper, making sure time was divided equally among four classes. But I can do it much more quickly with the app.</p>
            <footer>Brooke0315w, App Store review</footer>
          </blockquote>
          <div>
            <blockquote><p>The app is so easy to use and so helpful to instantly create abbreviated schedules in a few taps! It would be helpful for all educators!</p><footer>momma30000000, App Store review</footer></blockquote>
            <blockquote><p>This is going to make schedule modifications so easy!</p><footer>Llos123, App Store review</footer></blockquote>
          </div>
        </div>
      </section>

      <section className="wrap ask" aria-labelledby="ask-title">
        <h2 className="big" id="ask-title">Before you try it</h2>
        <div><Questions list={ANSWERS.slice(0, 5)} /><p><a href="/faq/">All questions</a></p></div>
      </section>

      <section className="last"><div className="wrap"><h2 className="big">Set up tomorrow before you go home.</h2><OpenApp /></div></section>
    </Layout>
  );
}
