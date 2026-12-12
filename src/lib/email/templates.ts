export type EmailTemplateKind =
  | "welcome"
  | "otp"
  | "email_verification"
  | "account_recovery"
  | "new_user"
  | "new_comment"
  | "post_published"
  | "scheduled_published"
  | "security_alert"
  | "test_email";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export interface RenderedEmailTemplate {
  subject: string;
  text: string;
  html: string;
}

export function renderEmailTemplate(
  kind: EmailTemplateKind,
  params: Record<string, string | number | undefined>
): RenderedEmailTemplate {
  const siteName = String(params.siteName ?? "WorkspacePress");
  const safeSite = escapeHtml(siteName);

  const wrapHtml = (heading: string, bodyHtml: string) =>
    `<div style="font-family:system-ui,-apple-system,sans-serif;max-width:560px;margin:0 auto;padding:24px;border:1px solid #e4e4e7;border-radius:8px;">
      <h2 style="margin:0 0 12px;font-size:18px;color:#18181b;">${escapeHtml(heading)}</h2>
      <div style="font-size:14px;line-height:1.6;color:#3f3f46;">${bodyHtml}</div>
      <hr style="margin:20px 0;border:none;border-top:1px solid #e4e4e7;" />
      <p style="margin:0;font-size:12px;color:#71717a;">${safeSite}</p>
    </div>`;

  switch (kind) {
    case "otp": {
      const code = String(params.code ?? "");
      const expiresMin = String(params.expiresMinutes ?? 10);
      return {
        subject: `${siteName} Verification Code`,
        text: `Your ${siteName} verification code is ${code}. It expires in ${expiresMin} minutes.`,
        html: wrapHtml(
          "Your Verification Code",
          `<p>Use the single-use code below to complete sign-in:</p>
           <p style="font-size:24px;font-weight:700;letter-spacing:4px;font-family:monospace;">${escapeHtml(code)}</p>
           <p>This code expires in ${escapeHtml(expiresMin)} minutes. Never share it with anyone.</p>`
        ),
      };
    }
    case "email_verification":
    case "welcome": {
      const name = String(params.displayName ?? "there");
      return {
        subject: `Welcome to ${siteName}`,
        text: `Hi ${name}, your account on ${siteName} is active.`,
        html: wrapHtml(
          `Welcome to ${siteName}`,
          `<p>Hi ${escapeHtml(name)},</p><p>Your WorkspacePress staff account has been activated.</p>`
        ),
      };
    }
    case "account_recovery": {
      const code = String(params.code ?? "");
      return {
        subject: `${siteName} Account Recovery Verification`,
        text: `Use code ${code} to re-verify your account and revoke previous sessions.`,
        html: wrapHtml(
          "Account Recovery",
          `<p>Enter this code to re-verify your email and revoke all existing sessions:</p>
           <p style="font-size:22px;font-weight:700;font-family:monospace;">${escapeHtml(code)}</p>`
        ),
      };
    }
    case "new_user": {
      const email = String(params.userEmail ?? "");
      return {
        subject: `[${siteName}] New User Added`,
        text: `A new user (${email}) was added to ${siteName}.`,
        html: wrapHtml("New User Provisioned", `<p>User <strong>${escapeHtml(email)}</strong> was added.</p>`),
      };
    }
    case "new_comment": {
      const postTitle = String(params.postTitle ?? "a post");
      const author = String(params.authorName ?? "A visitor");
      return {
        subject: `[${siteName}] New Comment Pending Moderation`,
        text: `${author} submitted a comment on "${postTitle}" awaiting moderation.`,
        html: wrapHtml(
          "New Comment Pending Review",
          `<p><strong>${escapeHtml(author)}</strong> submitted a comment on <em>${escapeHtml(postTitle)}</em>.</p>`
        ),
      };
    }
    case "post_published":
    case "scheduled_published": {
      const title = String(params.postTitle ?? "Untitled");
      const url = String(params.postUrl ?? "");
      return {
        subject: `[${siteName}] Post Published: ${title}`,
        text: `"${title}" is now published${url ? `: ${url}` : "."}`,
        html: wrapHtml(
          "Article Published",
          `<p><strong>${escapeHtml(title)}</strong> is now live.</p>${
            url ? `<p><a href="${escapeHtml(url)}">${escapeHtml(url)}</a></p>` : ""
          }`
        ),
      };
    }
    case "security_alert": {
      const summary = String(params.summary ?? "Security event detected on your account.");
      return {
        subject: `[${siteName}] Security Alert`,
        text: summary,
        html: wrapHtml("Security Alert", `<p>${escapeHtml(summary)}</p>`),
      };
    }
    case "test_email": {
      return {
        subject: `${siteName} SMTP Test Successful`,
        text: `This is a test email from ${siteName} verifying your SMTP configuration.`,
        html: wrapHtml(
          "SMTP Configuration Verified",
          `<p>Your SMTP transport for <strong>${safeSite}</strong> delivered this test message successfully.</p>`
        ),
      };
    }
  }
}
