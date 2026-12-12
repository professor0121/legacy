import { NextResponse } from "next/server";
import { z } from "zod";
import { handleAdminApiError } from "@/lib/http/api-error";
import { assertSameOrigin } from "@/lib/security/csrf";
import { auditLogsRepository } from "@/repositories/audit-logs.repository";
import {
  navigationSettingsRepository,
  siteSettingsRepository,
  themeSettingsRepository,
} from "@/repositories/settings.repository";
import { requirePermission } from "@/services/auth.service";

export const dynamic = "force-dynamic";

const menuItemSchema = z.object({
  label: z.string().min(1).max(80),
  href: z.string().min(1).max(300),
});

const updateSettingsSchema = z.object({
  general: z.object({
    siteName: z.string().min(1).max(120),
    tagline: z.string().max(250).default(""),
    siteUrl: z.string().url(),
    contactEmail: z.string().default(""),
    footerText: z.string().max(500).default(""),
    copyrightText: z.string().max(200).default(""),
    defaultLanguage: z.string().default("en"),
    timezone: z.string().default("UTC"),
  }),
  theme: z.object({
    defaultMode: z.enum(["light", "dark", "system"]).default("system"),
    primaryColor: z.string().default("#1d4ed8"),
    accentColor: z.string().default("#0f766e"),
  }),
  menus: z.object({
    header: z.array(menuItemSchema),
    footer: z.array(menuItemSchema),
  }),
});

export async function GET() {
  try {
    await requirePermission("settings", "view");
    const [general, theme, menus] = await Promise.all([
      siteSettingsRepository.getJson("general", { bypassCache: true }),
      themeSettingsRepository.getJson("theme", { bypassCache: true }),
      navigationSettingsRepository.getJson("menus", { bypassCache: true }),
    ]);
    return NextResponse.json(
      { general, theme, menus },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    return handleAdminApiError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    assertSameOrigin(request);
    const ctx = await requirePermission("settings", "edit");
    const body = updateSettingsSchema.parse(await request.json());

    await Promise.all([
      siteSettingsRepository.setJson("general", body.general, ctx.user.email),
      themeSettingsRepository.setJson("theme", body.theme, ctx.user.email),
      navigationSettingsRepository.setJson("menus", body.menus, ctx.user.email),
    ]);

    await auditLogsRepository.recordEvent({
      actorUserId: ctx.user.id,
      action: "SITE_SETTINGS_UPDATED",
      entityType: "SiteSettings",
      entityId: "general",
      summary: `Updated Site, Theme, and Navigation settings.`,
      requestId: "",
    });

    return NextResponse.json({ saved: true }, { status: 200 });
  } catch (error) {
    return handleAdminApiError(error);
  }
}
