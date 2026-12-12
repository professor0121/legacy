"use client";

import Script from "next/script";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

interface TrackingScriptsProps {
  ga4Enabled: boolean;
  ga4MeasurementId: string;
  ga4ConsentRequired: boolean;
  ga4AnonymizeIp: boolean;
  pixelEnabled: boolean;
  pixelId: string;
  pixelConsentRequired: boolean;
  trackPageView: boolean;
}

const CONSENT_STORAGE_KEY = "workspacepress-analytics-consent";

export function TrackingScripts({
  ga4Enabled,
  ga4MeasurementId,
  ga4ConsentRequired,
  ga4AnonymizeIp,
  pixelEnabled,
  pixelId,
  pixelConsentRequired,
  trackPageView,
}: TrackingScriptsProps) {
  const [consentState, setConsentState] = useState<"unknown" | "granted" | "denied">(() => {
    if (typeof window === "undefined") return "unknown";
    const saved = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    return saved === "granted" || saved === "denied" ? saved : "unknown";
  });

  const anyTrackingActive =
    (ga4Enabled && Boolean(ga4MeasurementId)) || (pixelEnabled && Boolean(pixelId));

  const needsConsentPrompt =
    anyTrackingActive &&
    ((ga4Enabled && ga4ConsentRequired) || (pixelEnabled && pixelConsentRequired)) &&
    consentState === "unknown";

  const allowGa4 =
    ga4Enabled &&
    Boolean(ga4MeasurementId) &&
    (!ga4ConsentRequired || consentState === "granted");

  const allowPixel =
    pixelEnabled &&
    Boolean(pixelId) &&
    (!pixelConsentRequired || consentState === "granted");

  useEffect(() => {
    if (consentState === "granted" || consentState === "denied") {
      window.localStorage.setItem(CONSENT_STORAGE_KEY, consentState);
    }
  }, [consentState]);

  if (!anyTrackingActive) return null;

  return (
    <>
      {allowGa4 ? (
        <>
          <Script
            src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ga4MeasurementId)}`}
            strategy="afterInteractive"
          />
          <Script id="ga4-init" strategy="afterInteractive">
            {`
              window.dataLayer = window.dataLayer || [];
              function gtag(){dataLayer.push(arguments);}
              gtag('js', new Date());
              gtag('config', ${JSON.stringify(ga4MeasurementId)}, { anonymize_ip: ${JSON.stringify(ga4AnonymizeIp)} });
            `}
          </Script>
        </>
      ) : null}

      {allowPixel ? (
        <Script id="meta-pixel-init" strategy="afterInteractive">
          {`
            !function(f,b,e,v,n,t,s)
            {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
            n.callMethod.apply(n,arguments):n.queue.push(arguments)};
            if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
            n.queue=[];t=b.createElement(e);t.async=!0;
            t.src=v;s=b.getElementsByTagName(e)[0];
            s.parentNode.insertBefore(t,s)}(window, document,'script',
            'https://connect.facebook.net/en_US/fbevents.js');
            fbq('init', ${JSON.stringify(pixelId)});
            ${trackPageView ? "fbq('track', 'PageView');" : ""}
          `}
        </Script>
      ) : null}

      {needsConsentPrompt ? (
        <div className="fixed right-4 bottom-4 z-50 max-w-sm rounded-lg border border-border bg-card p-4 shadow-lg">
          <p className="text-xs font-semibold">Analytics Consent</p>
          <p className="mt-1 text-xs text-muted-foreground">
            We use optional analytics cookies only with your permission to understand readership.
          </p>
          <div className="mt-3 flex justify-end gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setConsentState("denied")}
            >
              Decline
            </Button>
            <Button type="button" size="sm" onClick={() => setConsentState("granted")}>
              Accept
            </Button>
          </div>
        </div>
      ) : null}
    </>
  );
}
