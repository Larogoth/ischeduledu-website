import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from "react";
import { go } from "../../app/src/router";
import { pileUp, type Over } from "./engine/pile";

/**
 * The guide and Right now leave what's underneath as it was, down to what was pasted or picked, so pressing
 * the same button again goes right back to it.
 */
export function useOver(route: string) {
  // visit goes up when a step's own button leads to a page, so that page starts fresh.
  const [at, setAt] = useState(() => ({ route, pile: pileUp(["/start"], route), visit: 0, fresh: false, back: false }));
  if (route !== at.route) {
    const pile = pileUp(at.pile, route);
    setAt({ route, pile, visit: at.visit + (at.fresh ? 1 : 0), fresh: false, back: !at.fresh && at.pile.includes(pile[pile.length - 1]) });
  }
  const top = at.pile[at.pile.length - 1];
  const place = useRef({ top, y: {} as Record<string, number> }).current;
  useLayoutEffect(() => {
    place.top = top;
    if (at.back) window.scrollTo(0, place.y[top] ?? 0);
    else place.y[top] = window.scrollY;
  }, [top, at.back, place]);
  useEffect(() => {
    const f = () => { place.y[place.top] = window.scrollY; };
    window.addEventListener("scroll", f, { passive: true });
    return () => window.removeEventListener("scroll", f);
  }, [place]);
  return {
    top, pile: at.pile, visit: at.visit,
    startFresh: () => setAt((x) => ({ ...x, fresh: true })),
    press: (to: Over) => (e: MouseEvent) => {
      if (top !== to || e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      if (e.detail < 2) go(at.pile[at.pile.length - 2]); // not the second half of a double-click
    },
  };
}
