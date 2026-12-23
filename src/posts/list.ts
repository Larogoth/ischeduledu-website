import type { ComponentType } from "react";

export interface Post { slug: string; title: string; about: string; load: () => Promise<{ default: ComponentType }> }

export const POSTS: Post[] = [
  { slug: "fire-drill-schedule-disruption", title: "Fire drill just ruined your schedule? Here's how to recover", about: "What to do in the first five minutes back in the room.", load: () => import("./FireDrill") },
  { slug: "weather-delay-schedule-planning", title: "How to prepare weather delay schedules in advance", about: "Four schedules to save before the first snow.", load: () => import("./WeatherDelay") },
  { slug: "assembly-interruption-classroom-management", title: "When assemblies eat up your morning", about: "Take a little from every class, not everything from one.", load: () => import("./Assembly") },
  { slug: "substitute-teacher-schedule-sharing", title: "How to share your schedule with a substitute", about: "A checklist for sub days, planned or not.", load: () => import("./Substitute") },
  { slug: "instantly-replan-school-day-teacher", title: "How to replan a school day, by hand or by app", about: "The arithmetic, and a faster way.", load: () => import("./Replan") },
  { slug: "tools-elementary-teacher-last-minute-scheduling", title: "Last-minute scheduling for elementary teachers", about: "Same students all day, so every lost minute is yours to find.", load: () => import("./Elementary") },
  { slug: "best-apps-classroom-schedule-changes-2025", title: "What to look for in a classroom schedule app", about: "Eight questions to ask, about this one or any other.", load: () => import("./WhatToLookFor") },
];
