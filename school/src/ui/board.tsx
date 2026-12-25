import { memo } from "react";
import { Icon } from "../../../app/src/ui/bits";
import { board, colorOf, type BoardRow, type Placed } from "../engine/days";
import { brief } from "../engine/time";
import { look, type School, type Slot } from "../engine/types";

export type Lens = "teacher" | "class" | "free";
export interface Spot { slot: string; day: number; group?: string; teacher?: string }

/** Cells side by side. Things that share a period go on top of each other in one. */
function cellsOf(columns: Slot[], row: BoardRow): { from: number; span: number; list: Placed[] }[] {
  const out: { from: number; span: number; list: Placed[] }[] = [];
  for (let c = 0; c < columns.length;) {
    let end = c + 1;
    const list: Placed[] = [];
    for (let grew = true; grew;) {
      grew = false;
      for (const p of row.cells) if (!list.includes(p) && p.col < end && p.col + p.span > c) { list.push(p); if (p.col + p.span > end) { end = p.col + p.span; grew = true; } }
    }
    out.push({ from: c, span: end - c, list });
    c = end;
  }
  return out;
}

/** The whole school, one row for each teacher or class. */
export const Board = memo(function Board({ s, lens, day, grades, h24, pick, fresh, wrong, onPick, onAdd }: {
  s: School; lens: Lens; day: number; grades: string[]; h24: boolean; pick?: string; fresh?: ReadonlySet<string>; wrong?: ReadonlySet<string>;
  onPick?: (lesson: string) => void; onAdd?: (at: Spot) => void;
}) {
  const k = look(s);
  const show = (r: BoardRow) => !grades.length || (r.group ? grades.includes(r.group.grade) : !r.teacher!.grades.length ? r.cells.some((c) => c.part.lesson?.groups.some((g) => grades.includes(k.group.get(g)?.grade ?? ""))) : r.teacher!.grades.some((g) => grades.includes(g)));
  const sections = board(s, lens === "class" ? "class" : "teacher", day).map((x) => ({ ...x, rows: x.rows.filter(show) })).filter((x) => x.rows.length);
  return (
    <>
      {sections.map((sec) => (
        <div className="board-scroll card" key={sec.id} tabIndex={0} role="region" aria-label={sec.title || "School schedule"}>
          <table className="school-board" style={{ "--cols": sec.columns.length } as React.CSSProperties}>
            <thead><tr><th scope="col">{sec.title || (lens === "class" ? "Class" : "Teacher")}</th>{sec.columns.map((c) => <th scope="col" key={c.id} className={c.kind}>{c.name}<small>{brief(c, h24)}</small></th>)}</tr></thead>
            <tbody>
              {sec.rows.map((r) => (
                <tr key={r.id}>
                  <th scope="row">{r.name}{r.note && <small>{r.note}</small>}</th>
                  {cellsOf(sec.columns, r).map(({ from, span, list }) => (
                    <td key={from} colSpan={span}><div>
                      {!list.length && <span className="free gap" />}
                      {list.map(({ part: p, time }) => {
                        const l = p.lesson;
                        if (lens === "free") return p.kind === "planning" ? <span key={p.start} className="free yes">Free</span> : <span key={(l?.id ?? "") + p.start} className="free busy">{p.name}</span>;
                        if (l) {
                          const color = colorOf(s, p), sub = time.replace(/ (AM|PM)/g, "") || (lens === "class" ? p.who : "");
                          return (
                            <button key={l.id} className={`slot${pick === l.id ? " on" : ""}${fresh?.has(l.id) ? " new" : ""}${wrong?.has(l.id) ? " wrong" : ""}`} style={{ background: color }} aria-pressed={pick === l.id}
                              aria-label={`${[r.name, p.name, p.who, sec.columns[from].name].filter(Boolean).join(", ")}${wrong?.has(l.id) ? ", has a problem" : ""}${l.locked ? ", locked" : ""}`} onClick={() => onPick?.(l.id)}>
                              {p.name}{sub && <small>{sub}</small>}{l.locked && <Icon name="lock" size={14} />}
                            </button>
                          );
                        }
                        const open = p.kind === "planning" || p.kind === "nothing";
                        const name = p.kind === "nothing" ? "Open" : p.name;
                        if (!open || !onAdd) return <span key={p.start} className={`free ${p.kind}`}>{name}</span>;
                        const slot = s.bells.flatMap((b) => b.slots).find((x) => x.start === p.start && x.end === p.end && x.kind === "class");
                        return slot ? <button key={p.start} className={`free ${p.kind}`} aria-label={`${r.name}, ${name}, ${sec.columns[from].name}. Add a class`} onClick={() => onAdd({ slot: slot.id, day, group: r.group?.id, teacher: r.teacher?.id })}>{name}</button> : <span key={p.start} className={`free ${p.kind}`}>{name}</span>;
                      })}
                    </div></td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </>
  );
});
