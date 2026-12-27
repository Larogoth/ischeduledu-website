import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync, existsSync, copyFileSync, cpSync, rmSync } from "node:fs";
import { join, relative } from "node:path";
import react from "@vitejs/plugin-react-swc";
import type { Plugin, UserConfig } from "vite";

// The web app and the school schedule maker are built the same way: each lives in its own folder of the
// site, works offline, and updates by itself.

/** Writes sw.js with the exact list of built files and a version made from their contents. */
function serviceWorker(home: string, outDir: string, own: string): Plugin {
  return {
    name: "service-worker",
    apply: "build",
    closeBundle() {
      // The school maker has a name and icons of its own, and no bells to ring.
      if (existsSync(join(own, "manifest.webmanifest"))) {
        copyFileSync(join(own, "manifest.webmanifest"), join(outDir, "manifest.webmanifest"));
        rmSync(join(outDir, "ding.mp3"), { force: true });
        rmSync(join(outDir, "icons"), { recursive: true, force: true });
        cpSync(join(own, "icons"), join(outDir, "icons"), { recursive: true });
      }
      const walk = (d: string): string[] =>
        readdirSync(d, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? walk(join(d, f.name)) : [join(d, f.name)]));
      const template = readFileSync(join(__dirname, "app/src/sw.js"), "utf8");
      const hash = createHash("sha256").update(template);
      const files = walk(outDir).sort().filter((f) => !/sw\.js$|icon-1024|\.txt$/.test(f)).map((f) => {
        hash.update(readFileSync(f));
        const path = `${home}${relative(outDir, f).replace(/\\/g, "/")}`;
        return path === `${home}index.html` ? home : path;
      });
      const version = hash.digest("hex").slice(0, 12);
      // The page carries its own version, so it can tell when it's an old copy.
      const page = join(outDir, "index.html");
      writeFileSync(page, readFileSync(page, "utf8").replace("__VERSION__", version));
      writeFileSync(join(outDir, "sw.js"),
        template.replace("__VERSION__", version).replace("__HOME__", home).replace("__FILES__", JSON.stringify(files)));
    },
  };
}

/**
 * The day the app itself last changed. With the day of the build here instead, publishing only the website
 * would make a new version of the app, and everyone would be asked to update for nothing.
 */
function changedOn() {
  try {
    const day = execFileSync("git", ["log", "-1", "--format=%cd", "--date=format-local:%Y-%m-%d", "--", "app"], { cwd: __dirname, env: { ...process.env, TZ: "UTC" }, encoding: "utf8" }).trim();
    if (day) return day;
  } catch { /* built from a copy without its history */ }
  return new Date().toISOString().slice(0, 10);
}

export function appConfig(name: "app" | "school"): UserConfig {
  const home = `/${name}/`, outDir = join(__dirname, "dist", name);
  return {
    root: join(__dirname, name),
    base: home,
    // Fonts are the same for both.
    publicDir: join(__dirname, "app/public"),
    // The site's Tailwind setup doesn't apply here.
    css: { postcss: { plugins: [] } },
    define: { __BUILT__: JSON.stringify(changedOn()) },
    build: { outDir, emptyOutDir: true, target: "es2020" },
    plugins: [react(), serviceWorker(home, outDir, join(__dirname, name))],
  };
}
