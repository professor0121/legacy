import { NextResponse } from "next/server";
import { z } from "zod";
import { handleAdminApiError } from "@/lib/http/api-error";
import { assertSameOrigin } from "@/lib/security/csrf";
import { requirePermission } from "@/services/auth.service";
import { sendTemplatedEmail } from "@/services/email.service";

const testEmailSchema = z.object({
  to: z.string().trim().email(),
});

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    await requirePermission("settings", "edit");
    const body = testEmailSchema.parse(await request.json());

    const result = await sendTemplatedEmail({
      to: body.to,
      template: "test_email",
    });

    if (!result.sent) {
      return NextResponse.json(
        { error: result.skippedReason ?? "SMTP is not configured." },
        { status: 400 }
      );
    }

    return NextResponse.json({ sent: true, messageId: result.messageId }, { status: 200 });
  } catch (error) {
    return handleAdminApiError(error);
  }
}
