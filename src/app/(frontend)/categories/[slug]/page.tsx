import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PostCard } from "@/components/blog/post-card";
import { categoriesRepository } from "@/repositories/taxonomy.repository";
import { listPublicPosts } from "@/services/public-content.service";
import { buildTaxonomyMetadata } from "@/services/seo.service";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const cat = await categoriesRepository.findBySlug(slug).catch(() => null);
  if (!cat || cat.status !== "active") return { title: "Category Not Found" };
  return buildTaxonomyMetadata("category", cat);
}

export default async function CategoryArchivePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const data = await listPublicPosts({ categorySlug: slug, pageSize: 24 });
  const category = data.categories.find((c) => c.slug === slug);
  if (!category) notFound();

  const parent = category.parentCategoryId
    ? data.categories.find((c) => c.id === category.parentCategoryId)
    : undefined;

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
      <div className="space-y-2">
        <div className="text-xs text-muted-foreground">
          <Link href="/blog" className="hover:underline">
            Blog
          </Link>
          {parent ? (
            <>
              {" / "}
              <Link href={`/categories/${parent.slug}`} className="hover:underline">
                {parent.name}
              </Link>
            </>
          ) : null}
        </div>
        <h1 className="text-3xl font-bold tracking-tight">{category.name}</h1>
        {category.description ? (
          <p className="max-w-2xl text-sm text-muted-foreground">{category.description}</p>
        ) : null}
      </div>

      {data.items.length === 0 ? (
        <p className="text-sm text-muted-foreground">No published posts in this category yet.</p>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {data.items.map((post) => (
            <PostCard key={post.id} post={post} />
          ))}
        </div>
      )}
    </div>
  );
}
