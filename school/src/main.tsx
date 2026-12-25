import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { registerWorker } from "../../app/src/pwa";
import { App } from "./App";
import "../../app/src/styles.css";
import "./styles.css";

createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
registerWorker();
// Ask the browser not to clear the school when it's short of space.
navigator.storage?.persist?.().catch(() => {});
