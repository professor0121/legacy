import type { Metadata } from "next";
import { CheckCircle2, Mail } from "lucide-react";
import { PostCard } from "@/components/blog/post-card";
import { ConversionCtaBanner } from "@/components/home/cta-banner";
import { getPublicHighlights, getPublicSiteShell } from "@/services/public-content.service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Weekly Editorial Newsletter",
  description: "Subscribe to receive curated playbooks, news roundups, and new course releases.",
};

export default async function NewsletterPage() {
  const [shell, highlights] = await Promise.all([getPublicSiteShell(), getPublicHighlights()]);

  return (
    <div className="space-y-12 pb-12">
      <section className="border-b border-border bg-gradient-to-r from-[#06038D] via-[#0d127a] to-[#046A38] py-12 text-white">
        <div className="mx-auto max-w-4xl space-y-4 px-4 text-center sm:px-6">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FF671F] px-3 py-1 text-xs font-semibold text-white">
            <Mail className="h-3.5 w-3.5" />
            Weekly Dispatch
          </span>
          <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">
            The {shell.siteName} Briefing
          </h1>
          <p className="mx-auto max-w-2xl text-sm text-white/85 sm:text-base">
            One thoughtful edition every week covering practical tutorials, SEO experiments,
            engineering patterns, and newly released courses.
          </p>
          <div className="flex flex-wrap justify-center gap-4 pt-2 text-xs text-white/85">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-[#FF671F]" />
              5-minute read
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-300" />
              Curated by human editors
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-[#FF671F]" />
              Zero spam
            </span>
          </div>
        </div>
      </section>

      <ConversionCtaBanner variant="mid-page" siteName={shell.siteName} />

      {highlights.latestPosts.length > 0 ? (
        <section className="mx-auto max-w-6xl space-y-5 px-4 sm:px-6">
          <h2 className="text-2xl font-bold tracking-tight">Recent Stories Included in Briefings</h2>
          <div className="grid gap-6 md:grid-cols-3">
            {highlights.latestPosts.slice(0, 6).map((post) => (
              <PostCard key={post.id} post={post} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
