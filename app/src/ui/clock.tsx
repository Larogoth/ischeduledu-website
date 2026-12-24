import { memo, useId } from "react";
import { APPLE, CENTER, hand, slicePath } from "./apple";

const at = (deg: number, r: number) => {
  const a = (deg * Math.PI) / 180;
  return `${(200 + r * Math.sin(a)).toFixed(2)} ${(200 - r * Math.cos(a)).toFixed(2)}`;
};

const ring = (a: number, b: number) =>
  b - a > 359 ? `M${at(0, 169)}A169 169 0 1 1 ${at(180, 169)}A169 169 0 1 1 ${at(0, 169)}` : `M${at(a, 169)}A169 169 0 ${b - a > 180 ? 1 : 0} 1 ${at(b, 169)}`;

const Face = memo(function Face({ numbers }: { numbers: boolean }) {
  return (
    <>
      {Array.from({ length: 60 }, (_, i) => (
        <path key={i} d={`M${at(i * 6, 150)}L${at(i * 6, i % 5 ? 144 : 136)}`} stroke="#16182B" strokeWidth={i % 5 ? 2 : 5} strokeLinecap="round" />
      ))}
      {numbers && Array.from({ length: 12 }, (_, i) => {
        const [x, y] = at((i + 1) * 30, 112).split(" ").map(Number);
        return <text key={i} x={x} y={y + 11} textAnchor="middle" fontSize="30" fontWeight="700" fill="#16182B">{i + 1}</text>;
      })}
    </>
  );
});

/**
 * A classroom wall clock dressed as the logo. The coloured slice runs from the minute hand to the
 * minute the class ends, so students can see how long is left without reading a number.
 */
export function AppleClock({ now, until, color, numbers = true, seconds = true, duty }: {
  /** Something shorter going on during the class: a band around the rim until it ends. */
  duty?: { end: number; color: string };
  now: Date; until: number | null; color: string; numbers?: boolean; seconds?: boolean;
}) {
  const s = now.getSeconds();
  const m = now.getMinutes() + s / 60;
  const h = (now.getHours() % 12) + m / 60;
  const left = until === null ? 0 : until - (now.getHours() * 60 + m);
  const from = m * 6;
  const sweep = Math.min(left, 60) * 6;
  const band = duty ? Math.min(duty.end - (now.getHours() * 60 + m), 60) * 6 : 0;
  return (
    <svg className="clock" viewBox="0 0 400 400" role="img" aria-label={now.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}>
      <path d="M200 26C198 14 204 4 216 0" stroke="var(--stem)" strokeWidth="11" strokeLinecap="round" fill="none" transform="translate(0 8)" />
      <path d="M192 26C164 28 144 16 138-8C168-10 188 2 192 26Z" fill="#1E9E5A" transform="translate(0 10)" />
      <circle cx="200" cy="206" r="183" fill="#fff" />
      <circle cx="200" cy="206" r="178" fill="#E5342B" />
      <g transform="translate(0 6)">
        <circle cx="200" cy="200" r="160" fill="#fff" />
        {sweep > 0 && (sweep >= 359.9
          ? <circle cx="200" cy="200" r="154" fill={color} />
          : <path d={`M200 200L${at(from, 154)}A154 154 0 ${sweep > 180 ? 1 : 0} 1 ${at(from + sweep, 154)}Z`} fill={color} />)}
        <Face numbers={numbers} />
        {duty && band > 0 && <g fill="none"><path d={ring(from, from + band)} stroke="#16182B" strokeWidth="25" /><path d={ring(from + Math.min(0.9, band / 3), from + band - Math.min(0.9, band / 3))} stroke={duty.color} strokeWidth="19" /></g>}
        <g stroke="#16182B" strokeLinecap="round">
          <path d={`M200 200L${at(h * 30, 78)}`} strokeWidth="13" />
          <path d={`M200 200L${at(from, 126)}`} strokeWidth="9" />
        </g>
        {seconds && <path d={`M${at(s * 6 + 180, 30)}L${at(s * 6, 138)}`} stroke="#E5342B" strokeWidth="4" strokeLinecap="round" />}
        <circle cx="200" cy="200" r="11" fill={seconds ? "#E5342B" : "#16182B"} />
      </g>
    </svg>
  );
}

/** The logo. It never moves: at this size, live hands are hard to tell from the mark itself. */
export function Logo({ size = 34 }: { size?: number }) {
  const clip = useId();
  return (
    <svg className="logo" width={size} height={size} viewBox="0 0 512 512" aria-hidden="true">
      <clipPath id={clip}><path d={APPLE} /></clipPath>
      <path d="M258 172C254 138 262 104 288 82" fill="none" stroke="var(--stem)" strokeWidth="22" strokeLinecap="round" />
      <path d="M248 118C196 122 158 96 150 44C204 38 244 66 248 118Z" fill="#1E9E5A" />
      <path d={APPLE} fill="#E5342B" />
      <path clipPath={`url(#${clip})`} d={slicePath(0, 120)} fill="#FFD02E" />
      <path d={`M${hand(0, 112)}L${CENTER.join(" ")}L${hand(120, 84)}`} fill="none" stroke="#fff" strokeWidth="30" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={CENTER[0]} cy={CENTER[1]} r="25" fill="#fff" />
    </svg>
  );
}
