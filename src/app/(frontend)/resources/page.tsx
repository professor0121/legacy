import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CheckSquare, FileSpreadsheet, FolderKanban, Wrench } from "lucide-react";
import { PostCard } from "@/components/blog/post-card";
import { ConversionCtaBanner } from "@/components/home/cta-banner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getPublicSiteShell, listPublicPosts } from "@/services/public-content.service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Resources, Templates & Checklists",
  description: "Actionable checklists, frameworks, and reference kits for growth and engineering teams.",
};

const RESOURCE_KITS = [
  {
    title: "Technical SEO & Crawl Audit Checklist",
    desc: "Step-by-step pre-launch and quarterly verification list for sitemaps, canonicals, schema, and Core Web Vitals.",
    href: "/guides",
    tag: "Checklist",
    icon: CheckSquare,
  },
  {
    title: "Topic Cluster & Internal Linking Matrix",
    desc: "Organize pillar articles, supporting tutorials, and clean anchor text structures across your knowledge base.",
    href: "/topics",
    tag: "Framework",
    icon: FolderKanban,
  },
  {
    title: "Editorial Production & Review Playbook",
    desc: "Consistent formatting, readability standards, code snippet hygiene, and pre-publish quality checks.",
    href: "/editorial-guidelines",
    tag: "Playbook",
    icon: FileSpreadsheet,
  },
  {
    title: "Interactive Academy & Learning Tracks",
    desc: "Guided multi-module courses with progress tracking, video walkthroughs, and hands-on reference lessons.",
    href: "/courses",
    tag: "Courses",
    icon: Wrench,
  },
];

export default async function ResourcesPage() {
  const [shell, blogData] = await Promise.all([
    getPublicSiteShell(),
    listPublicPosts({ pageSize: 6 }),
  ]);

  return (
    <div className="space-y-12 pb-12">
      <section className="border-b border-border bg-gradient-to-r from-[#FF671F]/10 via-background to-[#06038D]/10 py-10">
        <div className="mx-auto max-w-6xl space-y-3 px-4 sm:px-6">
          <span className="inline-flex items-center rounded-full bg-[#046A38] px-3 py-1 text-xs font-semibold text-white">
            Toolkit &amp; Templates
          </span>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Resources, Checklists &amp; Toolkits
          </h1>
          <p className="max-w-2xl text-sm text-muted-foreground sm:text-base">
            Curated frameworks, study packs, and reference guides curated by the {shell.siteName}{" "}
            team.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid gap-6 md:grid-cols-2">
          {RESOURCE_KITS.map((kit) => {
            const Icon = kit.icon;
            return (
              <Card key={kit.title} className="border-l-4 border-l-[#FF671F]">
                <CardHeader className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#06038D] text-white">
                      <Icon className="h-4 w-4 text-[#FF671F]" />
                    </span>
                    <span className="rounded-full bg-[#046A38]/15 px-2.5 py-0.5 text-xs font-semibold text-[#046A38]">
                      {kit.tag}
                    </span>
                  </div>
                  <CardTitle className="text-xl">{kit.title}</CardTitle>
                  <CardDescription>{kit.desc}</CardDescription>
                </CardHeader>
                <CardContent>
                  <Link
                    href={kit.href}
                    className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
                  >
                    Open resource
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      {blogData.items.length > 0 ? (
        <section className="mx-auto max-w-6xl space-y-5 px-4 sm:px-6">
          <h2 className="text-2xl font-bold tracking-tight">Recommended Reading</h2>
          <div className="grid gap-6 md:grid-cols-3">
            {blogData.items.slice(0, 3).map((post) => (
              <PostCard key={post.id} post={post} />
            ))}
          </div>
        </section>
      ) : null}

      <ConversionCtaBanner variant="mid-page" siteName={shell.siteName} />
    </div>
  );
}
