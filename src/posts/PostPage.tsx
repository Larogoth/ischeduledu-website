import type { ReactNode } from "react";
import { Article } from "../ui/Layout";
import { POSTS } from "./list";

export function PostPage({ slug, lead, children }: { slug: string; lead: string; children: ReactNode }) {
  const i = POSTS.findIndex((p) => p.slug === slug);
  const next = [POSTS[(i + 1) % POSTS.length], POSTS[(i + 2) % POSTS.length]].map((p): [string, string] => [p.title, `/blog/${p.slug}/`]);
  return <Article path={`/blog/${slug}/`} title={POSTS[i].title} lead={lead} next={[...next, ["All guides", "/blog/"]]}>{children}</Article>;
}
