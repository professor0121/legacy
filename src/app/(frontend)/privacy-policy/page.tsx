import { DocContentRenderer } from "@/components/blog/doc-content-renderer";
import { getPublicPageBySlug, getPublicSiteShell } from "@/services/public-content.service";

export const dynamic = "force-dynamic";

export default async function PrivacyPolicyPage() {
  const [cmsPage, shell] = await Promise.all([
    getPublicPageBySlug("privacy-policy"),
    getPublicSiteShell(),
  ]);

  return (
    <article className="mx-auto max-w-4xl space-y-6 px-4 py-12 sm:px-6">
      <div className="space-y-2 border-b border-border pb-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-primary">Legal</p>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          {cmsPage?.page.title ?? "Privacy Policy"}
        </h1>
        <p className="text-xs text-muted-foreground">
          Effective Date: {new Date().getFullYear()} · {shell.siteName}
        </p>
      </div>

      {cmsPage ? (
        <DocContentRenderer document={cmsPage.content} />
      ) : (
        <div className="space-y-6 text-sm leading-7 text-foreground/90">
          <p>
            {shell.siteName} respects your privacy and is committed to protecting personal
            information you share while reading articles, leaving comments, subscribing to updates,
            or contacting our editorial team.
          </p>
          <section className="space-y-2">
            <h2 className="text-lg font-semibold">1. Information We Collect</h2>
            <p className="text-muted-foreground">
              When you submit a contact inquiry, newsletter subscription, or article comment, we
              collect only the details you voluntarily provide (such as your name, email address,
              subject, and message). Basic server logs and aggregated analytics may also record
              non-identifying browser and page-view metrics to improve site performance.
            </p>
          </section>
          <section className="space-y-2">
            <h2 className="text-lg font-semibold">2. How We Use Information</h2>
            <p className="text-muted-foreground">
              We use submitted information strictly to respond to your inquiries, moderate reader
              discussions, deliver requested newsletters or editorial updates, and protect our
              publication against spam and abuse. We never sell personal data to third parties.
            </p>
          </section>
          <section className="space-y-2">
            <h2 className="text-lg font-semibold">3. Cookies &amp; Analytics</h2>
            <p className="text-muted-foreground">
              Essential preferences such as dark/light theme selection may be stored locally in your
              browser. Optional analytics tools are used solely to understand readership trends and
              improve content quality.
            </p>
          </section>
          <section className="space-y-2">
            <h2 className="text-lg font-semibold">4. Your Rights &amp; Contact</h2>
            <p className="text-muted-foreground">
              You may request access, correction, or deletion of your submitted contact messages or
              comments at any time via our Contact page
              {shell.contactEmail ? ` or by emailing ${shell.contactEmail}` : ""}.
            </p>
          </section>
        </div>
      )}
    </article>
  );
}
