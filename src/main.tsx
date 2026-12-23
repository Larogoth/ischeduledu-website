import "./styles.css";
import { PAGES, pathFor } from "./pages";

const root = document.getElementById("root")!;
const path = pathFor(location.pathname);
const ready = root.dataset.page === path; // already written out by scripts/prerender.mjs
if (!ready || PAGES[path].live) void import("./mount").then((m) => m.mount(root, path, ready));
