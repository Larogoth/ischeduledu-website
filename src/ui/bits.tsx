import type { ReactNode } from "react";
import { COFFEE_URL } from "../../app/src/coffee";
import { APP } from "../links";

export const OpenApp = ({ children = "Open the app", to = "" }: { children?: ReactNode; to?: string }) => (
  <a className="btn primary" href={APP + to}>{children}</a>
);

/** Hidden if app/src/coffee.ts has no link. */
export const CoffeeButton = () => COFFEE_URL ? (
  <a className="btn" href={COFFEE_URL} target="_blank" rel="noopener">
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 9h11v6a4.5 4.5 0 0 1-4.500 4.500h-2A4.500 4.500 0 0 1 5 15ZM16 10.500h1.500a2.500 2.500 0 0 1 0 5H16M8.500 3.500v2.500M12.500 3.500v2.500" />
    </svg>
    Buy me a coffee
  </a>
) : null;

const SIZES = {
  "today-desktop": [1600, 1000], "board-desktop": [1600, 900], "calendar-desktop": [1600, 1000], "week-desktop": [1600, 1000],
  "build-desktop": [1600, 1200], "editor-desktop": [1600, 1000], "change-dialog": [1600, 1280], "change-dialog-assembly": [1600, 1280],
  "today-phone": [780, 1688], "change-phone": [780, 1688], "share-phone": [780, 1688], "shared-phone": [780, 1688],
  "school-board-desktop": [1600, 1200], "school-move-desktop": [1600, 1200], "school-guide-desktop": [1600, 1000], "school-now-desktop": [1600, 1000], "school-sheet-desktop": [1600, 1200], "school-staff-phone": [780, 1688],
} as const;
export type ShotName = keyof typeof SIZES;

/** A picture of the app. scripts/shots.mjs takes them all; raise the number there and here when they change. */
export function Shot({ name, alt, eager, className = "" }: { name: ShotName; alt: string; eager?: boolean; className?: string }) {
  const [w, h] = SIZES[name];
  const wide = w === 1600, v = name.startsWith("school-") ? "v2" : "v1";
  return (
    <img className={`shot ${name.endsWith("-phone") ? "phone" : "wide"} ${className}`} src={`/shots/${name}-${v}.webp`} alt={alt}
      srcSet={wide ? `/shots/${name}-small-${v}.webp 800w, /shots/${name}-${v}.webp 1600w` : undefined} sizes={wide ? `(max-width: 860px) 92vw, ${name === "board-desktop" ? 980 : 760}px` : undefined}
      width={w} height={h} loading={eager ? "eager" : "lazy"} decoding="async" />
  );
}

export const Questions = ({ list }: { list: [string, ReactNode][] }) => (
  <div className="questions">
    {list.map(([q, a]) => <details key={q}><summary>{q}</summary><div>{typeof a === "string" ? <p>{a}</p> : a}</div></details>)}
  </div>
);
