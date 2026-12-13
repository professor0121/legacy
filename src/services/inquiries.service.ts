import "server-only";
import { randomUUID } from "node:crypto";
import { checkGoogleWorkspaceConfig, getAllowedAdminEmails } from "@/config/env";
import { auditLogsRepository } from "@/repositories/audit-logs.repository";
import { notificationsRepository } from "@/repositories/notifications.repository";
import { siteSettingsRepository } from "@/repositories/settings.repository";
import { usersRepository } from "@/repositories/users.repository";
import { queueTemplatedEmail } from "@/services/email.service";

export interface ContactInquiryRecord {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: "new" | "read" | "archived";
  createdAt: string;
}

const CONTACT_INQUIRIES_KEY = "contact_inquiries";
const MAX_STORED_INQUIRIES = 200;

export async function listContactInquiries(): Promise<ContactInquiryRecord[]> {
  if (!checkGoogleWorkspaceConfig().configured) return [];
  const stored = await siteSettingsRepository
    .getJson<ContactInquiryRecord[]>(CONTACT_INQUIRIES_KEY, { bypassCache: true })
    .catch(() => null);
  if (!Array.isArray(stored)) return [];
  return [...stored].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function recordContactInquiry(input: {
  name: string;
  email: string;
  subject: string;
  message: string;
}): Promise<ContactInquiryRecord> {
  const entry: ContactInquiryRecord = {
    id: randomUUID(),
    name: input.name.trim(),
    email: input.email.trim().toLowerCase(),
    subject: input.subject.trim(),
    message: input.message.trim(),
    status: "new",
    createdAt: new Date().toISOString(),
  };

  if (!checkGoogleWorkspaceConfig().configured) {
    return entry;
  }

  const existing = await listContactInquiries();
  const next = [entry, ...existing].slice(0, MAX_STORED_INQUIRIES);

  await siteSettingsRepository.setJson(CONTACT_INQUIRIES_KEY, next, "public-contact");

  await auditLogsRepository
    .recordEvent({
      actorUserId: "public-visitor",
      action: "CONTACT_FORM_SUBMITTED",
      entityType: "Contact",
      entityId: entry.id,
      summary: `Contact inquiry from ${entry.name} (${entry.email}): ${entry.subject}`,
      requestId: "",
    })
    .catch(() => undefined);

  // Notify active staff users in Admin Notifications & optional email
  const users = await usersRepository.listAll({ bypassCache: true }).catch(() => []);
  const activeUsers = users.filter((u) => u.status === "active");

  await Promise.all(
    activeUsers.slice(0, 10).map((user) =>
      notificationsRepository
        .create({
          recipientUserId: user.id,
          type: "contact_inquiry",
          title: `New message: ${entry.subject}`,
          message: `From ${entry.name} (${entry.email}): ${entry.message.slice(0, 220)}`,
          targetUrl: "/admin/inquiries",
        })
        .catch(() => undefined)
    )
  );

  const general = await siteSettingsRepository
    .getJson<Record<string, string>>("general", { bypassCache: true })
    .catch(() => null);
  const recipientEmail =
    general?.contactEmail?.trim() || getAllowedAdminEmails()[0] || activeUsers[0]?.email;

  if (recipientEmail) {
    queueTemplatedEmail({
      to: recipientEmail,
      template: "security_alert",
      params: {
        alertTitle: `New Contact Message: ${entry.subject}`,
        alertSummary: `From ${entry.name} (${entry.email}) — ${entry.message}`,
      },
    });
  }

  return entry;
}

export async function updateContactInquiryStatus(
  id: string,
  status: "new" | "read" | "archived",
  actorId: string
): Promise<ContactInquiryRecord[]> {
  const existing = await listContactInquiries();
  const updated = existing.map((item) => (item.id === id ? { ...item, status } : item));
  await siteSettingsRepository.setJson(CONTACT_INQUIRIES_KEY, updated, actorId);
  return updated;
}

export async function deleteContactInquiry(
  id: string,
  actorId: string
): Promise<ContactInquiryRecord[]> {
  const existing = await listContactInquiries();
  const filtered = existing.filter((item) => item.id !== id);
  await siteSettingsRepository.setJson(CONTACT_INQUIRIES_KEY, filtered, actorId);
  return filtered;
}
