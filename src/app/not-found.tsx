import Link from "next/link";

export default function NotFoundPage() {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center gap-4 px-4 text-center">
      <p className="font-mono text-sm text-muted-foreground">404</p>
      <h1 className="text-3xl font-bold tracking-tight">Page Not Found</h1>
      <p className="max-w-md text-sm text-muted-foreground">
        The article or page you are looking for does not exist or has not been published yet.
      </p>
      <div className="flex gap-3 pt-2">
        <Link
          href="/"
          className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground"
        >
          Back to Home
        </Link>
        <Link
          href="/blog"
          className="inline-flex h-9 items-center rounded-md border border-input px-4 text-sm font-medium hover:bg-accent"
        >
          Browse Blog
        </Link>
      </div>
    </div>
  );
}
