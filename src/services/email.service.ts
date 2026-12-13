import "server-only";
import nodemailer from "nodemailer";
import { z } from "zod";
import { checkGoogleWorkspaceConfig, getServerEnv } from "@/config/env";
import { renderEmailTemplate, type EmailTemplateKind } from "@/lib/email/templates";
import { backgroundJobQueue } from "@/lib/queue/async-job-queue";
import { decryptSecret, encryptSecret } from "@/lib/security/crypto-secrets";
import { integrationLogsRepository } from "@/repositories/integration-logs.repository";
import { emailSettingsRepository } from "@/repositories/settings.repository";

export const smtpSettingsSchema = z.object({
  host: z.string().default(""),
  port: z.number().int().min(1).max(65535).default(587),
  secure: z.boolean().default(false),
  username: z.string().default(""),
  senderName: z.string().default("WorkspacePress"),
  senderEmail: z.string().default(""),
  replyTo: z.string().default(""),
});

export type PublicSmtpSettings = z.infer<typeof smtpSettingsSchema> & {
  hasConfiguredPassword: boolean;
  isConfigured: boolean;
};

interface StoredEmailSettingsRecord {
  host?: string;
  port?: number;
  secure?: boolean;
  username?: string;
  senderName?: string;
  senderEmail?: string;
  replyTo?: string;
  encryptedPass?: string;
}

const PLACEHOLDER_SMTP_HOSTS = new Set(["smtp.example.com", "example.com"]);
const PLACEHOLDER_PREFIXES = ["your-", "replace-with-"];

function isConfiguredSmtpValue(value: string): boolean {
  const trimmed = value.trim().toLowerCase();
  if (!trimmed) return false;
  if (PLACEHOLDER_SMTP_HOSTS.has(trimmed)) return false;
  if (trimmed.endsWith("@example.com")) return false;
  return !PLACEHOLDER_PREFIXES.some((prefix) => trimmed.startsWith(prefix));
}

export async function getPublicSmtpSettings(): Promise<PublicSmtpSettings> {
  const env = getServerEnv();
  let stored: StoredEmailSettingsRecord | null = null;

  if (checkGoogleWorkspaceConfig().configured) {
    stored = await emailSettingsRepository
      .getJson<StoredEmailSettingsRecord>("smtp", { bypassCache: true })
      .catch(() => null);
  }

  const host = stored?.host || env.SMTP_HOST || "";
  const port = stored?.port || env.SMTP_PORT || 587;
  const secure =
    typeof stored?.secure === "boolean"
      ? stored.secure
      : env.SMTP_SECURE === "true" || port === 465;
  const username = stored?.username || env.SMTP_USER || "";
  const senderName = stored?.senderName || env.SMTP_FROM_NAME || env.NEXT_PUBLIC_SITE_NAME;
  const senderEmail = stored?.senderEmail || env.SMTP_FROM_EMAIL || username;
  const replyTo = stored?.replyTo || env.SMTP_REPLY_TO || "";
  const hasConfiguredPassword = Boolean(env.SMTP_PASS || stored?.encryptedPass);

  return {
    host,
    port,
    secure,
    username,
    senderName,
    senderEmail,
    replyTo,
    hasConfiguredPassword,
    isConfigured: isConfiguredSmtpValue(host) && isConfiguredSmtpValue(senderEmail),
  };
}

export async function saveSmtpSettings(
  input: z.infer<typeof smtpSettingsSchema> & { password?: string },
  updatedBy: string
): Promise<PublicSmtpSettings> {
  const existing = await emailSettingsRepository
    .getJson<StoredEmailSettingsRecord>("smtp", { bypassCache: true })
    .catch(() => null);

  const encryptedPass =
    input.password && input.password.trim()
      ? encryptSecret(input.password.trim())
      : existing?.encryptedPass;

  await emailSettingsRepository.setJson(
    "smtp",
    {
      host: input.host.trim(),
      port: input.port,
      secure: input.secure,
      username: input.username.trim(),
      senderName: input.senderName.trim(),
      senderEmail: input.senderEmail.trim(),
      replyTo: input.replyTo.trim(),
      ...(encryptedPass ? { encryptedPass } : {}),
    },
    updatedBy
  );

  return getPublicSmtpSettings();
}

async function resolveSmtpPassword(): Promise<string | undefined> {
  const env = getServerEnv();
  if (env.SMTP_PASS) return env.SMTP_PASS;

  if (checkGoogleWorkspaceConfig().configured) {
    const stored = await emailSettingsRepository
      .getJson<StoredEmailSettingsRecord>("smtp", { bypassCache: true })
      .catch(() => null);
    if (stored?.encryptedPass) {
      return decryptSecret(stored.encryptedPass);
    }
  }
  return undefined;
}

export async function isSmtpReady(): Promise<boolean> {
  const settings = await getPublicSmtpSettings();
  return settings.isConfigured;
}

export async function sendTemplatedEmail(input: {
  to: string;
  template: EmailTemplateKind;
  params?: Record<string, string | number | undefined>;
}): Promise<{ sent: boolean; messageId?: string; skippedReason?: string }> {
  const settings = await getPublicSmtpSettings();
  if (!settings.isConfigured) {
    return { sent: false, skippedReason: "SMTP host or sender email is not configured." };
  }

  const password = await resolveSmtpPassword();
  const transporter = nodemailer.createTransport({
    host: settings.host,
    port: settings.port,
    secure: settings.secure,
    auth:
      settings.username && password
        ? { user: settings.username, pass: password }
        : undefined,
  });

  const rendered = renderEmailTemplate(input.template, {
    siteName: settings.senderName,
    ...input.params,
  });

  try {
    const info = await transporter.sendMail({
      from: `"${settings.senderName}" <${settings.senderEmail}>`,
      to: input.to,
      replyTo: settings.replyTo || undefined,
      subject: rendered.subject,
      text: rendered.text,
      html: rendered.html,
    });

    // Log delivery status without logging sensitive message content or OTPs
    if (checkGoogleWorkspaceConfig().configured) {
      await integrationLogsRepository
        .record({
          integrationName: "smtp",
          action: `email:${input.template}`,
          status: "success",
          message: `Delivered ${input.template} to ${input.to} (messageId=${info.messageId}).`,
        })
        .catch(() => undefined);
    }

    return { sent: true, messageId: info.messageId };
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : "SMTP send failed";
    if (checkGoogleWorkspaceConfig().configured) {
      await integrationLogsRepository
        .record({
          integrationName: "smtp",
          action: `email:${input.template}`,
          status: "error",
          message: `Failed ${input.template} to ${input.to}: ${errMsg}`,
        })
        .catch(() => undefined);
    }
    throw error;
  }
}

export function queueTemplatedEmail(input: {
  to: string;
  template: EmailTemplateKind;
  params?: Record<string, string | number | undefined>;
}): string {
  return backgroundJobQueue.enqueue(`email:${input.template}`, async () => {
    const res = await sendTemplatedEmail(input);
    if (!res.sent && res.skippedReason) {
      // No-op when SMTP is intentionally unconfigured
      return;
    }
  });
}
