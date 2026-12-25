import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { formatTime, inputTime, parseTime } from "../engine/time";
import { PALETTE, type Block, type Minutes, type Schedule } from "../engine/types";
import { inOrder, isDuty, mainOf } from "../engine/duty";
import { useData } from "../store";
import { COFFEE_URL } from "../coffee";

const PATHS = {
  today: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 7v5l3.5 2",
  calendar: "M4 6.5A1.5 1.5 0 0 1 5.5 5h13A1.5 1.5 0 0 1 20 6.5v12a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5ZM4 10h16M8 3v4M16 3v4",
  list: "M4 6h3v3H4ZM4 15h3v3H4ZM11 7.5h9M11 16.5h9",
  gear: "M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4ZM12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M18.4 5.6l-1.8 1.8M7.4 16.6l-1.8 1.8",
  plus: "M12 5v14M5 12h14", x: "M6 6l12 12M18 6 6 18", check: "M5 12.5l4.5 4.5L19 7.5",
  left: "M14.5 6l-6 6 6 6", right: "M9.5 6l6 6-6 6", down: "M6 9.5l6 6 6-6",
  share: "M12 15V4M8 7.5 12 4l4 3.5M6 11.5v7A1.5 1.5 0 0 0 7.5 20h9a1.5 1.5 0 0 0 1.5-1.5v-7",
  print: "M7 9V4h10v5M7 17H5.5A1.5 1.5 0 0 1 4 15.500v-5A1.5 1.5 0 0 1 5.500 9h13a1.500 1.500 0 0 1 1.500 1.500v5a1.500 1.500 0 0 1-1.500 1.500H17M7 14h10v6H7Z",
  copy: "M9 9h10v11H9ZM15 9V4H5v11h4", trash: "M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13",
  bell: "M6 16.500V11a6 6 0 1 1 12 0v5.500l1.500 1.500h-15ZM10 20.500h4", bellOff: "M8 6.500A6 6 0 0 1 18 11v4M6 10.500v6L4.500 18H17M10 20.500h4M4 4l16 16",
  pin: "M9 4h6l-.7 6 3.200 3.500h-11L9.700 10ZM12 13.500V20", search: "M10.500 17a6.500 6.500 0 1 0 0-13 6.500 6.500 0 0 0 0 13ZM15.300 15.300 20 20",
  board: "M3 5h18v11H3ZM12 16v4M8 20h8", pencil: "M5 19l1-4L16 5l3 3L9 18Z", camera: "M4 8h3.500L9 5.500h6L16.500 8H20v11H4ZM12 16.500a3.200 3.200 0 1 0 0-6.400 3.200 3.200 0 0 0 0 6.400Z",
  down2: "M12 4v11M8 11.500l4 3.500 4-3.500M5 19.500h14", swap: "M5 9h13l-3.500-3.500M19 15H6l3.500 3.500", warn: "M12 4 3 19.500h18ZM12 10v4.500M12 17v.2",
  help: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM9.500 9.700a2.500 2.500 0 1 1 3.600 2.300c-.8.400-1.100.9-1.100 1.700M12 16.700v.2", link: "M10 14a4 4 0 0 0 6 .4l3-3a4 4 0 0 0-5.700-5.700L12 7M14 10a4 4 0 0 0-6-.4l-3 3a4 4 0 0 0 5.700 5.700L12 17",
  people: "M9 11.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7ZM3 19.500c0-3 2.700-5 6-5s6 2 6 5M15.500 5a3.300 3.300 0 0 1 0 6.200M17.500 14.800c2.200.600 3.500 2.300 3.500 4.700",
  grid: "M4 5h16v14H4ZM4 10h16M4 14.500h16M10 5v14M15 10v9", undo: "M9 5 4.500 9.500 9 14M5 9.500h9a5 5 0 0 1 0 10h-3", lock: "M6 11h12v9H6ZM8.500 11V8a3.500 3.500 0 0 1 7 0v3",
  cup: "M5 9h11v6a4.500 4.500 0 0 1-4.500 4.500h-2A4.500 4.500 0 0 1 5 15ZM16 10.500h1.500a2.500 2.500 0 0 1 0 5H16M8.500 3.500v2.500M12.500 3.500v2.500",
} as const;
export type IconName = keyof typeof PATHS;
export const Icon = ({ name, size = 22 }: { name: IconName; size?: number }) => (
  <svg className="icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={PATHS[name]} /></svg>
);

/** Navy on light colours, white on dark ones, whichever reads better. */
export function inkOn(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.2 ? "#16182B" : "#FFFFFF";
}
export const paper = (hex: string) => ({ background: hex, color: inkOn(hex) });

export function useNow(): Date {
  const [now, set] = useState(() => new Date());
  useEffect(() => {
    let t = 0;
    const tick = () => { set(new Date()); t = window.setTimeout(tick, 1000 - (Date.now() % 1000) + 5); };
    tick();
    const wake = () => document.visibilityState === "visible" && set(new Date());
    document.addEventListener("visibilitychange", wake);
    return () => { clearTimeout(t); document.removeEventListener("visibilitychange", wake); };
  }, []);
  return now;
}

export function Switch({ on, onChange, label, note }: { on: boolean; onChange: (v: boolean) => void; label: string; note?: string }) {
  return (
    <label className="switch-row">
      <span><b>{label}</b>{note && <small>{note}</small>}</span>
      <input type="checkbox" role="switch" checked={on} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}

export function Choice<T extends string | number | boolean>({ value, options, onChange, label }: {
  value: T; options: [T, string][]; onChange: (v: T) => void; label: string;
}) {
  const name = useId();
  return (
    <div className="choice" role="radiogroup" aria-label={label}>
      {options.map(([v, text]) => (
        <label key={String(v)} className={v === value ? "on" : ""}>
          <input type="radio" name={name} checked={v === value} onChange={() => onChange(v)} />{text}
        </label>
      ))}
    </div>
  );
}

export function Field({ label, note, children, group = false }: { label: string; note?: string; children: ReactNode; group?: boolean }) {
  // A label may only name one control, so sets of buttons go in a plain box.
  const Box = group ? "div" : "label";
  return <Box className="field"><span>{label}</span>{children}{note && <small>{note}</small>}</Box>;
}

export function TimeInput({ value, onChange, onDone, label, bad }: {
  value: Minutes; onChange: (m: Minutes) => void; onDone?: (before: Minutes, after: Minutes) => void; label: string; bad?: boolean;
}) {
  const [text, setText] = useState(inputTime(value));
  const at = useRef(value);
  useEffect(() => setText(inputTime(value)), [value]);
  return (
    <input type="time" className={`time${bad ? " bad" : ""}`} aria-label={label} aria-invalid={bad || undefined} value={text}
      onFocus={() => (at.current = value)}
      onChange={(e) => {
        setText(e.target.value);
        const m = parseTime(e.target.value);
        if (m !== null) onChange(m);
      }}
      onBlur={() => {
        setText(inputTime(value)); // a half-cleared field goes back to the last real time
        if (at.current !== value) onDone?.(at.current, value);
        at.current = value;
      }} />
  );
}

export function ColorPick({ value, onChange, name }: { value: string; onChange: (hex: string) => void; name: string }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const off = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", off);
    document.addEventListener("keydown", off);
    return () => { document.removeEventListener("pointerdown", off); document.removeEventListener("keydown", off); };
  }, [open]);
  return (
    <div className="color" ref={box}>
      <button type="button" className="swatch" style={{ background: value }} aria-label={`Color of ${name}`} aria-expanded={open} onClick={() => setOpen(!open)} />
      {open && (
        <div className="color-pop">
          {PALETTE.map((p) => (
            <button type="button" key={p.hex} className="swatch" style={{ background: p.hex }} aria-label={p.name}
              aria-pressed={p.hex === value} onClick={() => { onChange(p.hex); setOpen(false); }} />
          ))}
          <label className="swatch custom" title="Any color">
            <input type="color" value={value} aria-label="Any other color" onChange={(e) => onChange(e.target.value.toUpperCase())} />
          </label>
        </div>
      )}
    </div>
  );
}

/** The whole day in one line, to scale. */
export function Strip({ blocks }: { blocks: Block[] }) {
  if (!blocks.length) return <div className="strip empty" />;
  const a = Math.min(...blocks.map((b) => b.start));
  const z = Math.max(...blocks.map((b) => b.end));
  return (
    <div className="strip" aria-hidden="true">
      {inOrder(blocks).map((b) => (
        <i key={b.id} className={isDuty(b, blocks) ? "duty" : undefined} style={{ left: `${((b.start - a) / (z - a)) * 100}%`, width: `calc(${((b.end - b.start) / (z - a)) * 100}% - 2px)`, background: b.color }} />
      ))}
    </div>
  );
}

export function SchedulePick({ value, onChange, label, none, omit }: {
  value: string | null; onChange: (id: string | null) => void; label: string; none: string; omit?: string;
}) {
  const { schedules } = useData();
  return (
    <select aria-label={label} value={value ?? ""} onChange={(e) => onChange(e.target.value || null)}>
      <option value="">{none}</option>
      {schedules.filter((s) => s.id !== omit).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
    </select>
  );
}

export function hoursOf(s: Pick<Schedule, "blocks">, h24: boolean): string {
  if (!s.blocks.length) return "No classes yet";
  const main = mainOf(s.blocks);
  return `${formatTime(Math.min(...main.map((b) => b.start)), h24)} – ${formatTime(Math.max(...main.map((b) => b.end)), h24)}`;
}
export function countOf(blocks: Block[]): string {
  const duties = blocks.filter((b) => isDuty(b, blocks)).length;
  return `${plural(blocks.length - duties, "class", "classes")}${duties ? ` and ${plural(duties, "duty", "duties")}` : ""}`;
}
export const plural = (n: number, one: string, many = one + "s") => `${n} ${n === 1 ? one : many}`;

/** Only for Settings and Help. Students see Today and the classroom display, so it never goes there. */
export const Coffee = () => COFFEE_URL ? (
  <section className="card stack">
    <h2>Say thanks</h2>
    <p>iSchedulEDU is free, and one teacher makes it. If it saved you some time, you can buy me a coffee. Nothing is locked if you don't.</p>
    <a className="btn" href={COFFEE_URL} target="_blank" rel="noopener"><Icon name="cup" />Buy me a coffee</a>
  </section>
) : null;
