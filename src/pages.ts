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

/** When the pages last changed, for search engines. Move it forward when the text changes. */
export const UPDATED = "2026-12-25";

/** Every page. scripts/prerender.mjs writes each one to its own HTML file. */
export const PAGES: Record<string, Page> = {
  "/": { live: true, title: "iSchedulEDU: free bell schedule maker for teachers", description: "Make your bell schedule once. On a two-hour delay, assembly or early release, iSchedulEDU splits the time left into fair classes and rings at the end of each.", load: () => import("./pages/Home") },
  "/features/": { title: "How it works: schedules, bells and A/B days | iSchedulEDU", description: "Make equal class schedules, change one day, ring bells, show students the time left, plan A/B days and share with a sub. Free in any browser.", load: () => import("./pages/Features") },
  "/faq/": { title: "Questions about the free schedule app | iSchedulEDU", description: "What iSchedulEDU costs, which devices it runs on, how class bells work on a locked phone, and how to move your schedules from the iPhone app.", load: () => import("./pages/Faq") },
  "/about/": { title: `About ${NAME}, the teacher who makes iSchedulEDU`, description: "Bret May teaches 5th and 6th grade science in Kentucky. How last-minute schedule changes became a free app for teachers on any device.", load: () => import("./pages/About") },
  "/privacy-policy/": { title: "Privacy policy | iSchedulEDU", description: "Your schedules stay on your device unless you share them. No account, no advertising, nothing for sale.", load: () => import("./pages/Privacy") },
  "/blog/": { title: "Schedule guides for teachers | iSchedulEDU", description: "Short, practical guides to two-hour delays, fire drills, assemblies, early release, A/B days and sub plans, with real class times worked out.", load: () => import("./pages/Guides") },
  "/custom-schedule-guide/": { title: "How to make a class schedule with equal periods | iSchedulEDU", description: "Make a class schedule step by step. Have equal periods worked out around lunch and recess, or type in your school's own bell times.", load: () => import("./pages/CustomGuide") },
  "/emergency-schedule-guide/": { title: "How to set up a late start or early release | iSchedulEDU", description: "Step by step: change one school day for a late start, early release or assembly, or keep a two-hour-delay schedule saved for the next snow day.", load: () => import("./pages/EmergencyGuide") },
  "/rotating-schedule-guide/": { title: "How to set up an A/B day schedule and calendar | iSchedulEDU", description: "Set up an A/B day calendar, or a rotation of up to eight letters. Holidays and snow days are handled, so you always know which day it is.", load: () => import("./pages/RotatingGuide") },
  "/master-schedule/": { title: "Free master schedule maker for K-8 schools | iSchedulEDU", description: "Paste your school's spreadsheet or start from nothing. See clashes, move classes on one board, and give every teacher their own day by link. Free.", load: () => import("./pages/MasterSchedule") },
  "/master-schedule-guide/": { title: "How to make a master schedule in 8 steps | iSchedulEDU", description: "Never made a master schedule? Eight steps for elementary and middle schools: bells, lunches, specials, teachers, then classes, and why in that order.", load: () => import("./pages/MasterGuide") },
  "/emergency-scheduling/": { live: true, title: "Two-hour delay and early release schedule maker | iSchedulEDU", description: "Pick a two-hour delay, early release, assembly or fire drill, set your school's hours, and get new class times right away. Free, with no account.", load: () => import("./pages/Emergency") },
  "/equal-time-planning/": { title: "How to divide a school day into equal classes | iSchedulEDU", description: "How to split a school day evenly when lunch lands in the middle of a class, with the arithmetic shown and worked examples you can copy.", load: () => import("./pages/EqualTime") },
  "/classroom-display/": { title: "Classroom timer that follows your bell schedule | iSchedulEDU", description: "A big countdown clock for the projector. It follows your bell schedule from the first class to the last, so students can see the time left in each one.", load: () => import("./pages/Display") },
  "/shareable-plans/": { title: "Share a class schedule with a sub or team | iSchedulEDU", description: "Send your class schedule to a substitute or your team as a link, a code to scan, a PDF or plain text. It opens in any browser, with nothing to install.", load: () => import("./pages/Sharing") },
  ...Object.fromEntries(POSTS.map((p) => [`/blog/${p.slug}/`, { title: `${p.title} | iSchedulEDU`, description: p.description, load: p.load }])),
  "/import/": { live: true, hidden: true, title: "A shared schedule | iSchedulEDU", description: "Someone shared a school schedule with you.", load: () => import("./pages/Shared") },
  "/404/": { hidden: true, title: "Page not found | iSchedulEDU", description: "This page doesn't exist.", load: () => import("./pages/NotFound") },
};

export function pathFor(url: string): string {
  const path = url.endsWith("/") ? url : `${url}/`;
  return path in PAGES ? path : path.startsWith("/import/") ? "/import/" : "/404/";
}
