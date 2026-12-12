import Link from "next/link";
import { Search } from "lucide-react";
import type { ReactNode } from "react";
import { ThemeToggle } from "@/components/common/theme-toggle";
import { JsonLdScript } from "@/components/seo/json-ld-script";
import { TrackingScripts } from "@/components/seo/tracking-scripts";
import { buildOrganizationJsonLd, buildWebSiteJsonLd } from "@/lib/seo/json-ld";
import { getPublicTrackingConfig } from "@/services/integrations.service";
import { getPublicSiteShell } from "@/services/public-content.service";
import { getGlobalSeoConfig } from "@/services/seo.service";

export const dynamic = "force-dynamic";

export default async function FrontendLayout({ children }: { children: ReactNode }) {
  const [shell, seo, tracking] = await Promise.all([
    getPublicSiteShell(),
    getGlobalSeoConfig(),
    getPublicTrackingConfig(),
  ]);

  const websiteJsonLd = buildWebSiteJsonLd({
    siteName: seo.siteTitle,
    siteUrl: seo.canonicalBaseUrl,
    description: seo.siteDescription,
  });

  const orgJsonLd = buildOrganizationJsonLd({
    name: seo.organizationName,
    url: seo.canonicalBaseUrl,
    logoUrl: seo.organizationLogoUrl || undefined,
    sameAs: seo.socialProfileUrls,
  });

  return (
    <div className="flex min-h-screen flex-col">
      {seo.enableJsonLd ? (
        <>
          <JsonLdScript data={websiteJsonLd} />
          <JsonLdScript data={orgJsonLd} />
        </>
      ) : null}
      <header className="sticky top-0 z-30 border-b border-border bg-card/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-6">
            <Link href="/" className="text-lg font-bold tracking-tight">
              {shell.siteName}
            </Link>
            <nav className="hidden items-center gap-4 text-sm text-muted-foreground md:flex">
              {shell.headerMenu.map((item) => (
                <Link
                  key={`${item.href}-${item.label}`}
                  href={item.href}
                  className="transition-colors hover:text-foreground"
                >
                  {item.label}
                </Link>
              ))}
              <Link href="/admin" className="transition-colors hover:text-foreground">
                Admin CMS
              </Link>
            </nav>
          </div>
          <div className="flex items-center gap-2">
            <form action="/search" method="GET" className="hidden sm:block">
              <div className="relative">
                <Search className="absolute top-2.5 left-2.5 h-4 w-4 text-muted-foreground" />
                <input
                  type="search"
                  name="q"
                  placeholder="Search articles..."
                  aria-label="Search articles"
                  className="h-9 w-44 rounded-md border border-input bg-background pr-3 pl-8 text-xs focus:w-56 focus:outline-none"
                />
              </div>
            </form>
            <ThemeToggle />
          </div>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="border-t border-border bg-card/40 py-10 text-xs text-muted-foreground">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 sm:flex-row sm:px-6">
          <div>
            <p className="font-semibold text-foreground">{shell.siteName}</p>
            <p className="mt-1">{shell.footerText}</p>
            <p className="mt-1">{shell.copyrightText}</p>
          </div>
          <nav className="flex flex-wrap items-center gap-4">
            {shell.footerMenu.map((item) => (
              <Link key={`${item.href}-${item.label}`} href={item.href} className="hover:text-foreground">
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
      </footer>
      <TrackingScripts
        ga4Enabled={tracking.ga4.enabled}
        ga4MeasurementId={tracking.ga4.measurementId}
        ga4ConsentRequired={tracking.ga4.consentRequired}
        ga4AnonymizeIp={tracking.ga4.anonymizeIp}
        pixelEnabled={tracking.metaPixel.enabled}
        pixelId={tracking.metaPixel.pixelId}
        pixelConsentRequired={tracking.metaPixel.consentRequired}
        trackPageView={tracking.metaPixel.trackPageView}
      />
    </div>
  );
}
