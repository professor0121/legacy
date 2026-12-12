import { notFound } from "next/navigation";
import { DocContentRenderer } from "@/components/blog/doc-content-renderer";
import { getPublicPageBySlug } from "@/services/public-content.service";

export const dynamic = "force-dynamic";

export default async function CmsStaticPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const data = await getPublicPageBySlug(slug);
  if (!data) notFound();

  return (
    <article className="mx-auto max-w-4xl space-y-6 px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{data.page.title}</h1>
      <DocContentRenderer document={data.content} />
    </article>
  );
}
