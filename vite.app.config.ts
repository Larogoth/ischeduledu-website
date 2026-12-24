import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import react from "@vitejs/plugin-react-swc";
import { defineConfig, type Plugin } from "vite";

const root = join(__dirname, "app");
const outDir = join(__dirname, "dist/app");

/** Writes sw.js with the exact list of built files and a version made from their contents. */
function serviceWorker(): Plugin {
  return {
    name: "service-worker",
    apply: "build",
    closeBundle() {
      const walk = (d: string): string[] =>
        readdirSync(d, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? walk(join(d, f.name)) : [join(d, f.name)]));
      const template = readFileSync(join(root, "src/sw.js"), "utf8");
      const hash = createHash("sha256").update(template);
      const files = walk(outDir).sort().filter((f) => !/sw\.js$|icon-1024|\.txt$/.test(f)).map((f) => {
        hash.update(readFileSync(f));
        const path = `/app/${relative(outDir, f).replace(/\\/g, "/")}`;
        return path === "/app/index.html" ? "/app/" : path;
      });
      const version = hash.digest("hex").slice(0, 12);
      // The page carries its own version, so it can tell when it's an old copy.
      const page = join(outDir, "index.html");
      writeFileSync(page, readFileSync(page, "utf8").replace("__VERSION__", version));
      writeFileSync(join(outDir, "sw.js"),
        template.replace("__VERSION__", version).replace("__FILES__", JSON.stringify(files)));
    },
  };
}

export default defineConfig({
  root,
  base: "/app/",
  publicDir: join(root, "public"),
  // The site's Tailwind setup doesn't apply here.
  css: { postcss: { plugins: [] } },
  define: { __BUILT__: JSON.stringify(new Date().toISOString().slice(0, 10)) },
  build: { outDir, emptyOutDir: true, target: "es2020" },
  plugins: [react(), serviceWorker()],
});
