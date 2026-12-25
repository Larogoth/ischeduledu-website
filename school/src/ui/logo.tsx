import { CLOCK, DOOR, HANDS, HOUSE, LEAF, POLE, ROOF, SLICE, WINDOWS } from "./schoolhouse";

/** Different from the app's apple, so the two are easy to tell apart on a Home Screen. */
export const SchoolLogo = ({ size = 34 }: { size?: number }) => (
  <svg className="logo" width={size} height={size} viewBox="0 0 512 512" aria-hidden="true">
    <path d={POLE} fill="none" stroke="var(--stem)" strokeWidth="18" strokeLinecap="round" />
    <path d={LEAF} fill="#1E9E5A" />
    <path d={HOUSE} fill="#E5342B" stroke="#E5342B" strokeWidth="22" strokeLinejoin="round" />
    <path d={ROOF} fill="none" stroke="var(--stem)" strokeWidth="36" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx={CLOCK.x} cy={CLOCK.y} r={CLOCK.r} fill="#fff" />
    <path d={SLICE} fill="#FFD02E" />
    <path d={HANDS} fill="none" stroke="#16182B" strokeWidth="21" strokeLinecap="round" strokeLinejoin="round" />
    <path d={DOOR} fill="#fff" />
    {WINDOWS.map((x) => <rect key={x} x={x} y="384" width="52" height="50" rx="10" fill="#FFD02E" />)}
  </svg>
);
