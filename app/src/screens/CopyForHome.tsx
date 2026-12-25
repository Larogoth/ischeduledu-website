import { isApple, isInstalled } from "../pwa";
import { copyText } from "../ui/files";

/** On iPhone and iPad a link opens in the browser, never in the app on the Home Screen. */
export const CopyForHome = ({ link = location.href }: { link?: string }) => isApple() && !isInstalled() ? (
  <p className="dim">Using iSchedulEDU from your Home Screen? It keeps its own schedules. <button className="linkish" onClick={() => copyText(link, "Link")}>Copy this link</button> and paste it into Import there.</p>
) : null;
