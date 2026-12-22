import { useEffect, useRef, useSyncExternalStore, type ReactNode } from "react";
import { Icon } from "./bits";

/** A real <dialog>: keyboard focus stays inside and Esc closes it. */
export function Sheet({ title, onClose, children, foot, wide }: {
  title: string; onClose: () => void; children: ReactNode; foot?: ReactNode; wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    if (!d.open) d.showModal();
    document.documentElement.classList.add("locked");
    return () => { d.close(); document.documentElement.classList.toggle("locked", !!document.querySelector("dialog[open]")); };
  }, []);
  return (
    <dialog ref={ref} className={`sheet${wide ? " wide" : ""}`} aria-label={title}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onMouseDown={(e) => e.target === ref.current && onClose()}>
      <div className="sheet-in">
        <header className="sheet-head">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><Icon name="x" /></button>
        </header>
        <div className="sheet-body">{children}</div>
        {foot && <footer className="sheet-foot">{foot}</footer>}
      </div>
    </dialog>
  );
}

interface Question { title: string; body?: string; yes: string; no?: string; danger?: boolean }
let open: (Question & { done: (v: boolean) => void }) | null = null;
const listeners = new Set<() => void>();
const set = (q: typeof open) => { open = q; listeners.forEach((f) => f()); };

export const ask = (q: Question) =>
  new Promise<boolean>((resolve) => { open?.done(false); set({ ...q, done: (v) => { set(null); resolve(v); } }); });

export function AskHost() {
  const q = useSyncExternalStore((f) => (listeners.add(f), () => void listeners.delete(f)), () => open);
  if (!q) return null;
  return (
    <Sheet key={q.title} title={q.title} onClose={() => q.done(false)} foot={<>
      <button className="btn" onClick={() => q.done(false)}>{q.no ?? "Cancel"}</button>
      <button className={`btn ${q.danger ? "danger" : "primary"}`} onClick={() => q.done(true)}>{q.yes}</button>
    </>}>
      {q.body && <p>{q.body}</p>}
    </Sheet>
  );
}
