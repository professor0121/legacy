import Link from "next/link";
import { SchemaStatusCard } from "@/components/admin/schema-status-card";
import { WorkspaceHealthCard } from "@/components/admin/workspace-health-card";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { auditLogsRepository } from "@/repositories/audit-logs.repository";
import { commentsRepository } from "@/repositories/comments.repository";
import { mediaRepository } from "@/repositories/media.repository";
import { pagesRepository } from "@/repositories/pages.repository";
import { postsRepository } from "@/repositories/posts.repository";
import { categoriesRepository, tagsRepository } from "@/repositories/taxonomy.repository";
import { usersRepository } from "@/repositories/users.repository";
import { checkGoogleWorkspaceHealth } from "@/services/google-workspace.service";

export const dynamic = "force-dynamic";

export default async function AdminFoundationPage() {
  const [initialHealth, posts, pages, categories, tags, media, users, comments, audits] =
    await Promise.all([
      checkGoogleWorkspaceHealth(),
      postsRepository.listAll({ bypassCache: true }).catch(() => []),
      pagesRepository.listAll({ bypassCache: true }).catch(() => []),
      categoriesRepository.listAll({ bypassCache: true }).catch(() => []),
      tagsRepository.listAll({ bypassCache: true }).catch(() => []),
      mediaRepository.listAll({ bypassCache: true }).catch(() => []),
      usersRepository.listAll({ bypassCache: true }).catch(() => []),
      commentsRepository.listAll({ bypassCache: true }).catch(() => []),
      auditLogsRepository.listAll({ bypassCache: true }).catch(() => []),
    ]);

  const publishedCount = posts.filter((p) => p.status === "published").length;
  const draftCount = posts.filter((p) => p.status === "draft").length;
  const scheduledCount = posts.filter((p) => p.status === "scheduled").length;
  const pendingComments = comments.filter((c) => c.status === "pending").length;
  const recentPosts = [...posts]
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 5);
  const recentAudits = [...audits]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 6);

  const stats = [
    { label: "Total Posts", value: posts.length },
    { label: "Published", value: publishedCount },
    { label: "Drafts", value: draftCount },
    { label: "Scheduled", value: scheduledCount },
    { label: "Pages", value: pages.length },
    { label: "Categories", value: categories.length },
    { label: "Tags", value: tags.length },
    { label: "Media Files", value: media.length },
    { label: "Users", value: users.length },
    { label: "Pending Comments", value: pendingComments },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">CMS Dashboard Overview</h1>
        <p className="text-sm text-muted-foreground">
          Live Google Workspace content metrics, activity logs, and system health.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-5">
        {stats.map((stat) => (
          <Card key={stat.label}>
            <CardContent className="pt-5">
              <p className="text-xs text-muted-foreground">{stat.label}</p>
              <p className="mt-1 text-2xl font-bold">{stat.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Recently Edited Posts</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {recentPosts.length === 0 ? (
              <p className="text-xs text-muted-foreground">No posts created yet.</p>
            ) : (
              recentPosts.map((post) => (
                <div
                  key={post.id}
                  className="flex items-center justify-between gap-2 rounded border border-border px-3 py-2"
                >
                  <Link href={`/admin/posts/${post.id}`} className="truncate font-medium hover:underline">
                    {post.title}
                  </Link>
                  <Badge variant="secondary">{post.status}</Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Recent Audit Activity</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {recentAudits.length === 0 ? (
              <p className="text-muted-foreground">No audit events recorded yet.</p>
            ) : (
              recentAudits.map((evt) => (
                <div key={evt.id} className="rounded border border-border px-3 py-2">
                  <div className="flex justify-between font-medium">
                    <span>{evt.action}</span>
                    <span className="text-muted-foreground">
                      {new Date(evt.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="mt-0.5 text-muted-foreground">{evt.summary}</p>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <WorkspaceHealthCard initialData={initialHealth} />
      <SchemaStatusCard />
    </div>
  );
}
