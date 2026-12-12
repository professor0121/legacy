import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DocContentRenderer } from "@/components/blog/doc-content-renderer";
import { JsonLdScript } from "@/components/seo/json-ld-script";
import { buildBreadcrumbJsonLd } from "@/lib/seo/json-ld";
import { pagesRepository } from "@/repositories/pages.repository";
import { getPublicPageBySlug } from "@/services/public-content.service";
import { buildPageMetadata, getGlobalSeoConfig } from "@/services/seo.service";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const page = await pagesRepository.findBySlug(slug).catch(() => null);
  if (!page || page.status !== "published") {
    return { title: "Page Not Found" };
  }
  return buildPageMetadata(page);
}

export default async function CmsStaticPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [data, seo] = await Promise.all([getPublicPageBySlug(slug), getGlobalSeoConfig()]);
  if (!data) notFound();

  const baseUrl = seo.canonicalBaseUrl.replace(/\/$/, "");
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Home", itemUrl: `${baseUrl}/` },
    { name: data.page.title, itemUrl: `${baseUrl}/pages/${data.page.slug}` },
  ]);

  return (
    <article className="mx-auto max-w-4xl space-y-6 px-4 py-12 sm:px-6">
      {seo.enableJsonLd ? <JsonLdScript data={breadcrumbJsonLd} /> : null}
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{data.page.title}</h1>
      <DocContentRenderer document={data.content} />
    </article>
  );
}
