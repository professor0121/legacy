import Link from "next/link";
import { notFound } from "next/navigation";
import { PageEditor } from "@/components/admin/page-editor";
import { hasPermission } from "@/lib/auth/rbac";
import { pagesRepository } from "@/repositories/pages.repository";
import { getCurrentAuthContext } from "@/services/auth.service";
import { readContentDocument } from "@/services/docs-content.service";

export const dynamic = "force-dynamic";

export default async function EditPageRoute({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const ctx = await getCurrentAuthContext();
  if (!ctx || !hasPermission(ctx, "pages", "view")) {
    return (
      <div className="mx-auto max-w-xl rounded-lg border border-border bg-card p-6">
        <h1 className="text-lg font-semibold">Permission Required</h1>
        <Link href="/admin" className="mt-4 inline-block text-sm underline">
          Back to Dashboard
        </Link>
      </div>
    );
  }

  const { id } = await params;
  const allPages = await pagesRepository.listAll({ bypassCache: true });
  const page = allPages.find((p) => p.id === id);
  if (!page) notFound();

  const doc = await readContentDocument(page.contentDocId);

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Edit Page</h1>
        <Link href="/admin/pages" className="text-sm text-muted-foreground hover:underline">
          ← All Pages
        </Link>
      </div>
      <PageEditor
        initialPage={page}
        initialContent={doc.document}
        allPages={allPages}
        canPublish={hasPermission(ctx, "pages", "publish")}
      />
    </div>
  );
}
