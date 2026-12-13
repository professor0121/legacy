import { expect, test } from "@playwright/test";

test.describe("WorkspacePress End-to-End Platform Verification", () => {
  test("navigates public pages, toggles theme, and checks technical SEO endpoints", async ({
    page,
    request,
  }) => {
    const homeRes = await page.goto("/", { waitUntil: "networkidle" });
    expect(homeRes?.status()).toBe(200);
    expect(homeRes?.headers()["x-content-type-options"]).toBe("nosniff");
    expect(homeRes?.headers()["content-security-policy"]).toContain("default-src 'self'");

    await expect(page.getByRole("link", { name: /Browse All Articles/i })).toBeVisible();

    // Theme switching persistence
    const themeBtn = page.getByRole("button", { name: /switch theme/i });
    await themeBtn.click(); // system -> light
    await themeBtn.click(); // light -> dark
    await expect(page.locator("html")).toHaveClass(/dark/);

    // Navigate Blog, News, Guides, Topics, Trending, Authors, About, Contact, Privacy Policy, Terms, Search, 404
    for (const path of [
      "/blog",
      "/courses",
      "/news",
      "/guides",
      "/topics",
      "/trending",
      "/resources",
      "/newsletter",
      "/editorial-guidelines",
      "/authors",
      "/about",
      "/contact",
      "/privacy-policy",
      "/terms",
      "/search",
    ]) {
      const res = await page.goto(path);
      expect(res?.status()).toBe(200);
    }

    const highlightsRes = await request.get("/api/public/highlights");
    expect(highlightsRes.status()).toBe(200);
    expect(await highlightsRes.json()).toHaveProperty("featuredSlides");

    const notFoundRes = await page.goto("/non-existent-slug-check-404");
    expect(notFoundRes?.status()).toBe(404);
    await expect(page.getByText("Page Not Found")).toBeVisible();

    // SEO endpoints
    const sitemapRes = await request.get("/sitemap.xml");
    expect(sitemapRes.status()).toBe(200);
    expect(await sitemapRes.text()).toContain("<urlset");

    const robotsRes = await request.get("/robots.txt");
    expect(robotsRes.status()).toBe(200);
    expect(await robotsRes.text()).toContain("Disallow: /admin");

    const feedRes = await request.get("/feed.xml");
    expect(feedRes.status()).toBe(200);
    expect(await feedRes.text()).toContain("<rss");
  });

  test("protects all admin routes and APIs and renders login & OTP flow", async ({
    page,
    request,
  }) => {
    // Unauthenticated browser navigation to /admin redirects to /auth/login
    await page.goto("/admin", { waitUntil: "networkidle" });
    await expect(page).toHaveURL(/\/auth\/login/);

    // Verify all other admin routes also redirect unauthenticated requests cleanly
    for (const adminPath of [
      "/admin/posts",
      "/admin/courses",
      "/admin/pages",
      "/admin/media",
      "/admin/users",
      "/admin/roles",
      "/admin/seo",
      "/admin/integrations",
      "/admin/inquiries",
      "/admin/backup",
    ]) {
      const redirectRes = await request.get(adminPath, { maxRedirects: 0 });
      expect([302, 303, 307, 308]).toContain(redirectRes.status());
      expect(redirectRes.headers()["location"]).toContain("/auth/login");
    }

    // Login & OTP challenge UI
    await expect(page.getByRole("link", { name: /Continue with Google/i })).toBeVisible();
    await page.getByLabel("Work Email").fill("nonexistent@example.com");
    await page.getByRole("button", { name: /Send Verification Code/i }).click();
    await expect(
      page.getByText(/If this email is eligible, a verification code has been issued/i)
    ).toBeVisible();

    // Protected Admin APIs return 401 without session
    for (const apiPath of [
      "/api/admin/posts",
      "/api/admin/courses",
      "/api/admin/pages",
      "/api/admin/media",
      "/api/admin/users",
      "/api/admin/roles",
      "/api/admin/seo",
      "/api/admin/integrations",
      "/api/admin/inquiries",
      "/api/admin/backup",
    ]) {
      const apiRes = await request.get(apiPath);
      expect(apiRes.status()).toBe(401);
    }

    // Cross-origin CSRF rejection
    const csrfRes = await request.post("/api/auth/otp/request", {
      headers: { origin: "https://evil-attacker.example" },
      data: { email: "admin@example.com", purpose: "login" },
    });
    expect(csrfRes.status()).toBe(403);

    // Health diagnostic endpoint never exposes secrets
    const healthRes = await request.get("/api/health/google");
    const healthText = await healthRes.text();
    expect(healthText).not.toContain("GOCSPX");
    expect(healthText).not.toContain("1//");
  });
});
