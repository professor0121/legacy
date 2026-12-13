"use client";

import { ArrowRight, CheckCircle2, Sparkles } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";

interface ConversionCtaBannerProps {
  variant: "mid-page" | "footer-banner";
  siteName: string;
}

export function ConversionCtaBanner({ variant, siteName }: ConversionCtaBannerProps) {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "submitting" | "done" | "error">("idle");
  const [feedback, setFeedback] = useState<string | null>(null);

  async function handleSubscribe(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) return;
    setStatus("submitting");
    setFeedback(null);

    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Newsletter Subscriber",
          email: email.trim(),
          subject: `Newsletter Subscription (${siteName})`,
          message: `Subscribed via ${variant} editorial CTA banner on ${siteName}.`,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setStatus("error");
        setFeedback(json.error ?? "Unable to subscribe right now.");
        return;
      }
      setStatus("done");
      setEmail("");
      setFeedback("You're subscribed! Thanks for joining.");
    } catch {
      setStatus("error");
      setFeedback("Network error while subscribing. Please try again.");
    }
  }

  if (variant === "mid-page") {
    return (
      <section className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="relative overflow-hidden rounded-2xl border border-primary/25 bg-gradient-to-r from-primary/10 via-accent/60 to-card p-6 sm:p-10">
          <div className="grid items-center gap-8 lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-7">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/15 px-3 py-1 text-xs font-semibold text-primary">
                <Sparkles className="h-3.5 w-3.5" />
                Weekly Editorial Brief
              </span>
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Stay ahead with actionable guides &amp; industry news
              </h2>
              <p className="max-w-xl text-sm text-muted-foreground">
                Join readers getting curated playbooks, SEO teardowns, and technical deep dives
                straight to their inbox.
              </p>
              <div className="flex flex-wrap gap-x-5 gap-y-1 pt-1 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <CheckCircle2 className="h-3.5 w-3.5 text-primary" />
                  100% free &amp; practical
                </span>
                <span className="inline-flex items-center gap-1">
                  <CheckCircle2 className="h-3.5 w-3.5 text-primary" />
                  Zero spam, unsubscribe anytime
                </span>
              </div>
            </div>

            <div className="lg:col-span-5">
              <form onSubmit={handleSubscribe} className="space-y-2.5">
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@company.com"
                    aria-label="Work email for newsletter"
                    className="h-10 flex-1 rounded-md border border-input bg-background px-3 text-sm"
                  />
                  <Button type="submit" disabled={status === "submitting"} className="h-10 shrink-0">
                    {status === "submitting" ? "Joining..." : "Subscribe"}
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
                {feedback ? (
                  <p
                    className={`text-xs ${
                      status === "error"
                        ? "text-destructive"
                        : "text-emerald-700 dark:text-emerald-300"
                    }`}
                  >
                    {feedback}
                  </p>
                ) : null}
              </form>
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-6xl px-4 pb-6 sm:px-6">
      <div className="rounded-2xl border border-[#06038D]/30 bg-gradient-to-r from-[#06038D] via-[#10167e] to-[#046A38] px-6 py-10 text-white shadow-lg sm:px-12">
        <div className="flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
          <div className="max-w-2xl space-y-2">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Have a story, partnership, or question for {siteName}?
            </h2>
            <p className="text-sm text-white/85">
              Connect with our editorial desk, explore our complete topic archive, or pitch a story
              for upcoming features.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/contact"
              className="inline-flex h-10 items-center gap-2 rounded-md bg-[#FF671F] px-5 text-sm font-semibold text-white shadow-xs hover:bg-[#FF671F]/90"
            >
              Get in Touch
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/courses"
              className="inline-flex h-10 items-center rounded-md border border-white/35 px-5 text-sm font-medium text-white hover:bg-white/10"
            >
              Explore Courses
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
