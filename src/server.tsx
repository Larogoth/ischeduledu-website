import { renderToString } from "react-dom/server";
import { SITE } from "./links";
import { PAGES } from "./pages";
import { ANSWERS } from "./pages/Faq";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
const org = { "@type": "Organization", name: "iSchedulEDU", url: `${SITE}/`, logo: `${SITE}/app/icons/icon-512-v1.png`,
  sameAs: ["https://x.com/ischeduledu", "https://www.instagram.com/ischeduledu/"] };

/** Facts for search engines. Everything here is also on the page. */
function data(path: string) {
  if (path === "/") return [
    { "@type": "WebSite", name: "iSchedulEDU", url: `${SITE}/`, publisher: org },
    { "@type": "WebApplication", name: "iSchedulEDU", url: `${SITE}/app/`, description: PAGES["/"].description, applicationCategory: "EducationalApplication",
      operatingSystem: "Any", browserRequirements: "Requires JavaScript", isAccessibleForFree: true, offers: { "@type": "Offer", price: "0", priceCurrency: "USD" }, publisher: org },
  ];
  if (path === "/faq/") return [{ "@type": "FAQPage", mainEntity: ANSWERS.map(([name, text]) => ({ "@type": "Question", name, acceptedAnswer: { "@type": "Answer", text } })) }];
  if (path.startsWith("/blog/") && path !== "/blog/") return [{ "@type": "Article", headline: PAGES[path].title.split(" | ")[0], description: PAGES[path].description, mainEntityOfPage: SITE + path, author: org, publisher: org }];
  return [];
}

export const paths = Object.keys(PAGES);
export const inSitemap = paths.filter((p) => !PAGES[p].hidden);

export async function render(path: string) {
  const page = PAGES[path];
  const { default: Component } = await page.load();
  const title = esc(page.title);
  const description = esc(page.description);
  const facts = data(path);
  const head = [
    `<title>${title}</title>`,
    `<meta name="description" content="${description}" />`,
    page.hidden ? `<meta name="robots" content="noindex" />` : `<link rel="canonical" href="${SITE}${path}" />`,
    `<meta property="og:type" content="${path.startsWith("/blog/") && path !== "/blog/" ? "article" : "website"}" />`,
    `<meta property="og:site_name" content="iSchedulEDU" />`,
    `<meta property="og:title" content="${title}" />`,
    `<meta property="og:description" content="${description}" />`,
    ...(page.hidden ? [] : [`<meta property="og:url" content="${SITE}${path}" />`]),
    `<meta property="og:image" content="${SITE}/share-v1.png" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="The iSchedulEDU apple clock beside the words: When the day changes, fix the schedule in two minutes." />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:site" content="@ischeduledu" />`,
    ...(facts.length ? [`<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@graph": facts }).replace(/</g, "\\u003c")}</script>`] : []),
  ].join("\n    ");
  return { head, body: renderToString(<Component />) };
}
