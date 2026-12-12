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
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
        {cmsPage?.page.title ?? "Terms & Conditions"}
      </h1>
      {cmsPage ? (
        <DocContentRenderer document={cmsPage.content} />
      ) : (
        <p className="text-sm leading-7 text-muted-foreground">
          Terms of use for {shell.siteName}. Publish a page with slug{" "}
          <code className="rounded bg-muted px-1.5 py-0.5 text-xs">terms</code> in the Admin CMS to
          customize these terms.
        </p>
      )}
    </article>
  );
}
