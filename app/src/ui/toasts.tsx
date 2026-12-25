import { dismissToast, useToasts } from "../store";
import { Icon } from "./bits";

export function Toasts() {
  return (
    <div className="toasts" role="status">
      {useToasts().map((t) => (
        <div key={t.id} className="toast">
          <span>{t.text}</span>
          {t.action && <button onClick={() => { dismissToast(t.id); t.action!.run(); }}>{t.action.label}</button>}
          {t.sticky && <button className="icon-btn" aria-label="Later" onClick={() => dismissToast(t.id)}><Icon name="x" size={18} /></button>}
        </div>
      ))}
    </div>
  );
}
