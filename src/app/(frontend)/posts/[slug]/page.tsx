import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Calendar, Clock, Eye, User } from "lucide-react";
import { CommentsSection } from "@/components/blog/comments-section";
import { DocContentRenderer } from "@/components/blog/doc-content-renderer";
import { PostCard } from "@/components/blog/post-card";
import { ReadingProgress } from "@/components/blog/reading-progress";
import { SocialShare } from "@/components/blog/social-share";
import { JsonLdScript } from "@/components/seo/json-ld-script";
import { Badge } from "@/components/ui/badge";
import { buildArticleJsonLd, buildBreadcrumbJsonLd } from "@/lib/seo/json-ld";
import { postsRepository } from "@/repositories/posts.repository";
import { getPublicPostBySlug } from "@/services/public-content.service";
import {
  buildPostMetadata,
  getGlobalSeoConfig,
  resolveAbsoluteUrl,
} from "@/services/seo.service";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = await postsRepository.findBySlug(slug).catch(() => null);
  if (!post || post.status !== "published" || post.visibility !== "public") {
    return { title: "Post Not Found" };
  }
  return buildPostMetadata(post);
}

export default async function SinglePostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [data, seo] = await Promise.all([getPublicPostBySlug(slug), getGlobalSeoConfig()]);
  if (!data) notFound();

  const { post, summary, content, toc, relatedPosts, previousPost, nextPost, comments } = data;
  const baseUrl = seo.canonicalBaseUrl.replace(/\/$/, "");
  const postUrl = post.canonicalUrl.trim() || `${baseUrl}/posts/${post.slug}`;

  const articleJsonLd = buildArticleJsonLd({
    headline: post.seoTitle.trim() || post.title,
    description: post.seoDescription.trim() || post.excerpt || seo.siteDescription,
    url: postUrl,
    datePublished: post.publishedAt || post.createdAt,
    dateModified: post.updatedAt,
    authorName: summary.author.displayName,
    authorUrl: `${baseUrl}/authors/${summary.author.id}`,
    publisherName: seo.organizationName,
    publisherLogoUrl: seo.organizationLogoUrl || undefined,
    imageUrl: summary.featuredImageUrl
      ? resolveAbsoluteUrl(baseUrl, summary.featuredImageUrl)
      : undefined,
    keywords: post.seoKeywords
      ? post.seoKeywords
          .split(",")
          .map((k) => k.trim())
          .filter(Boolean)
      : undefined,
  });

  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Home", itemUrl: `${baseUrl}/` },
    { name: "Blog", itemUrl: `${baseUrl}/blog` },
    { name: post.title, itemUrl: postUrl },
  ]);

  return (
    <>
      {seo.enableJsonLd ? (
        <>
          <JsonLdScript data={articleJsonLd} />
          <JsonLdScript data={breadcrumbJsonLd} />
        </>
      ) : null}
      <ReadingProgress />
      <article className="mx-auto max-w-5xl space-y-10 px-4 py-10 sm:px-6">
        <header className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {summary.categories.map((cat) => (
              <Link key={cat.id} href={`/categories/${cat.slug}`}>
                <Badge variant="secondary">{cat.name}</Badge>
              </Link>
            ))}
          </div>
          <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">{post.title}</h1>
          {post.excerpt ? (
            <p className="max-w-3xl text-lg text-muted-foreground">{post.excerpt}</p>
          ) : null}
          <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
            <Link
              href={`/authors/${summary.author.id}`}
              className="inline-flex items-center gap-1.5 font-medium text-foreground hover:underline"
            >
              <User className="h-4 w-4" />
              {summary.author.displayName}
            </Link>
            <span className="inline-flex items-center gap-1">
              <Calendar className="h-4 w-4" />
              {new Date(summary.publishedAt).toLocaleDateString()}
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="h-4 w-4" />
              {summary.readingTime} min read
            </span>
            <span className="inline-flex items-center gap-1">
              <Eye className="h-4 w-4" />
              {summary.viewCount} views
            </span>
          </div>
          <SocialShare title={post.title} slug={post.slug} />
        </header>

        {summary.featuredImageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={summary.featuredImageUrl}
            alt={post.title}
            className="max-h-[480px] w-full rounded-xl border border-border object-cover"
          />
        ) : null}

        <div className="grid gap-10 lg:grid-cols-4">
          {toc.length > 0 ? (
            <aside className="lg:order-2 lg:col-span-1">
              <div className="sticky top-24 rounded-lg border border-border bg-card p-4">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Table of Contents
                </p>
                <ul className="space-y-1.5 text-xs">
                  {toc.map((heading) => (
                    <li
                      key={`${heading.id}-${heading.level}`}
                      style={{ paddingLeft: `${Math.max(0, heading.level - 1) * 10}px` }}
                    >
                      <a
                        href={`#${heading.id}`}
                        className="text-muted-foreground transition-colors hover:text-foreground"
                      >
                        {heading.text}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            </aside>
          ) : null}

          <div className={toc.length > 0 ? "lg:col-span-3" : "lg:col-span-4"}>
            <DocContentRenderer document={content} />

            {post.galleryMediaIds.length > 0 ? (
              <section className="mt-10 space-y-3">
                <h2 className="text-xl font-bold">Gallery</h2>
                <div className="grid gap-4 sm:grid-cols-2">
                  {post.galleryMediaIds.map((mediaId) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      key={mediaId}
                      src={`/api/media/${mediaId}/file`}
                      alt="Post gallery image"
                      loading="lazy"
                      className="h-56 w-full rounded-lg border border-border object-cover"
                    />
                  ))}
                </div>
              </section>
            ) : null}
          </div>
        </div>

        {summary.tags.length > 0 ? (
          <div className="flex flex-wrap items-center gap-2 border-t border-border pt-6">
            <span className="text-xs font-medium text-muted-foreground">Tags:</span>
            {summary.tags.map((tag) => (
              <Link key={tag.id} href={`/tags/${tag.slug}`}>
                <Badge variant="outline">#{tag.name}</Badge>
              </Link>
            ))}
          </div>
        ) : null}

        <div className="rounded-xl border border-border bg-card p-5">
          <p className="text-xs uppercase tracking-wide text-muted-foreground">Written by</p>
          <Link
            href={`/authors/${summary.author.id}`}
            className="mt-1 inline-block text-lg font-semibold hover:underline"
          >
            {summary.author.displayName}
          </Link>
          {summary.author.bio ? (
            <p className="mt-1 text-sm text-muted-foreground">{summary.author.bio}</p>
          ) : null}
        </div>

        {previousPost || nextPost ? (
          <nav className="grid gap-4 border-t border-border pt-6 sm:grid-cols-2">
            {previousPost ? (
              <Link
                href={`/posts/${previousPost.slug}`}
                className="rounded-lg border border-border p-4 hover:bg-accent"
              >
                <span className="text-xs text-muted-foreground">← Previous Article</span>
                <p className="mt-1 font-medium">{previousPost.title}</p>
              </Link>
            ) : (
              <div />
            )}
            {nextPost ? (
              <Link
                href={`/posts/${nextPost.slug}`}
                className="rounded-lg border border-border p-4 text-right hover:bg-accent"
              >
                <span className="text-xs text-muted-foreground">Next Article →</span>
                <p className="mt-1 font-medium">{nextPost.title}</p>
              </Link>
            ) : null}
          </nav>
        ) : null}

        {relatedPosts.length > 0 ? (
          <section className="space-y-4 border-t border-border pt-8">
            <h2 className="text-xl font-bold">Related Articles</h2>
            <div className="grid gap-6 md:grid-cols-3">
              {relatedPosts.map((rel) => (
                <PostCard key={rel.id} post={rel} />
              ))}
            </div>
          </section>
        ) : null}

        <CommentsSection
          postId={post.id}
          allowComments={post.allowComments}
          initialComments={comments}
        />
      </article>
    </>
  );
}
