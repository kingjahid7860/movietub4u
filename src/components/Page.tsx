import type { ReactNode } from "react";
import { Shell } from "./Shell";
import { SITE_NAME, SITE_ORIGIN } from "@/lib/site-identity";

export function Page({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Shell>
      <article className="mx-auto max-w-3xl py-10">
        <h1 className="font-display text-5xl tracking-wide">{title}</h1>
        <div className="mt-6 space-y-4 leading-relaxed text-foreground/85 [&_h2]:mt-8 [&_h2]:font-display [&_h2]:text-2xl [&_h2]:tracking-wide [&_h2]:text-foreground">{children}</div>
      </article>
    </Shell>
  );
}

export const meta = (title: string, description: string, path: string) => ({
  meta: [
    { title: `${title} | ${SITE_NAME}` },
    { name: "description", content: description },
    { property: "og:title", content: `${title} | ${SITE_NAME}` },
    { property: "og:description", content: description },
    { property: "og:type", content: "website" },
    { property: "og:url", content: `${SITE_ORIGIN}${path}` },
    { name: "twitter:card", content: "summary" },
  ],
  links: [{ rel: "canonical", href: `${SITE_ORIGIN}${path}` }],
});
