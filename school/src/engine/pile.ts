/** These open over the page someone is on. */
export type Over = "/guide" | "/now";
const over = (route: string) => route.match(/^\/(guide|now)\b/)?.[0] as Over | undefined;

/** The page someone is on, then whatever is open over it. Opening one that's already there goes back down to it. */
export function pileUp(pile: string[], route: string) {
  const x = over(route), i = x ? pile.indexOf(x) : -1;
  return !x ? [route] : i > 0 ? pile.slice(0, i + 1) : [...pile, x];
}
