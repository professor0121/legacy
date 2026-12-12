"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { KeyRound, Mail, ShieldCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const requestSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  purpose: z.enum(["login", "account_recovery"]),
});

const verifySchema = z.object({
  code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit verification code."),
});

type RequestValues = z.infer<typeof requestSchema>;
type VerifyValues = z.infer<typeof verifySchema>;

const ERROR_MESSAGES: Record<string, string> = {
  google_oauth_unconfigured: "Google OAuth client credentials are not configured on the server.",
  oauth_init_failed: "Unable to initialize Google sign-in.",
  missing_oauth_params: "Missing Google OAuth callback parameters.",
  access_denied: "Your Google account is not authorized for admin access.",
  oauth_callback_failed: "Google authentication could not be verified. Please try again.",
};

export function LoginForm({
  nextPath = "/admin",
  initialError,
}: {
  nextPath?: string;
  initialError?: string;
}) {
  const router = useRouter();
  const [step, setStep] = useState<"request" | "verify">("request");
  const [activeEmail, setActiveEmail] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(
    initialError ? (ERROR_MESSAGES[initialError] ?? "Authentication failed.") : null
  );

  const requestForm = useForm<RequestValues>({
    resolver: zodResolver(requestSchema),
    defaultValues: { email: "", purpose: "login" },
  });

  const verifyForm = useForm<VerifyValues>({
    resolver: zodResolver(verifySchema),
    defaultValues: { code: "" },
  });

  async function onRequestOtp(values: RequestValues) {
    setErrorMsg(null);
    setNotice(null);

    const res = await fetch("/api/auth/otp/request", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });

    const data = (await res.json()) as { message?: string; error?: string };
    if (!res.ok) {
      setErrorMsg(data.error ?? "Unable to issue verification code.");
      return;
    }

    setActiveEmail(values.email.trim().toLowerCase());
    setNotice(data.message ?? "If this email is eligible, a verification code has been issued.");
    setStep("verify");
  }

  async function onVerifyOtp(values: VerifyValues) {
    setErrorMsg(null);
    const res = await fetch("/api/auth/otp/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: activeEmail, code: values.code }),
    });

    const data = (await res.json()) as {
      authenticated?: boolean;
      error?: string;
      remainingAttempts?: number;
    };

    if (!res.ok || !data.authenticated) {
      const remaining =
        typeof data.remainingAttempts === "number"
          ? ` (${data.remainingAttempts} attempt(s) remaining)`
          : "";
      setErrorMsg(`${data.error ?? "Verification failed."}${remaining}`);
      return;
    }

    router.push(nextPath);
    router.refresh();
  }

  return (
    <Card className="w-full max-w-md">
      <CardHeader className="space-y-2 text-center">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-primary/10 text-primary">
          <ShieldCheck className="h-5 w-5" />
        </div>
        <CardTitle className="text-xl">Sign in to WorkspacePress</CardTitle>
        <CardDescription>
          Authorized staff authentication via Google OAuth 2.0 or single-use email OTP.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {errorMsg ? (
          <div
            role="alert"
            className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
          >
            {errorMsg}
          </div>
        ) : null}

        {notice ? (
          <div className="rounded-md border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-800 dark:text-emerald-300">
            {notice}
          </div>
        ) : null}

        <a
          href={`/api/auth/google/login?next=${encodeURIComponent(nextPath)}`}
          className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground shadow-xs transition-colors hover:bg-primary/90"
        >
          Continue with Google
        </a>

        <div className="relative">
          <div className="absolute inset-0 flex items-center">
            <span className="w-full border-t border-border" />
          </div>
          <div className="relative flex justify-center text-xs uppercase">
            <span className="bg-card px-2 text-muted-foreground">Or Email Verification Code</span>
          </div>
        </div>

        {step === "request" ? (
          <form onSubmit={requestForm.handleSubmit(onRequestOtp)} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="otp-email" className="text-sm font-medium">
                Work Email
              </label>
              <div className="relative">
                <Mail className="absolute top-2.5 left-3 h-4 w-4 text-muted-foreground" />
                <input
                  id="otp-email"
                  type="email"
                  autoComplete="email"
                  placeholder="admin@example.com"
                  className="h-9 w-full rounded-md border border-input bg-background pr-3 pl-9 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  {...requestForm.register("email")}
                />
              </div>
              {requestForm.formState.errors.email ? (
                <p className="text-xs text-destructive">
                  {requestForm.formState.errors.email.message}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="otp-purpose" className="text-sm font-medium">
                Mode
              </label>
              <select
                id="otp-purpose"
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                {...requestForm.register("purpose")}
              >
                <option value="login">Sign in with one-time code</option>
                <option value="account_recovery">Recover &amp; revoke other sessions</option>
              </select>
            </div>

            <Button
              type="submit"
              variant="outline"
              className="w-full"
              disabled={requestForm.formState.isSubmitting}
            >
              {requestForm.formState.isSubmitting ? "Issuing Code..." : "Send Verification Code"}
            </Button>
          </form>
        ) : (
          <form onSubmit={verifyForm.handleSubmit(onVerifyOtp)} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="otp-code" className="text-sm font-medium">
                6-Digit Code for {activeEmail}
              </label>
              <div className="relative">
                <KeyRound className="absolute top-2.5 left-3 h-4 w-4 text-muted-foreground" />
                <input
                  id="otp-code"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="123456"
                  className="h-9 w-full rounded-md border border-input bg-background pr-3 pl-9 font-mono text-sm tracking-widest outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  {...verifyForm.register("code")}
                />
              </div>
              {verifyForm.formState.errors.code ? (
                <p className="text-xs text-destructive">
                  {verifyForm.formState.errors.code.message}
                </p>
              ) : null}
            </div>

            <div className="flex gap-2">
              <Button
                type="button"
                variant="ghost"
                className="flex-1"
                onClick={() => {
                  setStep("request");
                  verifyForm.reset();
                }}
              >
                Back
              </Button>
              <Button
                type="submit"
                className="flex-1"
                disabled={verifyForm.formState.isSubmitting}
              >
                {verifyForm.formState.isSubmitting ? "Verifying..." : "Verify & Sign In"}
              </Button>
            </div>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
