"use client";

import { MessageSquare } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { PublicCommentDto } from "@/services/public-content.service";

export function CommentsSection({
  postId,
  allowComments,
  initialComments,
}: {
  postId: string;
  allowComments: boolean;
  initialComments: PublicCommentDto[];
}) {
  const [guestName, setGuestName] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [body, setBody] = useState("");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function submitComment(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ postId, guestName, guestEmail, body }),
      });
      const json = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) {
        setStatusMsg(json.error ?? "Failed to submit comment.");
      } else {
        setGuestName("");
        setGuestEmail("");
        setBody("");
        setStatusMsg(json.message ?? "Comment submitted for moderation.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="space-y-6 border-t border-border pt-8">
      <div className="flex items-center gap-2">
        <MessageSquare className="h-5 w-5" />
        <h2 className="text-xl font-bold">Comments ({initialComments.length})</h2>
      </div>

      {initialComments.length === 0 ? (
        <p className="text-sm text-muted-foreground">No comments yet. Be the first to share your thoughts.</p>
      ) : (
        <div className="space-y-3">
          {initialComments.map((comment) => (
            <Card key={comment.id}>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-foreground">{comment.authorName}</span>
                  <span className="text-muted-foreground">
                    {new Date(comment.createdAt).toLocaleDateString()}
                  </span>
                </div>
              </CardHeader>
              <CardContent className="text-sm whitespace-pre-wrap">{comment.body}</CardContent>
            </Card>
          ))}
        </div>
      )}

      {allowComments ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Leave a Comment</CardTitle>
            <CardDescription>
              Comments are reviewed before appearing publicly.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={submitComment} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  required
                  placeholder="Your Name"
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                />
                <input
                  type="email"
                  required
                  placeholder="Your Email (not published)"
                  value={guestEmail}
                  onChange={(e) => setGuestEmail(e.target.value)}
                  className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                />
              </div>
              <textarea
                rows={4}
                required
                placeholder="Write your comment..."
                value={body}
                onChange={(e) => setBody(e.target.value)}
                className="w-full rounded-md border border-input bg-background p-3 text-sm"
              />
              {statusMsg ? <p className="text-xs text-muted-foreground">{statusMsg}</p> : null}
              <Button type="submit" disabled={submitting}>
                {submitting ? "Submitting..." : "Post Comment"}
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : (
        <p className="text-xs text-muted-foreground">Comments are closed for this post.</p>
      )}
    </section>
  );
}
