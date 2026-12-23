// Writes every page of the website as finished HTML, plus the sitemap and the 404 page.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");
const { paths, inSitemap, render, updated } = await import(pathToFileURL(join(root, "dist-ssr/server.js")).href);
const template = readFileSync(join(dist, "index.html"), "utf8");
// Shared links and wrong addresses are served from a fixed file (see public/_redirects).
const fileFor = (p) => (p === "/404/" ? "404.html" : p === "/import/" ? "shared.html" : join(p, "index.html"));

for (const p of paths) {
  const { head, body } = await render(p);
  const html = template
    .replace(/<title>.*<\/title>/, () => head)
    .replace('<div id="root"></div>', () => `<div id="root" data-page="${p}">${body}</div>`);
  if (!html.includes(`data-page="${p}"`) || !html.includes(head)) throw new Error(`index.html is missing a spot for ${p}`);
  const file = join(dist, fileFor(p));
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, html);
}
writeFileSync(join(dist, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${inSitemap.map((p) => `  <url><loc>https://ischeduledu.app${p}</loc><lastmod>${updated}</lastmod></url>`).join("\n")}
</urlset>
`);
rmSync(join(root, "dist-ssr"), { recursive: true });
console.log(`Wrote ${paths.length} pages`);
