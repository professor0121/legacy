"use client";

import { AlertCircle, CheckCircle2, Send } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function ContactForm() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, subject, message }),
      });
      const json = (await res.json()) as {
        message?: string;
        error?: string;
        issues?: Array<{ message: string }>;
      };
      if (!res.ok) {
        const detail = json.issues?.[0]?.message || json.error || "Unable to submit message.";
        setFeedback({ type: "error", text: detail });
      } else {
        setName("");
        setEmail("");
        setSubject("");
        setMessage("");
        setFeedback({
          type: "success",
          text:
            json.message ??
            "Thank you for reaching out. Your message has been saved and delivered to our team.",
        });
      }
    } catch {
      setFeedback({
        type: "error",
        text: "Network error while sending your message. Please try again.",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Send a Message</CardTitle>
        <CardDescription>
          Questions, editorial pitches, or feedback? Fill out the form below and our team will
          review it shortly.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              type="text"
              required
              placeholder="Your Name"
              aria-label="Your Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-10 rounded-md border border-input bg-background px-3 text-sm"
            />
            <input
              type="email"
              required
              placeholder="Your Email"
              aria-label="Your Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-10 rounded-md border border-input bg-background px-3 text-sm"
            />
          </div>
          <input
            type="text"
            required
            placeholder="Subject"
            aria-label="Subject"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
          />
          <textarea
            rows={5}
            required
            placeholder="How can we help?"
            aria-label="Message"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="w-full rounded-md border border-input bg-background p-3 text-sm"
          />
          {feedback ? (
            <div
              role="status"
              className={
                feedback.type === "success"
                  ? "flex items-start gap-2 rounded-md border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2.5 text-sm text-emerald-700 dark:text-emerald-300"
                  : "flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive"
              }
            >
              {feedback.type === "success" ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              )}
              <span>{feedback.text}</span>
            </div>
          ) : null}
          <Button type="submit" disabled={busy} className="gap-2">
            <Send className="h-4 w-4" />
            {busy ? "Sending..." : "Send Message"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
