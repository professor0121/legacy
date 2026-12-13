import { afterEach, describe, expect, it, vi } from "vitest";
import { resetServerEnvCache } from "@/config/env";
import { renderEmailTemplate } from "@/lib/email/templates";
import { AsyncJobQueue } from "@/lib/queue/async-job-queue";
import { decryptSecret, encryptSecret } from "@/lib/security/crypto-secrets";

vi.mock("@/repositories/settings.repository", () => ({
  emailSettingsRepository: {
    getJson: async () => ({
      host: "smtp.example.com",
      port: 587,
      secure: false,
      username: "mailer",
      senderName: "WorkspacePress",
      senderEmail: "noreply@example.com",
      encryptedPass: "v1:deadbeef:deadbeef:deadbeef",
    }),
    setJson: async () => ({}),
  },
  siteSettingsRepository: {
    getJson: async () => ({}),
    setJson: async () => ({}),
  },
}));

vi.mock("@/repositories/integration-logs.repository", () => ({
  integrationLogsRepository: { record: async () => ({}) },
}));

import { getPublicSmtpSettings } from "@/services/email.service";

describe("Phase 8 Email, Secret Encryption, Templates, and Async Queue", () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
    resetServerEnvCache();
  });

  it("encrypts and decrypts secrets with AES-256-GCM and rejects tampering", () => {
    process.env.SESSION_SECRET = "k".repeat(64);
    resetServerEnvCache();

    const encrypted = encryptSecret("super-smtp-app-password");
    expect(encrypted.startsWith("v1:")).toBe(true);
    expect(encrypted).not.toContain("super-smtp-app-password");
    expect(decryptSecret(encrypted)).toBe("super-smtp-app-password");

    const tampered = `${encrypted.slice(0, -2)}00`;
    expect(() => decryptSecret(tampered)).toThrow();
  });

  it("escapes HTML in rendered email templates", () => {
    const rendered = renderEmailTemplate("new_comment", {
      siteName: "WorkspacePress",
      authorName: "<script>alert(1)</script>",
      postTitle: "Test Post",
    });
    expect(rendered.html).not.toContain("<script>");
    expect(rendered.html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
  });

  it("never exposes SMTP passwords in getPublicSmtpSettings()", async () => {
    process.env.SMTP_PASS = "raw-env-secret-password";
    resetServerEnvCache();

    const publicSettings = await getPublicSmtpSettings();
    expect(publicSettings.hasConfiguredPassword).toBe(true);
    expect(publicSettings.isConfigured).toBe(false);
    expect(JSON.stringify(publicSettings)).not.toContain("raw-env-secret-password");
    expect(JSON.stringify(publicSettings)).not.toContain("encryptedPass");
  });

  it("retries transient failures in AsyncJobQueue", async () => {
    const queue = new AsyncJobQueue(10);
    let runs = 0;

    const job = await queue.runNow(
      "test-email",
      async () => {
        runs += 1;
        if (runs < 2) throw new Error("Temporary SMTP timeout");
      },
      { maxAttempts: 3, baseDelayMs: 5 }
    );

    expect(job.status).toBe("completed");
    expect(job.attempts).toBe(2);
  });
});
