import { OpenApp } from "../ui/bits";
import { Layout } from "../ui/Layout";

export default function NotFound() {
  return (
    <Layout path="/404/">
      <div className="wrap lost">
        <h1>This page isn't on the schedule</h1>
        <p className="lead">The address may be wrong, or the page may have moved.</p>
        <div className="buttons"><OpenApp /><a className="btn" href="/">Go to the home page</a><a className="btn" href="/faq/">Questions</a></div>
      </div>
    </Layout>
  );
}
