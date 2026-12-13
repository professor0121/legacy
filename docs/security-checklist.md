# Application Security Checklist

| Control | Implementation | Verification |
|---|---|---|
| Google OAuth 2.0 & Allowlist | `src/lib/auth/google-oauth.ts`, `src/services/auth.service.ts` | `tests/security/auth-security.test.ts` |
| No Passwords/Tokens in Sheets | `Users` tab stores profile & `sessionVersion` only; no secrets in Sheets/Docs | `src/schemas/user.schema.ts`, `tests/unit/env.test.ts` |
| Signed HTTP-only Cookies | `src/lib/auth/session.ts` (`HttpOnly`, `SameSite=Lax`, `Secure` in prod, HMAC-SHA256) | `tests/unit/session.test.ts` |
| Logout All Devices | Increments `Users.sessionVersion`; stale tokens rejected | `tests/security/auth-security.test.ts` |
| Secure OTP Lifecycle | CSPRNG, HMAC-SHA256 hashed, 10m TTL, single-use, 60s cooldown, 5-attempt cap | `tests/unit/otp.test.ts` |
| Granular RBAC & Ownership | `src/lib/auth/rbac.ts`, enforced in every Route Handler & Server Component | `tests/unit/rbac.test.ts`, `tests/unit/content-service.test.ts` |
| CSRF Protection | `assertSameOrigin()` (`src/lib/security/csrf.ts`) on all mutating routes | `tests/security/auth-security.test.ts` |
| Rate Limiting | `SlidingWindowRateLimiter` on OTP, comments, contact routes | `tests/security/auth-security.test.ts` |
| Spreadsheet Formula Injection | `escapeSpreadsheetFormula()` prefixes `=`, `+`, `-`, `@`, `\t`, `\r` | `tests/unit/spreadsheet-security.test.ts` |
| XSS & Script Injection | HTML-escaped email templates, `DocContentRenderer` URI filtering, JSON-LD `<` escape | `tests/unit/doc-content-renderer.test.tsx`, `tests/unit/communications.test.ts` |
| SVG & Media Security | Magic-byte validation, Sharp EXIF strip, SVG XSS/SSRF sanitizer, private proxy auth | `tests/unit/media-validation.test.ts`, `tests/security/media-security.test.ts` |
| Secret Encryption & Non-Leakage | AES-256-GCM (`src/lib/security/crypto-secrets.ts`), SMTP/Meta tokens never returned to client | `tests/unit/communications.test.ts`, `tests/unit/integrations.test.ts` |
| HTTP Security Headers & CSP | `next.config.ts` (`Content-Security-Policy`, `X-Frame-Options`, `X-Content-Type-Options`) | `tests/e2e/platform.spec.ts` |
| Audit Logging | `AuditLogs` sheet records login, logout-all, users, roles, content, media, settings, backups | `src/repositories/audit-logs.repository.ts` |
