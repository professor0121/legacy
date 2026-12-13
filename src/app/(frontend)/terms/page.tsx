import { DocContentRenderer } from "@/components/blog/doc-content-renderer";
import { getPublicPageBySlug, getPublicSiteShell } from "@/services/public-content.service";

export const dynamic = "force-dynamic";

export default async function TermsPage() {
  const [cmsPage, shell] = await Promise.all([
    getPublicPageBySlug("terms"),
    getPublicSiteShell(),
  ]);

  return (
    <article className="mx-auto max-w-4xl space-y-6 px-4 py-12 sm:px-6">
      <div className="space-y-2 border-b border-border pb-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-primary">Legal</p>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          {cmsPage?.page.title ?? "Terms & Conditions"}
        </h1>
        <p className="text-xs text-muted-foreground">
          Last Updated: {new Date().getFullYear()} · {shell.siteName}
        </p>
      </div>

      {cmsPage ? (
        <DocContentRenderer document={cmsPage.content} />
      ) : (
        <div className="space-y-6 text-sm leading-7 text-foreground/90">
          <p>
            By accessing or reading {shell.siteName}, you agree to be bound by these Terms &amp;
            Conditions and all applicable laws. If you do not agree with any part of these terms,
            please discontinue using the site.
          </p>
          <section className="space-y-2">
            <h2 className="text-lg font-semibold">1. Editorial Content &amp; Intellectual Property</h2>
            <p className="text-muted-foreground">
              All articles, tutorials, graphics, and original research published on {shell.siteName}{" "}
              are protected by copyright and remain the property of their respective authors. You
              may share links and brief attributed excerpts, but may not republish full articles
              without prior written permission.
            </p>
          </section>
          <section className="space-y-2">
            <h2 className="text-lg font-semibold">2. Reader Comments &amp; Acceptable Use</h2>
            <p className="text-muted-foreground">
              Readers are welcome to contribute constructive feedback. Automated scraping, spam,
              abusive remarks, or attempts to disrupt site availability are strictly prohibited. All
              submitted comments are subject to editorial moderation.
            </p>
          </section>
          <section className="space-y-2">
            <h2 className="text-lg font-semibold">3. Informational Disclaimer</h2>
            <p className="text-muted-foreground">
              Guides, code examples, and tutorials are provided on an &ldquo;as-is&rdquo; basis for
              educational and informational purposes. While we strive for accuracy, {shell.siteName}{" "}
              makes no warranties regarding completeness or suitability for any specific business
              outcome.
            </p>
          </section>
          <section className="space-y-2">
            <h2 className="text-lg font-semibold">4. Updates to Terms</h2>
            <p className="text-muted-foreground">
              We may revise these Terms &amp; Conditions periodically as our publication evolves.
              Continued use of {shell.siteName} after updates take effect constitutes acceptance of
              the revised terms.
            </p>
          </section>
        </div>
      )}
    </article>
  );
}
