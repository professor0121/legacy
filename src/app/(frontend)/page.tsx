import Link from "next/link";
import { Database, FileText, FolderOpen, ShieldCheck, ArrowRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function HomePage() {
  return (
    <div className="mx-auto max-w-6xl space-y-10 px-4 py-12 sm:px-6">
      <section className="space-y-4">
        <Badge variant="outline">Phase 1 — Foundation Ready</Badge>
        <h1 className="max-w-3xl text-3xl font-bold tracking-tight sm:text-5xl">
          WordPress-grade CMS powered by Google Workspace.
        </h1>
        <p className="max-w-2xl text-base text-muted-foreground sm:text-lg">
          Structured records in Google Sheets, long-form editorial bodies in Google Docs, and binary
          media in Google Drive—orchestrated through a strict TypeScript Next.js App Router backend.
        </p>
        <div className="flex flex-wrap gap-3 pt-2">
          <Link
            href="/admin"
            className="inline-flex h-10 items-center gap-2 rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground shadow-xs transition-colors hover:bg-primary/90"
          >
            Open Admin Foundation
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href="/api/health/google"
            className="inline-flex h-10 items-center rounded-md border border-input bg-background px-5 text-sm font-medium shadow-xs transition-colors hover:bg-accent"
          >
            Inspect Health JSON
          </Link>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader>
            <Database className="mb-2 h-5 w-5 text-primary" />
            <CardTitle className="text-base">Google Sheets</CardTitle>
            <CardDescription>
              Versioned workbook tabs for Posts, Pages, Taxonomy, Users, Settings, and Audit Logs.
            </CardDescription>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader>
            <FileText className="mb-2 h-5 w-5 text-primary" />
            <CardTitle className="text-base">Google Docs</CardTitle>
            <CardDescription>
              Canonical long-form content per post/page linked via stable document IDs.
            </CardDescription>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader>
            <FolderOpen className="mb-2 h-5 w-5 text-primary" />
            <CardTitle className="text-base">Google Drive</CardTitle>
            <CardDescription>
              Managed folder hierarchy for media assets, private files, exports, and backups.
            </CardDescription>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader>
            <ShieldCheck className="mb-2 h-5 w-5 text-primary" />
            <CardTitle className="text-base">Security-First</CardTitle>
            <CardDescription>
              Server-only credentials, formula-injection escaping, retry backoff, and strict RBAC.
            </CardDescription>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Next up: Phase 2 schema provisioning &amp; repository layer.
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
