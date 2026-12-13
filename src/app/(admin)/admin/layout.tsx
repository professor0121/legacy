import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import {
  Archive,
  Bell,
  FileText,
  Files,
  FolderTree,
  Globe,
  GraduationCap,
  History,
  Image as ImageIcon,
  Inbox,
  Mail,
  MessageSquare,
  PlugZap,
  CornerUpRight,
  Settings,
  Tags,
  LayoutDashboard,
  Users,
  Shield,
  Home,
} from "lucide-react";
import { AdminShellControls } from "@/components/admin/admin-shell-controls";
import { NotificationsBell } from "@/components/admin/notifications-bell";
import { ThemeToggle } from "@/components/common/theme-toggle";
import { Badge } from "@/components/ui/badge";
import { canAccessAdminDashboard, hasPermission } from "@/lib/auth/rbac";
import { getCurrentAuthContext } from "@/services/auth.service";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const ctx = await getCurrentAuthContext();
  if (!ctx) {
    redirect("/auth/login?next=/admin");
  }

  if (!canAccessAdminDashboard(ctx)) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-muted/30 p-6 text-center">
        <h1 className="text-2xl font-bold">403 — Access Denied</h1>
        <p className="max-w-md text-sm text-muted-foreground">
          Your account ({ctx.user.email}) does not have permission to access the CMS dashboard.
        </p>
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="inline-flex h-9 items-center rounded-md border border-input bg-background px-4 text-sm font-medium hover:bg-accent"
          >
            Public Site
          </Link>
          <AdminShellControls />
        </div>
      </div>
    );
  }

  const canViewUsers = hasPermission(ctx, "users", "view");
  const canViewPosts = hasPermission(ctx, "posts", "view");
  const canViewPages = hasPermission(ctx, "pages", "view");
  const canViewCategories = hasPermission(ctx, "categories", "view");
  const canViewTags = hasPermission(ctx, "tags", "view");
  const canViewMedia = hasPermission(ctx, "media", "view");
  const canViewSettings = hasPermission(ctx, "settings", "view");

  return (
    <div className="flex min-h-screen flex-col bg-muted/30 md:flex-row">
      <aside className="w-full border-b border-border bg-card md:w-64 md:border-r md:border-b-0">
        <div className="flex h-16 items-center justify-between border-b border-border px-5">
          <Link href="/admin" className="font-bold tracking-tight">
            WorkspacePress CMS
          </Link>
        </div>
        <nav className="space-y-1 p-3 text-sm">
          <Link
            href="/admin"
            className="flex items-center gap-2 rounded-md px-3 py-2 font-medium text-foreground transition-colors hover:bg-accent"
          >
            <LayoutDashboard className="h-4 w-4" />
            Dashboard &amp; Health
          </Link>
          {canViewPosts ? (
            <>
              <Link
                href="/admin/posts"
                className="flex items-center gap-2 rounded-md px-3 py-2 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                <FileText className="h-4 w-4" />
                Posts
              </Link>
              <Link
                href="/admin/courses"
                className="flex items-center gap-2 rounded-md px-3 py-2 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                <GraduationCap className="h-4 w-4" />
                Courses
              </Link>
            </>
          ) : null}
          {canViewPages ? (
            <Link
              href="/admin/pages"
              className="flex items-center gap-2 rounded-md px-3 py-2 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <Files className="h-4 w-4" />
              Pages
            </Link>
          ) : null}
          {canViewCategories ? (
            <Link
              href="/admin/categories"
              className="flex items-center gap-2 rounded-md px-3 py-2 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <FolderTree className="h-4 w-4" />
              Categories
            </Link>
          ) : null}
          {canViewTags ? (
            <Link
              href="/admin/tags"
              className="flex items-center gap-2 rounded-md px-3 py-2 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <Tags className="h-4 w-4" />
              Tags
            </Link>
          ) : null}
          {canViewMedia ? (
            <Link
              href="/admin/media"
              className="flex items-center gap-2 rounded-md px-3 py-2 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <ImageIcon className="h-4 w-4" />
              Media Library
            </Link>
          ) : null}
          {canViewPosts ? (
            <Link
              href="/admin/comments"
              className="flex items-center gap-2 rounded-md px-3 py-2 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <MessageSquare className="h-4 w-4" />
              Comments
            </Link>
          ) : null}
          {canViewSettings ? (
            <>
              <Link
                href="/admin/seo"
                className="flex items-center gap-2 rounded-md px-3 py-2 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                <Globe className="h-4 w-4" />
                SEO Management
              </Link>
              <Link
                href="/admin/redirects"
                className="flex items-center gap-2 rounded-md px-3 py-2 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                <CornerUpRight className="h-4 w-4" />
                Redirects
              </Link>
              <Link
                href="/admin/settings"
                className="flex items-center gap-2 rounded-md px-3 py-2 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                <Settings className="h-4 w-4" />
                Site Settings
              </Link>
              <Link
                href="/admin/inquiries"
                className="flex items-center gap-2 rounded-md px-3 py-2 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                <Inbox className="h-4 w-4" />
                Contact Inbox
              </Link>
              <Link
                href="/admin/email"
                className="flex items-center gap-2 rounded-md px-3 py-2 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                <Mail className="h-4 w-4" />
                Email &amp; SMTP
              </Link>
              <Link
                href="/admin/integrations"
                className="flex items-center gap-2 rounded-md px-3 py-2 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                <PlugZap className="h-4 w-4" />
                Integrations
              </Link>
              <Link
                href="/admin/audit-logs"
                className="flex items-center gap-2 rounded-md px-3 py-2 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                <History className="h-4 w-4" />
                Audit Logs
              </Link>
              <Link
                href="/admin/backup"
                className="flex items-center gap-2 rounded-md px-3 py-2 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                <Archive className="h-4 w-4" />
                Backup &amp; Health
              </Link>
            </>
          ) : null}
          <Link
            href="/admin/notifications"
            className="flex items-center gap-2 rounded-md px-3 py-2 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <Bell className="h-4 w-4" />
            Notifications
          </Link>
          {canViewUsers ? (
            <>
              <Link
                href="/admin/users"
                className="flex items-center gap-2 rounded-md px-3 py-2 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                <Users className="h-4 w-4" />
                Users
              </Link>
              <Link
                href="/admin/roles"
                className="flex items-center gap-2 rounded-md px-3 py-2 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                <Shield className="h-4 w-4" />
                Roles &amp; Permissions
              </Link>
            </>
          ) : null}
          <Link
            href="/"
            className="flex items-center gap-2 rounded-md px-3 py-2 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <Home className="h-4 w-4" />
            Public Site
          </Link>
        </nav>
      </aside>

      <div className="flex flex-1 flex-col">
        <header className="flex h-16 items-center justify-between gap-4 border-b border-border bg-card px-6">
          <div className="flex items-center gap-2 text-sm">
            <span className="font-medium">{ctx.user.displayName}</span>
            <span className="hidden text-muted-foreground sm:inline">({ctx.user.email})</span>
            {ctx.roles.map((role) => (
              <Badge key={role.id} variant="secondary">
                {role.name}
              </Badge>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <NotificationsBell />
            <ThemeToggle />
            <AdminShellControls />
          </div>
        </header>
        <main className="flex-1 p-6">{children}</main>
      </div>
    </div>
  );
}
