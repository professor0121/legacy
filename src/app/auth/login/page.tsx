import Link from "next/link";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/login-form";
import { canAccessAdminDashboard } from "@/lib/auth/rbac";
import { sanitizeRedirectPath } from "@/lib/auth/google-oauth";
import { getCurrentAuthContext } from "@/services/auth.service";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const params = await searchParams;
  const nextPath = sanitizeRedirectPath(params.next);
  const ctx = await getCurrentAuthContext();

  if (ctx && canAccessAdminDashboard(ctx)) {
    redirect(nextPath);
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-muted/30 px-4 py-12">
      <LoginForm nextPath={nextPath} initialError={params.error} />
      <p className="mt-6 text-xs text-muted-foreground">
        <Link href="/" className="underline underline-offset-4 hover:text-foreground">
          Return to public website
        </Link>
      </p>
    </div>
  );
}
