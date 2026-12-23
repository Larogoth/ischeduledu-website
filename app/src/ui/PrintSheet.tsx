import { memo, useEffect, useMemo, type ReactNode } from "react";
import { PAGE, drawSheet } from "../engine/sheet";
import type { Schedule } from "../engine/types";

/** The printed page. It stays hidden until the browser prints, and then it is all that shows. */
export const PrintSheet = memo(function PrintSheet({ s, h24, link }: { s: Schedule; h24: boolean; link: string }) {
  const pages = useMemo(() => {
    const out: ReactNode[][] = [];
    drawSheet(s, h24, link, () => {
      let here: ReactNode[] = [];
      out.push(here);
      const id = `cut${out.length}`;
      return {
        shape: (d, { fill = "none", stroke, width }) => { here.push(<path key={here.length} d={d} fill={fill} stroke={stroke} strokeWidth={width} />); },
        inside: (d, draw) => {
          const outer = here;
          here = [];
          draw();
          outer.push(<g key={outer.length}><clipPath id={id}><path d={d} /></clipPath><g clipPath={`url(#${id})`}>{here}</g></g>);
          here = outer;
        },
        text: (x, y, size, str, bold, color) => { here.push(<text key={here.length} x={x} y={y} fontSize={size} fontWeight={bold ? 850 : 500} fill={color}>{str}</text>); },
        link: () => {},
      };
    });
    return out;
  }, [s, h24, link]);
  // A PDF saved from the print window is named after the page, so call it by the schedule's name meanwhile.
  useEffect(() => {
    let was = "";
    const before = () => { was = document.title; document.title = s.name; };
    const after = () => { if (was) document.title = was; };
    addEventListener("beforeprint", before);
    addEventListener("afterprint", after);
    return () => { removeEventListener("beforeprint", before); removeEventListener("afterprint", after); };
  }, [s.name]);
  return (
    <div className="print-sheet" aria-hidden="true">
      {pages.map((page, i) => <svg key={i} viewBox={`0 0 ${PAGE.w} ${PAGE.h}`} strokeLinecap="round" strokeLinejoin="round">{page}</svg>)}
    </div>
  );
});
