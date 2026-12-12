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
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
        {cmsPage?.page.title ?? "Privacy Policy"}
      </h1>
      {cmsPage ? (
        <DocContentRenderer document={cmsPage.content} />
      ) : (
        <p className="text-sm leading-7 text-muted-foreground">
          {shell.siteName} respects visitor privacy. Publish a page with slug{" "}
          <code className="rounded bg-muted px-1.5 py-0.5 text-xs">privacy-policy</code> in the
          Admin CMS to manage your custom privacy policy here.
        </p>
      )}
    </article>
  );
}
