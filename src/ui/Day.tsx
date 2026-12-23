import type { CSSProperties } from "react";
import { buildDay, type FixedEvent } from "../../app/src/engine/generate";
import { formatRange, parseTime } from "../../app/src/engine/time";
import type { Block } from "../../app/src/engine/types";

export const CLASSES = [
  { name: "Math", color: "#5BB8FF" }, { name: "Reading", color: "#FF9A3D" }, { name: "Science", color: "#4CC38A" }, { name: "Social studies", color: "#C08BFF" },
  { name: "Writing", color: "#FF7B6E" }, { name: "Art", color: "#FF8FC0" }, { name: "Music", color: "#3FC6C9" }, { name: "PE", color: "#8C9BFF" },
];
const COLORS: Record<string, string> = { Lunch: "#FFCF33", Recess: "#A5D64C" };
export type Fixed = [name: string, from: string, to: string];
export const t = (s: string) => parseTime(s)!;
export const fixedEvents = (list: Fixed[]): FixedEvent[] => list.map(([name, a, b]) => ({ id: name, name, start: t(a), end: t(b), color: COLORS[name] ?? "#C3C8D4" }));

/** Lunch and recess on a regular day. */
export const BREAKS: Fixed[] = [["Lunch", "11:45", "12:15"], ["Recess", "12:15", "12:30"]];

/** One school day, drawn to scale: across on a computer, down on a phone. */
export function DayStrip({ blocks, from, to }: { blocks: Block[]; from: number; to: number }) {
  const at = (m: number) => (m - from) / (to - from);
  return (
    <ol className="day">
      {blocks.map((b) => (
        <li key={b.name} className={b.end - b.start < 34 ? "slim" : undefined} style={{ "--a": at(b.start), "--z": at(b.end), background: b.color } as CSSProperties}>
          <div><b>{b.name}</b> <span>{formatRange(b.start, b.end)}</span> <em>{b.end - b.start} min</em></div>
        </li>
      ))}
    </ol>
  );
}

export const evenness = (lengths: number[]) => {
  const lo = Math.min(...lengths), hi = Math.max(...lengths);
  return lo === hi ? `${lo} min each` : `${lo} to ${hi} min each`;
};

/** A worked example. The times come from the app's own scheduler, so they are always right. */
export function Example({ title, start, end, fixed, classes = 5, split = false, from = start, to = end }: {
  title: string; start: string; end: string; fixed: Fixed[]; classes?: number; split?: boolean; from?: string; to?: string;
}) {
  const r = buildDay({ start: t(start), end: t(end), classes: CLASSES.slice(0, classes), fixed: fixedEvents(fixed), passing: 0, split });
  return (
    <figure className="example">
      <figcaption><b>{title}</b> <span>{classes} classes, {evenness(r.lengths)}</span></figcaption>
      <DayStrip blocks={r.blocks} from={t(from)} to={t(to)} />
    </figure>
  );
}
