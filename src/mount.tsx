import { createRoot, hydrateRoot } from "react-dom/client";
import { PAGES } from "./pages";

export async function mount(root: HTMLElement, path: string, ready: boolean) {
  const { default: Page } = await PAGES[path].load();
  if (ready) return void hydrateRoot(root, <Page />);
  root.textContent = "";
  document.title = PAGES[path].title;
  createRoot(root).render(<Page />);
}
