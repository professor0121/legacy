import type { Metadata } from "next";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { ConversionCtaBanner } from "@/components/home/cta-banner";
import { getPublicSiteShell } from "@/services/public-content.service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Editorial Guidelines & Quality Standards",
  description: "How our writers and editors research, verify, and update articles and courses.",
};

export default async function EditorialGuidelinesPage() {
  const shell = await getPublicSiteShell();

  return (
    <div className="space-y-12 pb-12">
      <article className="mx-auto max-w-4xl space-y-8 px-4 pt-12 sm:px-6">
        <div className="space-y-3 border-b border-border pb-6">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#046A38]">
            <ShieldCheck className="h-4 w-4" />
            Quality &amp; Trust
          </span>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Editorial Guidelines &amp; Standards
          </h1>
          <p className="text-sm text-muted-foreground">
            How the {shell.siteName} editorial team researches, reviews, and maintains accuracy
            across articles and courses.
          </p>
        </div>

        <section className="space-y-3">
          <h2 className="text-xl font-bold">1. First-Hand Verification</h2>
          <p className="text-sm leading-7 text-muted-foreground">
            Every technical tutorial, SEO study, and step-by-step course lesson is tested before
            publication. Code blocks are verified for clarity and safety, and claims are backed by
            observable data or reproducible examples.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold">2. Clarity, Structure &amp; Accessibility</h2>
          <p className="text-sm leading-7 text-muted-foreground">
            Long-form guides use clear heading hierarchies, scannable summaries, descriptive alt
            text, and concise examples so readers can jump straight to the section they need.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold">3. Corrections &amp; Updates</h2>
          <p className="text-sm leading-7 text-muted-foreground">
            Technology and best practices evolve quickly. We regularly revisit published guides and
            courses to keep recommendations current. Spotted an issue or want to propose a topic?{" "}
            <Link href="/contact" className="font-medium text-primary underline">
              Reach out to our editorial desk
            </Link>
            .
          </p>
        </section>
      </article>

      <ConversionCtaBanner variant="footer-banner" siteName={shell.siteName} />
    </div>
  );
}
