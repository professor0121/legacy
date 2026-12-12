import { beforeEach, describe, expect, it, vi } from "vitest";

const integrationStore = new Map<string, unknown>();

vi.mock("@/repositories/settings.repository", () => ({
  integrationSettingsRepository: {
    getJson: async (key: string) => integrationStore.get(key) ?? null,
    setJson: async (key: string, value: unknown) => {
      integrationStore.set(key, value);
      return {};
    },
  },
  seoSettingsRepository: { getJson: async () => null },
  siteSettingsRepository: { getJson: async () => null },
}));

vi.mock("@/repositories/integration-logs.repository", () => ({
  integrationLogsRepository: { record: async () => ({}) },
}));

vi.mock("@/repositories/audit-logs.repository", () => ({
  auditLogsRepository: { recordEvent: async () => ({}) },
}));

vi.mock("@/lib/google/auth", () => ({
  getGoogleAuthClient: () => ({}),
}));

import {
  ga4ConfigSchema,
  getIntegrationsOverview,
  metaPixelConfigSchema,
  saveIntegrationConfig,
  testIntegrationConnection,
} from "@/services/integrations.service";

describe("Phase 9 External Integrations", () => {
  beforeEach(() => {
    integrationStore.clear();
    delete process.env.META_GRAPH_ACCESS_TOKEN;
  });

  it("validates GA4 Measurement IDs and numeric Meta Pixel IDs", () => {
    expect(ga4ConfigSchema.safeParse({ measurementId: "G-12345ABC" }).success).toBe(true);
    expect(ga4ConfigSchema.safeParse({ measurementId: "UA-123" }).success).toBe(false);

    expect(metaPixelConfigSchema.safeParse({ pixelId: "1234567890" }).success).toBe(true);
    expect(metaPixelConfigSchema.safeParse({ pixelId: "not-numeric" }).success).toBe(false);
  });

  it("separates Meta Pixel from Meta Graph API and never leaks Graph tokens", async () => {
    await saveIntegrationConfig(
      {
        metaPixel: {
          enabled: true,
          pixelId: "9988776655",
          domainVerificationCode: "verify-xyz",
          trackPageView: true,
          trackViewContent: true,
          trackSearch: true,
          consentRequired: true,
        },
        metaGraph: {
          enabled: true,
          appId: "app-123",
        },
      },
      "user-1",
      "admin@example.com"
    );

    const graphStatus = await testIntegrationConnection("meta_graph", "admin@example.com");
    expect(graphStatus.connectionStatus).toBe("error");
    expect(graphStatus.lastError).toContain("Pixel ID does not grant Graph API access");

    process.env.SESSION_SECRET = "z".repeat(64);
    await saveIntegrationConfig(
      {
        metaGraph: {
          enabled: true,
          appId: "app-123",
          accessToken: "secret-meta-graph-token",
        },
      },
      "user-1",
      "admin@example.com"
    );

    const overview = await getIntegrationsOverview();
    expect(overview.metaGraph.hasServerToken).toBe(true);
    expect(JSON.stringify(overview)).not.toContain("secret-meta-graph-token");
    expect(JSON.stringify(overview)).not.toContain("encryptedAccessToken");
  });

  it("prevents forging Search Console verified=true through config save", async () => {
    await saveIntegrationConfig(
      {
        gsc: {
          enabled: true,
          siteUrl: "https://example.com",
          verificationMetaToken: "tok",
          dnsTxtGuidance: "",
          verified: true, // attempted forge
          lastSitemapSubmittedAt: "",
        },
      },
      "user-1",
      "admin@example.com"
    );

    const overview = await getIntegrationsOverview();
    expect(overview.gsc.verified).toBe(false);
  });
});
