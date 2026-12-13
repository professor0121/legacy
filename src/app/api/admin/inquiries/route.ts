import { NextResponse } from "next/server";
import { z } from "zod";
import { handleAdminApiError } from "@/lib/http/api-error";
import { assertSameOrigin } from "@/lib/security/csrf";
import { requirePermission } from "@/services/auth.service";
import {
  deleteContactInquiry,
  listContactInquiries,
  updateContactInquiryStatus,
} from "@/services/inquiries.service";

export const dynamic = "force-dynamic";

const patchSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["new", "read", "archived"]),
});

const deleteSchema = z.object({
  id: z.string().min(1),
});

export async function GET() {
  try {
    await requirePermission("settings", "view");
    const inquiries = await listContactInquiries();
    return NextResponse.json(
      {
        inquiries,
        unreadCount: inquiries.filter((i) => i.status === "new").length,
      },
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
    const body = patchSchema.parse(await request.json());
    const inquiries = await updateContactInquiryStatus(body.id, body.status, ctx.user.id);
    return NextResponse.json({ inquiries }, { status: 200 });
  } catch (error) {
    return handleAdminApiError(error);
  }
}

export async function DELETE(request: Request) {
  try {
    assertSameOrigin(request);
    const ctx = await requirePermission("settings", "edit");
    const body = deleteSchema.parse(await request.json());
    const inquiries = await deleteContactInquiry(body.id, ctx.user.id);
    return NextResponse.json({ inquiries }, { status: 200 });
  } catch (error) {
    return handleAdminApiError(error);
  }
}
