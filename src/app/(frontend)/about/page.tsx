import { DocContentRenderer } from "@/components/blog/doc-content-renderer";
import { getPublicPageBySlug, getPublicSiteShell } from "@/services/public-content.service";

export const dynamic = "force-dynamic";

export default async function AboutPage() {
  const [cmsPage, shell] = await Promise.all([
    getPublicPageBySlug("about"),
    getPublicSiteShell(),
  ]);

  return (
    <article className="mx-auto max-w-4xl space-y-6 px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
        {cmsPage?.page.title ?? `About ${shell.siteName}`}
      </h1>
      {cmsPage ? (
        <DocContentRenderer document={cmsPage.content} />
      ) : (
        <div className="space-y-4 text-base leading-7 text-muted-foreground">
          <p>
            {shell.siteName} is a publishing platform built with Next.js App Router and Google
            Workspace (Sheets, Docs, and Drive) as the persistent data layer.
          </p>
          <p>
            Administrators can customize this page anytime by creating and publishing a page with
            slug <code className="rounded bg-muted px-1.5 py-0.5 text-xs">about</code> in the CMS.
          </p>
        </div>
      )}
    </article>
  );
}
