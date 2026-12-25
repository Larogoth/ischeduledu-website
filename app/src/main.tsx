import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { keepBellsInStep } from "./push";
import { registerWorker } from "./pwa";
import { shortIn, shortLink } from "./engine/online";
import { startRinger } from "./ring";
import { go } from "./router";
import { handOver } from "./screens/Import";
import "./styles.css";

// Something shared to the installed app arrives as ?text=…&url=…
const shared = new URLSearchParams(location.search);
const link = [shared.get("url"), shared.get("text"), shared.get("title")].find((t) => t && /(data|school)=/.test(t));
const short = [...shared.values()].find((t) => /\/s\/?#/.test(t) && shortIn(t));
if (short) {
  history.replaceState(null, "", location.pathname);
  go(`/import?s=${shortLink(shortIn(short)!).split("#")[1]}`);
} else if (link) {
  history.replaceState(null, "", location.pathname);
  go(`/import?${link.slice(link.search(/(data|school)=/))}`);
}

type Launch = { setConsumer(f: (p: { files: { getFile(): Promise<File> }[] }) => void): void };
(window as { launchQueue?: Launch }).launchQueue?.setConsumer(async ({ files }) => {
  if (!files.length) return;
  handOver(await (await files[0].getFile()).text());
  go(`/import?file=${Date.now()}`);
});

createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
startRinger();
keepBellsInStep();
registerWorker();
// Ask the browser not to clear schedules when it's short of space.
navigator.storage?.persist?.().catch(() => {});
