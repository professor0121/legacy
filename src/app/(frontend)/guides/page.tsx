import type { Metadata } from "next";
import { BookOpenCheck } from "lucide-react";
import { PostCard } from "@/components/blog/post-card";
import { ConversionCtaBanner } from "@/components/home/cta-banner";
import { getPublicSiteShell, listPublicPosts } from "@/services/public-content.service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Guides & Long-Form Playbooks",
  description: "Comprehensive, step-by-step tutorials and practical reference guides.",
};

export default async function GuidesPage() {
  const [shell, blogData] = await Promise.all([
    getPublicSiteShell(),
    listPublicPosts({ pageSize: 24 }),
  ]);

  // Prioritize long-form guides & featured tutorials first (Backlinko / DigitalOcean style)
  const sortedGuides = [...blogData.items].sort(
    (a, b) => Number(b.isFeatured) - Number(a.isFeatured) || b.readingTime - a.readingTime
  );

  return (
    <div className="space-y-12 pb-12">
      <section className="border-b border-border bg-primary/[0.04] py-10">
        <div className="mx-auto max-w-6xl space-y-3 px-4 sm:px-6">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-primary">
            <BookOpenCheck className="h-4 w-4" />
            Playbooks &amp; Tutorials
          </span>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            In-Depth Guides &amp; Playbooks
          </h1>
          <p className="max-w-2xl text-sm text-muted-foreground sm:text-base">
            Step-by-step blueprints and long-form technical tutorials crafted for thorough reading.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 sm:px-6">
        {sortedGuides.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
            New guides and tutorials are on the way.
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {sortedGuides.map((post) => (
              <PostCard key={post.id} post={post} />
            ))}
          </div>
        )}
      </section>

      <ConversionCtaBanner variant="footer-banner" siteName={shell.siteName} />
    </div>
  );
}
