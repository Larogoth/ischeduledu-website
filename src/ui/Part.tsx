import type { ReactNode } from "react";

/** One thing it does, beside a picture of it. */
export const Part = ({ id, title, lead, shot, children }: { id: string; title: string; lead: string; shot: ReactNode; children: ReactNode }) => (
  <section className="part" aria-labelledby={id}>
    <div><h2 id={id}>{title}</h2><p>{lead}</p><ul>{children}</ul></div>
    {shot}
  </section>
);
