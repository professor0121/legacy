import { ContactForm } from "@/components/blog/contact-form";
import { DocContentRenderer } from "@/components/blog/doc-content-renderer";
import { getPublicPageBySlug, getPublicSiteShell } from "@/services/public-content.service";

export const dynamic = "force-dynamic";

export default async function ContactPage() {
  const [cmsPage, shell] = await Promise.all([
    getPublicPageBySlug("contact"),
    getPublicSiteShell(),
  ]);

  return (
    <div className="mx-auto max-w-3xl space-y-8 px-4 py-12 sm:px-6">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          {cmsPage?.page.title ?? "Contact Us"}
        </h1>
        {shell.contactEmail ? (
          <p className="text-sm text-muted-foreground">Direct email: {shell.contactEmail}</p>
        ) : null}
      </div>

      {cmsPage ? <DocContentRenderer document={cmsPage.content} /> : null}
      <ContactForm />
    </div>
  );
}
