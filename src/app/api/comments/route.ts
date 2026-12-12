import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin } from "@/lib/security/csrf";
import { authRateLimiter, getClientIp } from "@/lib/security/rate-limit";
import { commentsRepository } from "@/repositories/comments.repository";
import { postsRepository } from "@/repositories/posts.repository";
import { uuidSchema } from "@/schemas/google-record.schema";
import { getCurrentAuthContext, handleAuthRouteError } from "@/services/auth.service";
import { queueAdminStaffNotification } from "@/services/notifications.service";

const submitCommentSchema = z.object({
  postId: uuidSchema,
  parentCommentId: z.string().optional(),
  guestName: z.string().trim().min(1).max(120),
  guestEmail: z.string().trim().email(),
  body: z.string().trim().min(2).max(4000),
});

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);

    const ip = getClientIp(request);
    const limit = authRateLimiter.check(`comments:ip:${ip}`, 10, 15 * 60 * 1000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Too many comments submitted. Please wait before trying again." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
      );
    }

    const parsed = submitCommentSchema.parse(await request.json());
    const post = await postsRepository.findByKey(parsed.postId);

    if (!post || post.status !== "published" || post.visibility !== "public") {
      return NextResponse.json({ error: "Post not found." }, { status: 404 });
    }
    if (!post.allowComments) {
      return NextResponse.json({ error: "Comments are disabled for this post." }, { status: 403 });
    }

    const ctx = await getCurrentAuthContext();
    await commentsRepository.create({
      postId: post.id,
      parentCommentId: parsed.parentCommentId ?? "",
      authorUserId: ctx?.user.id ?? "",
      guestName: parsed.guestName,
      guestEmail: parsed.guestEmail,
      body: parsed.body,
      status: "pending",
    });

    queueAdminStaffNotification({
      type: "admin_alert",
      title: "New Comment Pending Moderation",
      message: `${parsed.guestName} commented on "${post.title}".`,
      targetUrl: "/admin/comments",
      emailTemplate: "new_comment",
      emailParams: { postTitle: post.title, authorName: parsed.guestName },
    });

    return NextResponse.json(
      { message: "Thank you! Your comment has been submitted for moderation." },
      { status: 201 }
    );
  } catch (error) {
    return handleAuthRouteError(error);
  }
}
