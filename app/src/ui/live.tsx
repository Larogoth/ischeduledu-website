import { useEffect } from "react";
import { planFor } from "../engine/resolve";
import { formatDuration, isoOf, minutesNow } from "../engine/time";
import { describeNow } from "../screens/Today";
import { useData } from "../store";
import { useNow } from "./bits";

/** The class that's on and the time left in it, or null when there isn't one. */
function useClassNow(students = false) {
  const data = useData();
  const now = useNow();
  const n = describeNow(data, planFor(data, isoOf(now)), now, students);
  if (n.kicker !== "Now" || n.until === null) return null;
  return { name: n.name, color: n.color, left: `${formatDuration(Math.max(1, Math.ceil(n.until - minutesNow(now))))} left` };
}

/** Keeps the time left in view, in words, on the pages that don't show the big clock. */
export function NavNow() {
  const c = useClassNow();
  if (!c) return null;
  return <a className="nav-now" href="#/today"><i className="dot" style={{ background: c.color }} /><b>{c.name}</b><span>{c.left}</span></a>;
}

/** Puts the time left in the browser tab's title. */
export function LiveTitle({ students }: { students: boolean }) {
  const c = useClassNow(students);
  const title = c ? `${c.left} · ${c.name}` : "iSchedulEDU";
  useEffect(() => { document.title = title; }, [title]);
  return null;
}
