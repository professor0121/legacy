import Link from "next/link";
import type { ReactNode } from "react";
import { SiteHeader } from "@/components/common/site-header";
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
    <div className="frontend-theme flex min-h-screen flex-col">
      {seo.enableJsonLd ? (
        <>
          <JsonLdScript data={websiteJsonLd} />
          <JsonLdScript data={orgJsonLd} />
        </>
      ) : null}
      <SiteHeader
        siteName={shell.siteName}
        headerMenu={shell.headerMenu}
        categories={shell.categories}
      />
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
