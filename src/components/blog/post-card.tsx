import Link from "next/link";
import { Calendar, Clock, Eye, User } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import type { PublicPostSummary } from "@/services/public-content.service";

export function PostCard({ post }: { post: PublicPostSummary }) {
  return (
    <Card className="flex h-full flex-col overflow-hidden transition-shadow hover:shadow-md">
      {post.featuredImageUrl ? (
        <Link href={`/posts/${post.slug}`} className="block overflow-hidden bg-muted">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={post.featuredImageUrl}
            alt={post.title}
            loading="lazy"
            className="h-48 w-full object-cover transition-transform duration-300 hover:scale-[1.02]"
          />
        </Link>
      ) : null}
      <CardHeader className="space-y-2">
        <div className="flex flex-wrap gap-1.5">
          {post.isFeatured ? <Badge>Featured</Badge> : null}
          {post.categories.map((cat) => (
            <Link key={cat.id} href={`/categories/${cat.slug}`}>
              <Badge variant="secondary">{cat.name}</Badge>
            </Link>
          ))}
        </div>
        <Link href={`/posts/${post.slug}`} className="text-lg font-semibold leading-snug hover:underline">
          {post.title}
        </Link>
      </CardHeader>
      <CardContent className="flex-1">
        <p className="line-clamp-3 text-sm text-muted-foreground">
          {post.excerpt || "Read full article..."}
        </p>
      </CardContent>
      <CardFooter className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3 text-xs text-muted-foreground">
        <Link href={`/authors/${post.author.id}`} className="inline-flex items-center gap-1 hover:text-foreground">
          <User className="h-3.5 w-3.5" />
          {post.author.displayName}
        </Link>
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1">
            <Calendar className="h-3.5 w-3.5" />
            {new Date(post.publishedAt).toLocaleDateString()}
          </span>
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" />
            {post.readingTime} min
          </span>
          {post.viewCount > 0 ? (
            <span className="inline-flex items-center gap-1">
              <Eye className="h-3.5 w-3.5" />
              {post.viewCount}
            </span>
          ) : null}
        </div>
      </CardFooter>
    </Card>
  );
}
