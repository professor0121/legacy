import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AppProviders } from "@/providers/app-providers";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "WorkspacePress — Google Workspace Blogging Platform",
    template: "%s | WorkspacePress",
  },
  description:
    "Modular Next.js blogging platform and WordPress-style CMS powered by Google Sheets, Google Docs, and Google Drive.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen font-sans">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
