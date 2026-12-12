import { NextResponse } from "next/server";
import { z } from "zod";
import { handleAdminApiError } from "@/lib/http/api-error";
import { assertSameOrigin } from "@/lib/security/csrf";
import { notificationsRepository } from "@/repositories/notifications.repository";
import { uuidSchema } from "@/schemas/google-record.schema";
import { requireAdminDashboard } from "@/services/auth.service";

export const dynamic = "force-dynamic";

const markSchema = z.object({
  id: uuidSchema.optional(),
  markAllRead: z.boolean().optional(),
  isRead: z.boolean().default(true),
});

const deleteSchema = z.object({
  id: uuidSchema,
});

export async function GET() {
  try {
    const ctx = await requireAdminDashboard();
    const notifications = await notificationsRepository.listForUser(ctx.user.id);
    const unreadCount = notifications.filter((n) => !n.isRead).length;
    return NextResponse.json(
      { notifications, unreadCount },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    return handleAdminApiError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    assertSameOrigin(request);
    const ctx = await requireAdminDashboard();
    const body = markSchema.parse(await request.json());

    if (body.markAllRead) {
      const items = await notificationsRepository.listForUser(ctx.user.id);
      for (const item of items) {
        if (!item.isRead) {
          await notificationsRepository.setReadStatus(item.id, true);
        }
      }
      return NextResponse.json({ updatedAll: true }, { status: 200 });
    }

    if (!body.id) {
      return NextResponse.json({ error: "Notification id is required." }, { status: 400 });
    }

    const existing = await notificationsRepository.findByKey(body.id, { bypassCache: true });
    if (!existing || existing.recipientUserId !== ctx.user.id) {
      return NextResponse.json({ error: "Notification not found." }, { status: 404 });
    }

    const updated = await notificationsRepository.setReadStatus(body.id, body.isRead);
    return NextResponse.json({ notification: updated }, { status: 200 });
  } catch (error) {
    return handleAdminApiError(error);
  }
}

export async function DELETE(request: Request) {
  try {
    assertSameOrigin(request);
    const ctx = await requireAdminDashboard();
    const body = deleteSchema.parse(await request.json());

    const existing = await notificationsRepository.findByKey(body.id, { bypassCache: true });
    if (!existing || existing.recipientUserId !== ctx.user.id) {
      return NextResponse.json({ error: "Notification not found." }, { status: 404 });
    }

    await notificationsRepository.deleteByKey(body.id);
    return NextResponse.json({ deleted: true }, { status: 200 });
  } catch (error) {
    return handleAdminApiError(error);
  }
}
