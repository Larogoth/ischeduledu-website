import { Layout } from "../ui/Layout";
import { POSTS } from "../posts/list";

const HOW: [string, string, string][] = [
  ["Make a schedule", "/custom-schedule-guide/", "Equal classes worked out for you, or your own times."],
  ["Set up a late start, early release or assembly", "/emergency-schedule-guide/", "Change one day, or have a schedule waiting."],
  ["Set up A/B days", "/rotating-schedule-guide/", "Rotations up to eight letters, with holidays."],
  ["Show a countdown on the projector", "/classroom-display/", "A classroom timer that follows your bells."],
  ["Share with a sub, a team or the office", "/shareable-plans/", "Links, codes, paper and PDF."],
  ["Make a master schedule for a whole school", "/master-schedule-guide/", "Eight steps for principals, in the order that works."],
];

export default function Guides() {
  const row = ([title, to, about]: [string, string, string]) => <li key={to}><a href={to}><b>{title}</b><span>{about}</span></a></li>;
  return (
    <Layout path="/blog/">
      <div className="wrap guides">
        <header><h1>Guides</h1><p className="lead">Short ones. You have a class in ten minutes.</p></header>
        <section aria-labelledby="how"><h2 id="how">Step by step</h2><ul>{HOW.map(row)}</ul></section>
        <section aria-labelledby="days"><h2 id="days">For the odd days</h2><ul>{POSTS.map((p) => row([p.title, `/blog/${p.slug}/`, p.about]))}</ul></section>
      </div>
    </Layout>
  );
}
