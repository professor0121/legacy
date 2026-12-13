import "server-only";
import { google } from "googleapis";
import { z } from "zod";
import { checkGoogleWorkspaceConfig, getServerEnv } from "@/config/env";
import { workspacePublicCache } from "@/lib/cache/memory-cache";
import { getGoogleAuthClient } from "@/lib/google/auth";
import { decryptSecret, encryptSecret } from "@/lib/security/crypto-secrets";
import { auditLogsRepository } from "@/repositories/audit-logs.repository";
import { integrationLogsRepository } from "@/repositories/integration-logs.repository";
import { integrationSettingsRepository } from "@/repositories/settings.repository";

export type IntegrationKey = "gsc" | "ga4" | "meta_pixel" | "meta_graph";

export const gscConfigSchema = z.object({
  enabled: z.boolean().default(false),
  siteUrl: z.string().default(""),
  verificationMetaToken: z.string().default(""),
  dnsTxtGuidance: z.string().default(""),
  verified: z.boolean().default(false),
  lastSitemapSubmittedAt: z.string().default(""),
});

export const ga4ConfigSchema = z.object({
  enabled: z.boolean().default(false),
  measurementId: z
    .string()
    .trim()
    .refine((v) => v === "" || /^G-[A-Z0-9]+$/i.test(v), "Must match G-XXXXXXXXXX")
    .default(""),
  consentRequired: z.boolean().default(true),
  anonymizeIp: z.boolean().default(true),
});

export const metaPixelConfigSchema = z.object({
  enabled: z.boolean().default(false),
  pixelId: z
    .string()
    .trim()
    .refine((v) => v === "" || /^\d{5,20}$/.test(v), "Meta Pixel ID must be numeric")
    .default(""),
  domainVerificationCode: z.string().trim().default(""),
  trackPageView: z.boolean().default(true),
  trackViewContent: z.boolean().default(true),
  trackSearch: z.boolean().default(true),
  consentRequired: z.boolean().default(true),
});

export const metaGraphConfigSchema = z.object({
  enabled: z.boolean().default(false),
  appId: z.string().trim().default(""),
});

export interface IntegrationRuntimeStatus {
  key: IntegrationKey;
  name: string;
  connectionStatus: "connected" | "configured" | "disconnected" | "error";
  configured: boolean;
  lastSyncAt: string;
  lastError: string;
}

interface IntegrationMetaStatusRecord {
  connectionStatus?: "connected" | "configured" | "disconnected" | "error";
  lastSyncAt?: string;
  lastError?: string;
}

interface StoredMetaGraphRecord {
  enabled?: boolean;
  appId?: string;
  encryptedAccessToken?: string;
}

export interface IntegrationsOverview {
  gsc: z.infer<typeof gscConfigSchema>;
  ga4: z.infer<typeof ga4ConfigSchema>;
  metaPixel: z.infer<typeof metaPixelConfigSchema>;
  metaGraph: z.infer<typeof metaGraphConfigSchema> & { hasServerToken: boolean };
  statuses: IntegrationRuntimeStatus[];
}

export async function getPublicTrackingConfig(): Promise<{
  ga4: z.infer<typeof ga4ConfigSchema>;
  metaPixel: z.infer<typeof metaPixelConfigSchema>;
  gscVerificationToken: string;
  metaDomainVerificationCode: string;
}> {
  const env = getServerEnv();
  const fallback = {
    ga4: ga4ConfigSchema.parse({
      enabled: Boolean(env.NEXT_PUBLIC_GA_MEASUREMENT_ID),
      measurementId: env.NEXT_PUBLIC_GA_MEASUREMENT_ID ?? "",
    }),
    metaPixel: metaPixelConfigSchema.parse({
      enabled: Boolean(env.NEXT_PUBLIC_META_PIXEL_ID),
      pixelId: env.NEXT_PUBLIC_META_PIXEL_ID ?? "",
    }),
    gscVerificationToken: "",
    metaDomainVerificationCode: "",
  };

  if (!checkGoogleWorkspaceConfig().configured) return fallback;

  try {
    const cacheKey = "public:seo:tracking";
    const cached = workspacePublicCache.get<typeof fallback>(cacheKey);
    if (cached) return cached;

    const [gaRaw, pixelRaw, gscRaw] = await Promise.all([
      integrationSettingsRepository.getJson("ga4"),
      integrationSettingsRepository.getJson("meta_pixel"),
      integrationSettingsRepository.getJson("gsc"),
    ]);

    const ga4 = ga4ConfigSchema.parse(gaRaw ?? fallback.ga4);
    const metaPixel = metaPixelConfigSchema.parse(pixelRaw ?? fallback.metaPixel);
    const gsc = gscConfigSchema.parse(gscRaw ?? {});

    const resolved = {
      ga4,
      metaPixel,
      gscVerificationToken: gsc.verificationMetaToken,
      metaDomainVerificationCode: metaPixel.domainVerificationCode,
    };
    workspacePublicCache.set(cacheKey, resolved, env.PUBLIC_CACHE_TTL_SECONDS);
    return resolved;
  } catch {
    return fallback;
  }
}

export async function getIntegrationsOverview(): Promise<IntegrationsOverview> {
  const env = getServerEnv();
  const [gscRaw, gaRaw, pixelRaw, graphRaw, statusMapRaw] = await Promise.all([
    integrationSettingsRepository.getJson("gsc", { bypassCache: true }).catch(() => null),
    integrationSettingsRepository.getJson("ga4", { bypassCache: true }).catch(() => null),
    integrationSettingsRepository.getJson("meta_pixel", { bypassCache: true }).catch(() => null),
    integrationSettingsRepository
      .getJson<StoredMetaGraphRecord>("meta_graph", { bypassCache: true })
      .catch(() => null),
    integrationSettingsRepository
      .getJson<Record<string, IntegrationMetaStatusRecord>>("statuses", { bypassCache: true })
      .catch(() => null),
  ]);

  const gsc = gscConfigSchema.parse(
    gscRaw ?? {
      siteUrl: env.GOOGLE_SEARCH_CONSOLE_SITE_URL || env.NEXT_PUBLIC_APP_URL,
    }
  );
  const ga4 = ga4ConfigSchema.parse(
    gaRaw ?? {
      enabled: Boolean(env.NEXT_PUBLIC_GA_MEASUREMENT_ID),
      measurementId: env.NEXT_PUBLIC_GA_MEASUREMENT_ID ?? "",
    }
  );
  const metaPixel = metaPixelConfigSchema.parse(
    pixelRaw ?? {
      enabled: Boolean(env.NEXT_PUBLIC_META_PIXEL_ID),
      pixelId: env.NEXT_PUBLIC_META_PIXEL_ID ?? "",
    }
  );
  const metaGraphParsed = metaGraphConfigSchema.parse({
    enabled: graphRaw?.enabled ?? false,
    appId: graphRaw?.appId ?? "",
  });
  const hasServerToken = Boolean(env.META_GRAPH_ACCESS_TOKEN || graphRaw?.encryptedAccessToken);
  const metaGraph = { ...metaGraphParsed, hasServerToken };

  const statusMap = statusMapRaw ?? {};

  const buildStatus = (
    key: IntegrationKey,
    name: string,
    configured: boolean,
    enabled: boolean,
    defaultConn: IntegrationRuntimeStatus["connectionStatus"]
  ): IntegrationRuntimeStatus => {
    const saved = statusMap[key];
    return {
      key,
      name,
      configured,
      connectionStatus: !enabled
        ? "disconnected"
        : (saved?.connectionStatus ?? defaultConn),
      lastSyncAt: saved?.lastSyncAt ?? "",
      lastError: saved?.lastError ?? "",
    };
  };

  const statuses: IntegrationRuntimeStatus[] = [
    buildStatus(
      "gsc",
      "Google Search Console",
      Boolean(gsc.siteUrl),
      gsc.enabled,
      gsc.verified ? "connected" : "configured"
    ),
    buildStatus(
      "ga4",
      "Google Analytics 4",
      Boolean(ga4.measurementId),
      ga4.enabled,
      ga4.measurementId ? "configured" : "disconnected"
    ),
    buildStatus(
      "meta_pixel",
      "Meta Pixel & Domain",
      Boolean(metaPixel.pixelId || metaPixel.domainVerificationCode),
      metaPixel.enabled,
      metaPixel.pixelId ? "configured" : "disconnected"
    ),
    buildStatus(
      "meta_graph",
      "Meta Graph API",
      Boolean(metaGraph.appId && metaGraph.hasServerToken),
      metaGraph.enabled,
      metaGraph.appId && metaGraph.hasServerToken ? "configured" : "disconnected"
    ),
  ];

  return { gsc, ga4, metaPixel, metaGraph, statuses };
}

async function saveRuntimeStatus(
  key: IntegrationKey,
  status: IntegrationMetaStatusRecord,
  updatedBy: string
): Promise<void> {
  const current =
    (await integrationSettingsRepository
      .getJson<Record<string, IntegrationMetaStatusRecord>>("statuses", { bypassCache: true })
      .catch(() => null)) ?? {};

  current[key] = status;
  await integrationSettingsRepository.setJson("statuses", current, updatedBy);
}

export async function saveIntegrationConfig(
  payload: {
    gsc?: z.infer<typeof gscConfigSchema>;
    ga4?: z.infer<typeof ga4ConfigSchema>;
    metaPixel?: z.infer<typeof metaPixelConfigSchema>;
    metaGraph?: z.infer<typeof metaGraphConfigSchema> & { accessToken?: string };
  },
  actorUserId: string,
  actorEmail: string
): Promise<IntegrationsOverview> {
  if (payload.gsc) {
    const parsed = gscConfigSchema.parse(payload.gsc);
    // Do not allow UI save to forge verified=true; verification only updates via real API probe
    const existing = await integrationSettingsRepository
      .getJson<z.infer<typeof gscConfigSchema>>("gsc", { bypassCache: true })
      .catch(() => null);
    await integrationSettingsRepository.setJson(
      "gsc",
      {
        ...parsed,
        verified:
          existing?.siteUrl === parsed.siteUrl ? Boolean(existing?.verified) : false,
        dnsTxtGuidance:
          parsed.dnsTxtGuidance ||
          `Add TXT record google-site-verification=<token> for ${parsed.siteUrl || "your domain"}`,
      },
      actorEmail
    );
  }

  if (payload.ga4) {
    const parsed = ga4ConfigSchema.parse(payload.ga4);
    await integrationSettingsRepository.setJson("ga4", parsed, actorEmail);
  }

  if (payload.metaPixel) {
    const parsed = metaPixelConfigSchema.parse(payload.metaPixel);
    await integrationSettingsRepository.setJson("meta_pixel", parsed, actorEmail);
  }

  if (payload.metaGraph) {
    const parsed = metaGraphConfigSchema.parse(payload.metaGraph);
    const existing = await integrationSettingsRepository
      .getJson<StoredMetaGraphRecord>("meta_graph", { bypassCache: true })
      .catch(() => null);
    const encryptedAccessToken = payload.metaGraph.accessToken?.trim()
      ? encryptSecret(payload.metaGraph.accessToken.trim())
      : existing?.encryptedAccessToken;

    await integrationSettingsRepository.setJson(
      "meta_graph",
      {
        enabled: parsed.enabled,
        appId: parsed.appId,
        ...(encryptedAccessToken ? { encryptedAccessToken } : {}),
      },
      actorEmail
    );
  }

  await auditLogsRepository.recordEvent({
    actorUserId,
    action: "INTEGRATIONS_UPDATED",
    entityType: "IntegrationSettings",
    entityId: "integrations",
    summary: "Updated external integration settings.",
    requestId: "",
  });

  workspacePublicCache.invalidatePrefix("public:seo:");
  return getIntegrationsOverview();
}

export async function testIntegrationConnection(
  key: IntegrationKey,
  actorEmail: string
): Promise<IntegrationRuntimeStatus> {
  const overview = await getIntegrationsOverview();
  const now = new Date().toISOString();

  if (key === "gsc") {
    if (!overview.gsc.siteUrl) {
      const err = "Search Console siteUrl is required.";
      await saveRuntimeStatus("gsc", { connectionStatus: "error", lastError: err }, actorEmail);
      await integrationLogsRepository.record({
        integrationName: "gsc",
        action: "test_connection",
        status: "error",
        message: err,
      });
      return (await getIntegrationsOverview()).statuses.find((s) => s.key === "gsc")!;
    }

    try {
      const auth = getGoogleAuthClient();
      const searchconsole = google.searchconsole({ version: "v1", auth });
      const siteRes = await searchconsole.sites.get({ siteUrl: overview.gsc.siteUrl });
      const perm = siteRes.data.permissionLevel;
      const isVerified = Boolean(perm && perm !== "siteUnverifiedUser");

      await integrationSettingsRepository.setJson(
        "gsc",
        { ...overview.gsc, enabled: true, verified: isVerified },
        actorEmail
      );
      await saveRuntimeStatus(
        "gsc",
        {
          connectionStatus: isVerified ? "connected" : "error",
          lastSyncAt: now,
          lastError: isVerified ? "" : `Property permission level: ${perm ?? "unverified"}`,
        },
        actorEmail
      );
      await integrationLogsRepository.record({
        integrationName: "gsc",
        action: "test_connection",
        status: isVerified ? "success" : "warning",
        message: `Search Console sites.get returned permissionLevel=${perm ?? "unknown"}.`,
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Search Console API error";
      await integrationSettingsRepository.setJson(
        "gsc",
        { ...overview.gsc, verified: false },
        actorEmail
      );
      await saveRuntimeStatus("gsc", { connectionStatus: "error", lastError: msg }, actorEmail);
      await integrationLogsRepository.record({
        integrationName: "gsc",
        action: "test_connection",
        status: "error",
        message: msg,
      });
    }
  } else if (key === "ga4") {
    const valid = Boolean(overview.ga4.measurementId);
    const status: IntegrationMetaStatusRecord = valid
      ? { connectionStatus: "connected", lastSyncAt: now, lastError: "" }
      : { connectionStatus: "error", lastError: "Measurement ID (G-...) is missing." };
    await saveRuntimeStatus("ga4", status, actorEmail);
    await integrationLogsRepository.record({
      integrationName: "ga4",
      action: "test_connection",
      status: valid ? "success" : "error",
      message: valid
        ? `GA4 Measurement ID ${overview.ga4.measurementId} validated.`
        : "GA4 Measurement ID missing.",
    });
  } else if (key === "meta_pixel") {
    const valid = Boolean(overview.metaPixel.pixelId);
    const status: IntegrationMetaStatusRecord = valid
      ? { connectionStatus: "connected", lastSyncAt: now, lastError: "" }
      : { connectionStatus: "error", lastError: "Meta Pixel ID is missing." };
    await saveRuntimeStatus("meta_pixel", status, actorEmail);
    await integrationLogsRepository.record({
      integrationName: "meta_pixel",
      action: "test_connection",
      status: valid ? "success" : "error",
      message: valid
        ? `Meta Pixel ${overview.metaPixel.pixelId} validated (client-side tracking only).`
        : "Meta Pixel ID missing.",
    });
  } else if (key === "meta_graph") {
    const env = getServerEnv();
    const rawStored = await integrationSettingsRepository
      .getJson<StoredMetaGraphRecord>("meta_graph", { bypassCache: true })
      .catch(() => null);
    const token =
      env.META_GRAPH_ACCESS_TOKEN ||
      (rawStored?.encryptedAccessToken ? decryptSecret(rawStored.encryptedAccessToken) : "");

    if (!overview.metaGraph.appId || !token) {
      const msg =
        "Meta Graph API requires both App ID and a server-side Graph Access Token (Meta Pixel ID does not grant Graph API access).";
      await saveRuntimeStatus("meta_graph", { connectionStatus: "error", lastError: msg }, actorEmail);
      await integrationLogsRepository.record({
        integrationName: "meta_graph",
        action: "test_connection",
        status: "error",
        message: msg,
      });
    } else {
      try {
        const res = await fetch(
          `https://graph.facebook.com/v20.0/me?access_token=${encodeURIComponent(token)}`
        );
        if (!res.ok) {
          throw new Error(`Meta Graph API responded with HTTP ${res.status}`);
        }
        await saveRuntimeStatus(
          "meta_graph",
          { connectionStatus: "connected", lastSyncAt: now, lastError: "" },
          actorEmail
        );
        await integrationLogsRepository.record({
          integrationName: "meta_graph",
          action: "test_connection",
          status: "success",
          message: "Meta Graph API token verified.",
        });
      } catch (error) {
        const msg = error instanceof Error ? error.message : "Meta Graph API check failed";
        await saveRuntimeStatus(
          "meta_graph",
          { connectionStatus: "error", lastError: msg },
          actorEmail
        );
        await integrationLogsRepository.record({
          integrationName: "meta_graph",
          action: "test_connection",
          status: "error",
          message: msg,
        });
      }
    }
  }

  return (await getIntegrationsOverview()).statuses.find((s) => s.key === key)!;
}

export async function submitSitemapToGsc(actorEmail: string): Promise<{
  submitted: boolean;
  sitemapUrl: string;
  message: string;
}> {
  const overview = await getIntegrationsOverview();
  if (!overview.gsc.siteUrl) {
    throw new Error("Configure Google Search Console siteUrl before submitting sitemap.");
  }

  const cleanSite = overview.gsc.siteUrl.replace(/\/$/, "");
  const sitemapUrl = `${cleanSite}/sitemap.xml`;

  try {
    const auth = getGoogleAuthClient();
    const searchconsole = google.searchconsole({ version: "v1", auth });
    await searchconsole.sitemaps.submit({
      siteUrl: overview.gsc.siteUrl,
      feedpath: sitemapUrl,
    });

    const now = new Date().toISOString();
    await integrationSettingsRepository.setJson(
      "gsc",
      { ...overview.gsc, lastSitemapSubmittedAt: now },
      actorEmail
    );
    await saveRuntimeStatus(
      "gsc",
      { connectionStatus: "connected", lastSyncAt: now, lastError: "" },
      actorEmail
    );
    await integrationLogsRepository.record({
      integrationName: "gsc",
      action: "submit_sitemap",
      status: "success",
      message: `Submitted ${sitemapUrl} to Google Search Console.`,
    });

    return {
      submitted: true,
      sitemapUrl,
      message: `Google Search Console accepted sitemap ${sitemapUrl}.`,
    };
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Sitemap submission failed";
    await saveRuntimeStatus("gsc", { connectionStatus: "error", lastError: msg }, actorEmail);
    await integrationLogsRepository.record({
      integrationName: "gsc",
      action: "submit_sitemap",
      status: "error",
      message: msg,
    });
    throw error;
  }
}

export async function disconnectIntegration(
  key: IntegrationKey,
  actorUserId: string,
  actorEmail: string
): Promise<void> {
  const overview = await getIntegrationsOverview();

  if (key === "gsc") {
    await integrationSettingsRepository.setJson(
      "gsc",
      { ...overview.gsc, enabled: false, verified: false },
      actorEmail
    );
  } else if (key === "ga4") {
    await integrationSettingsRepository.setJson(
      "ga4",
      { ...overview.ga4, enabled: false },
      actorEmail
    );
  } else if (key === "meta_pixel") {
    await integrationSettingsRepository.setJson(
      "meta_pixel",
      { ...overview.metaPixel, enabled: false },
      actorEmail
    );
  } else if (key === "meta_graph") {
    await integrationSettingsRepository.setJson(
      "meta_graph",
      { enabled: false, appId: overview.metaGraph.appId },
      actorEmail
    );
  }

  await saveRuntimeStatus(
    key,
    { connectionStatus: "disconnected", lastError: "" },
    actorEmail
  );
  await integrationLogsRepository.record({
    integrationName: key,
    action: "disconnect",
    status: "warning",
    message: `Disconnected ${key} integration.`,
  });
  await auditLogsRepository.recordEvent({
    actorUserId,
    action: "INTEGRATION_DISCONNECTED",
    entityType: "IntegrationSettings",
    entityId: key,
    summary: `Disconnected ${key}.`,
    requestId: "",
  });
}
