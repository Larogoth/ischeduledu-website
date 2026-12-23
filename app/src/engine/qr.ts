import qrcode from "qrcode-generator";

/** A code to scan, as runs of dark squares. Null when the text is too long for one. */
export function qrRuns(text: string): { size: number; runs: [x: number, y: number, w: number][] } | null {
  try {
    const q = qrcode(0, "L");
    q.addData(text);
    q.make();
    const size = q.getModuleCount();
    const runs: [number, number, number][] = [];
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const from = x;
        while (x < size && q.isDark(y, x)) x++;
        if (x > from) runs.push([from, y, x - from]);
      }
    }
    return { size, runs };
  } catch {
    return null;
  }
}
