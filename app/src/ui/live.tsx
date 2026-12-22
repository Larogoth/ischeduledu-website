import { useEffect, useRef } from "react";
import { planFor } from "../engine/resolve";
import { formatDuration, isoOf, minutesNow } from "../engine/time";
import { describeNow } from "../screens/Today";
import { useData } from "../store";
import { useNow } from "./bits";
import { Logo } from "./clock";

/** The logo as a working clock: its slice is what's left of the class. With no class on, it's the plain logo. */
function useSlice() {
  const data = useData();
  const now = useNow();
  const n = describeNow(data, planFor(data, isoOf(now)), now);
  const left = n.kicker === "Now" && n.until !== null ? n.until - minutesNow(now) : null;
  // Once a minute is plenty for a small picture.
  const from = now.getMinutes() * 6;
  const slice = left === null ? {} : { from, to: from + Math.min(60, Math.ceil(left)) * 6, color: n.color };
  return { slice, left, name: n.name };
}

export const LiveLogo = () => <Logo {...useSlice().slice} />;

/** Puts the same picture on the browser tab, with the time left in its title. */
export function LiveTab() {
  const { slice, left, name } = useSlice();
  const box = useRef<HTMLDivElement>(null);
  const title = left === null ? "iSchedulEDU" : `${formatDuration(Math.max(1, Math.ceil(left)))} left · ${name}`;
  const key = JSON.stringify(slice);
  useEffect(() => { document.title = title; }, [title]);
  useEffect(() => {
    // Safari on an iPad showed a letter in place of the changing icon, so leave it the plain file there.
    if (/^((?!chrom|android|crios|fxios).)*safari/i.test(navigator.userAgent)) return;
    const svg = box.current!.innerHTML.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"');
    const icon = document.querySelector<HTMLLinkElement>('link[rel=icon][type="image/svg+xml"]');
    if (icon) icon.href = `data:image/svg+xml,${encodeURIComponent(svg)}`;
  }, [key]);
  return <div hidden ref={box}><Logo {...slice} stem="#16182B" tile /></div>;
}
