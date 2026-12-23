import type { ComponentType } from "react";
import { POSTS } from "./posts/list";
import { NAME } from "./me";

export interface Page {
  title: string;
  description: string;
  load: () => Promise<{ default: ComponentType }>;
  /** Needs its script to be useful. Other pages are finished HTML and load no React at all. */
  live?: boolean;
  /** Kept out of search engines and the sitemap. */
  hidden?: boolean;
}

/** Every page. scripts/prerender.mjs writes each one to its own HTML file. */
export const PAGES: Record<string, Page> = {
  "/": { live: true, title: "iSchedulEDU: remake the school schedule in two minutes", description: "Late start, fire drill or assembly? iSchedulEDU splits the time you have left into fair classes, then rings when each one ends. Free on any phone, tablet or computer.", load: () => import("./pages/Home") },
  "/features/": { title: "How iSchedulEDU works", description: "Make equal class schedules, change one day, ring bells, show students the time left, plan A/B days and share with a sub.", load: () => import("./pages/Features") },
  "/faq/": { title: "Questions about iSchedulEDU", description: "What it costs, what it runs on, how bells work, and how to move your schedules from the iPhone app.", load: () => import("./pages/Faq") },
  "/about/": { title: `About ${NAME}, the teacher who makes iSchedulEDU`, description: "How one teacher's last-minute schedule changes became an iPhone app, and then a free web app for every device.", load: () => import("./pages/About") },
  "/privacy-policy/": { title: "Privacy policy | iSchedulEDU", description: "Your schedules stay on your device. No account, no advertising, nothing for sale.", load: () => import("./pages/Privacy") },
  "/blog/": { title: "Guides for teachers | iSchedulEDU", description: "Short guides to delays, fire drills, assemblies, A/B days and sub plans.", load: () => import("./pages/Guides") },
  "/custom-schedule-guide/": { title: "How to make a class schedule | iSchedulEDU", description: "Step by step: equal classes worked out for you, or your school's own bell times.", load: () => import("./pages/CustomGuide") },
  "/emergency-schedule-guide/": { title: "Set up a late start, early release or assembly | iSchedulEDU", description: "Step by step: change a single school day, or keep a delay schedule ready for when you need it.", load: () => import("./pages/EmergencyGuide") },
  "/rotating-schedule-guide/": { title: "How to set up A/B days | iSchedulEDU", description: "Step by step: rotating schedules up to eight letters, with holidays and snow days handled.", load: () => import("./pages/RotatingGuide") },
  "/emergency-scheduling/": { title: "Emergency school schedules for delays, drills and assemblies | iSchedulEDU", description: "See what a two-hour delay, a fire drill, an assembly and an early release do to a real school day, and how to fix each one.", load: () => import("./pages/Emergency") },
  "/equal-time-planning/": { title: "Equal time for every class | iSchedulEDU", description: "How to divide a school day evenly around lunch, with worked examples.", load: () => import("./pages/EqualTime") },
  "/shareable-plans/": { title: "Share a class schedule with a sub or team | iSchedulEDU", description: "Send one link or a code to scan. It opens in any browser, with nothing to install.", load: () => import("./pages/Sharing") },
  ...Object.fromEntries(POSTS.map((p) => [`/blog/${p.slug}/`, { title: `${p.title} | iSchedulEDU`, description: p.about, load: p.load }])),
  "/import/": { live: true, hidden: true, title: "A shared schedule | iSchedulEDU", description: "Someone shared a school schedule with you.", load: () => import("./pages/Shared") },
  "/404/": { hidden: true, title: "Page not found | iSchedulEDU", description: "This page doesn't exist.", load: () => import("./pages/NotFound") },
};

export function pathFor(url: string): string {
  const path = url.endsWith("/") ? url : `${url}/`;
  return path in PAGES ? path : path.startsWith("/import/") ? "/import/" : "/404/";
}
