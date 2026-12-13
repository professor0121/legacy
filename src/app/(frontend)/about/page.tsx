import Link from "next/link";
import { DocContentRenderer } from "@/components/blog/doc-content-renderer";
import { ConversionCtaBanner } from "@/components/home/cta-banner";
import { getPublicPageBySlug, getPublicSiteShell } from "@/services/public-content.service";

export const dynamic = "force-dynamic";

export default async function AboutPage() {
  const [cmsPage, shell] = await Promise.all([
    getPublicPageBySlug("about"),
    getPublicSiteShell(),
  ]);

  return (
    <div className="space-y-12 pb-12">
      <article className="mx-auto max-w-4xl space-y-6 px-4 pt-12 sm:px-6">
        <div className="space-y-2 border-b border-border pb-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">
            About Our Publication
          </p>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            {cmsPage?.page.title ?? `About ${shell.siteName}`}
          </h1>
        </div>

        {cmsPage ? (
          <DocContentRenderer document={cmsPage.content} />
        ) : (
          <div className="space-y-6 text-base leading-7 text-foreground/90">
            <p>
              {shell.siteName} is an independent digital publication dedicated to practical
              tutorials, deep-dive strategy playbooks, and timely industry news for creators,
              marketers, and engineering teams.
            </p>
            <section className="space-y-2">
              <h2 className="text-xl font-bold tracking-tight">Our Editorial Mission</h2>
              <p className="text-muted-foreground">
                We focus on clarity over noise—publishing thoroughly researched guides, step-by-step
                walkthroughs, and real-world case studies you can apply immediately.
              </p>
            </section>
            <section className="space-y-2">
              <h2 className="text-xl font-bold tracking-tight">What We Cover</h2>
              <ul className="list-disc space-y-1.5 pl-6 text-muted-foreground">
                <li>Technical &amp; editorial SEO strategy, content architecture, and analytics.</li>
                <li>Modern web engineering, performance optimization, and developer workflows.</li>
                <li>Growth, conversion design, and product storytelling.</li>
                <li>Curated news dispatches and industry updates.</li>
              </ul>
            </section>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                href="/blog"
                className="inline-flex h-10 items-center rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground hover:bg-primary/90"
              >
                Explore Articles
              </Link>
              <Link
                href="/contact"
                className="inline-flex h-10 items-center rounded-md border border-input bg-card px-5 text-sm font-medium hover:bg-accent"
              >
                Contact Editorial Desk
              </Link>
            </div>
          </div>
        )}
      </article>

      <ConversionCtaBanner variant="footer-banner" siteName={shell.siteName} />
    </div>
  );
}
