import { useEffect, useRef } from "react";
import { hostOf, mainOf } from "../engine/duty";
import { columns, elasticScale } from "../engine/layout";
import { formatDuration, formatRange, formatTime } from "../engine/time";
import type { Block, ISODate, Minutes } from "../engine/types";
import { useData } from "../store";
import { Icon, paper } from "./bits";

export interface Lane {
  iso: ISODate;
  blocks: Block[];
  /** Minutes since midnight, only for the lane that is today. */
  now?: number;
  off?: string;
  head?: React.ReactNode;
}

/** One day or a whole week on the same time axis. */
export function Timeline({ lanes, compact = false, scrollToNow = false }: { lanes: Lane[]; compact?: boolean; scrollToNow?: boolean }) {
  const { clock24 } = useData().settings;
  const line = useRef<HTMLLIElement>(null);
  const all = lanes.flatMap((l) => l.blocks);
  const scrolled = useRef(false);
  useEffect(() => {
    if (!scrollToNow || scrolled.current || !line.current) return;
    scrolled.current = true;
    const r = line.current.getBoundingClientRect();
    if (r.top > innerHeight * 0.8 || r.top < 0) window.scrollBy({ top: r.top - innerHeight * 0.45 });
  });
  if (!all.length) return null;
  const from = Math.max(0, Math.floor((Math.min(...all.map((b) => b.start)) - 5) / 60) * 60);
  const to = Math.min(1440, Math.ceil((Math.max(...all.map((b) => b.end)) + 5) / 60) * 60);
  const scale = elasticScale(all, from, to, compact ? 1.05 : 1.35, compact ? 24 : 40);
  const hours: Minutes[] = [];
  for (let h = from; h <= to; h += 60) hours.push(h);
  // The current time's tag sits in the same column as the hours, so an hour right beside it is left out.
  const now = compact ? undefined : lanes[0].now;
  const hidden = (h: Minutes) => now !== undefined && now >= from && now <= to && Math.abs(scale.y(h) - scale.y(now)) < 20;

  const slim = (b: Block) => scale.y(b.end) - scale.y(b.start) < 52;
  // Across a one-line class the line would strike out its name. The tag and the outline say enough there.
  const tagOnly = (l: Lane) => l.blocks.some((b) => l.now !== undefined && l.now >= b.start && l.now < b.end && slim(b));

  return (
    <div className={`tl${compact ? " compact" : ""}`} style={{ "--lanes": lanes.length } as React.CSSProperties}>
      {lanes.some((l) => l.head) && <div className="tl-heads"><span />{lanes.map((l) => <div key={l.iso}>{l.head}</div>)}</div>}
      <div className="tl-body" style={{ height: scale.height }}>
        {hours.filter((h) => !hidden(h)).map((h) => (
          <div key={h} className="tl-hour" style={{ top: scale.y(h) }}>
            <span>{clock24 ? formatTime(h % 1440, true) : formatTime(h).replace(":00", "")}</span>
          </div>
        ))}
        <div className="tl-lanes">
          {lanes.map((l) => (
            <ol key={l.iso} className={`tl-lane${l.off !== undefined ? " off" : ""}`}>
              {l.off !== undefined && <li className="tl-off">{l.off}</li>}
              {[...columns(mainOf(l.blocks)).map((p) => ({ ...p, duty: false })), ...columns(l.blocks.filter((b) => hostOf(b, l.blocks))).map((p) => ({ ...p, duty: true }))].map(({ block: b, col, cols, duty }) => {
                const top = scale.y(b.start);
                const height = scale.y(b.end) - top;
                // A duty sits on the right half of its class. Where, exactly, is in the stylesheet.
                const place: object = duty ? { "--col": col, "--cols": cols, top: top + 5, height: height - 12 } : { top, height: height - 2, left: `${(col / cols) * 100}%`, width: `calc(${100 / cols}% - 3px)` };
                const state = l.now === undefined ? "" : l.now >= b.end ? " past" : l.now >= b.start ? " live" : "";
                return (
                  <li key={b.id} className={`tl-block${state}${slim(b) ? " slim" : ""}${duty ? " duty" : l.blocks.some((d) => hostOf(d, l.blocks) === b) ? " host" : ""}`}
                    style={{ ...paper(b.color), "--paper": b.color, ...place } as React.CSSProperties}
                    title={`${b.name}, ${formatRange(b.start, b.end, clock24)}`}>
                    <b>{b.name}</b>
                    <span>{compact ? `${formatTime(b.start, clock24, false)} – ${formatTime(b.end, clock24, false)}` : formatRange(b.start, b.end, clock24)}</span>
                    {!compact && <em>{formatDuration(b.end - b.start)}</em>}
                    {!compact && !b.alert && <Icon name="bellOff" size={16} />}
                  </li>
                );
              })}
              {l.now !== undefined && l.now >= from && l.now <= to && (
                <li className={`tl-now${tagOnly(l) ? " tag" : ""}`} ref={line} aria-hidden="true" style={{ top: scale.y(l.now) }}><span>{formatTime(Math.floor(l.now), clock24, false)}</span></li>
              )}
            </ol>
          ))}
        </div>
      </div>
    </div>
  );
}
