import { NextResponse } from "next/server";
import { handleAdminApiError } from "@/lib/http/api-error";
import { assertSameOrigin } from "@/lib/security/csrf";
import { requireAdminDashboard } from "@/services/auth.service";
import {
  getUserNotificationPreferences,
  notificationPreferencesSchema,
  saveUserNotificationPreferences,
} from "@/services/notifications.service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const ctx = await requireAdminDashboard();
    const preferences = await getUserNotificationPreferences(ctx.user.id);
    return NextResponse.json({ preferences }, { status: 200 });
  } catch (error) {
    return handleAdminApiError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    assertSameOrigin(request);
    const ctx = await requireAdminDashboard();
    const body = notificationPreferencesSchema.parse(await request.json());
    const preferences = await saveUserNotificationPreferences(ctx.user.id, body, ctx.user.email);
    return NextResponse.json({ preferences }, { status: 200 });
  } catch (error) {
    return handleAdminApiError(error);
  }
}
