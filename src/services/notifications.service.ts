import "server-only";
import { z } from "zod";
import { backgroundJobQueue } from "@/lib/queue/async-job-queue";
import { notificationsRepository } from "@/repositories/notifications.repository";
import { siteSettingsRepository } from "@/repositories/settings.repository";
import { usersRepository } from "@/repositories/users.repository";
import { sendTemplatedEmail } from "@/services/email.service";

export const notificationPreferencesSchema = z.object({
  emailOnNewComment: z.boolean().default(true),
  emailOnSecurityAlert: z.boolean().default(true),
  emailOnContentWorkflow: z.boolean().default(true),
  inAppEnabled: z.boolean().default(true),
});

export type NotificationPreferences = z.infer<typeof notificationPreferencesSchema>;

export async function getUserNotificationPreferences(
  userId: string
): Promise<NotificationPreferences> {
  const saved = await siteSettingsRepository
    .getJson<Record<string, unknown>>(`notification_prefs_${userId}`, { bypassCache: true })
    .catch(() => null);
  return notificationPreferencesSchema.parse(saved ?? {});
}

export async function saveUserNotificationPreferences(
  userId: string,
  prefs: NotificationPreferences,
  updatedBy: string
): Promise<NotificationPreferences> {
  const parsed = notificationPreferencesSchema.parse(prefs);
  await siteSettingsRepository.setJson(`notification_prefs_${userId}`, parsed, updatedBy);
  return parsed;
}

export async function notifyUser(input: {
  recipientUserId: string;
  recipientEmail?: string;
  type: "admin_alert" | "security" | "content_workflow" | "user_activity";
  title: string;
  message: string;
  targetUrl?: string;
  emailTemplate?: "security_alert" | "new_comment" | "post_published";
  emailParams?: Record<string, string | number | undefined>;
}): Promise<void> {
  const prefs = await getUserNotificationPreferences(input.recipientUserId);

  if (prefs.inAppEnabled) {
    await notificationsRepository.create({
      recipientUserId: input.recipientUserId,
      type: input.type,
      title: input.title,
      message: input.message,
      targetUrl: input.targetUrl ?? "/admin/notifications",
    });
  }

  const wantsEmail =
    (input.type === "security" && prefs.emailOnSecurityAlert) ||
    (input.type === "content_workflow" && prefs.emailOnContentWorkflow) ||
    (input.type === "admin_alert" && prefs.emailOnNewComment);

  if (wantsEmail && input.recipientEmail && input.emailTemplate) {
    await sendTemplatedEmail({
      to: input.recipientEmail,
      template: input.emailTemplate,
      params: input.emailParams,
    }).catch(() => undefined);
  }
}

export function queueAdminStaffNotification(input: {
  type: "admin_alert" | "security" | "content_workflow" | "user_activity";
  title: string;
  message: string;
  targetUrl?: string;
  emailTemplate?: "security_alert" | "new_comment" | "post_published";
  emailParams?: Record<string, string | number | undefined>;
}): string {
  return backgroundJobQueue.enqueue(`notify:${input.type}`, async () => {
    const users = await usersRepository.listAll({ bypassCache: true });
    const activeUsers = users.filter((u) => u.status === "active").slice(0, 5);
    for (const user of activeUsers) {
      await notifyUser({
        recipientUserId: user.id,
        recipientEmail: user.email,
        ...input,
      });
    }
  });
}
