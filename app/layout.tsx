// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { MobileMenu } from "@/components/mobile-menu";
import { readSession } from "@/lib/auth";
import { logoutAction } from "@/lib/actions/auth";
import "./globals.css";

export const metadata: Metadata = {
  title: "OpportunityOS",
  description:
    "Track internships, jobs, hackathons, competitions, scholarships, research opportunities, fellowships, and career programs for students and fresh graduates.",
  icons: {
    icon: "/icons/icon-192.png",
    apple: "/icons/icon-192.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#4f46e5" },
    { media: "(prefers-color-scheme: dark)", color: "#4338ca" },
  ],
};

const NAV_LINKS = [
  { href: "/", label: "Dashboard" },
  { href: "/opportunities", label: "Opportunities" },
  { href: "/applications", label: "Applications" },
  { href: "/recommendations", label: "Matches" },
  { href: "/resume", label: "Resume" },
  { href: "/profile", label: "Profile" },
  { href: "/opportunities/new", label: "New" },
] as const;

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await readSession();
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col bg-base-50 text-base-900 dark:bg-base-950 dark:text-base-100">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-accent-600 focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
        >
          Skip to main content
        </a>

        <header className="border-b border-base-200 bg-white dark:border-base-800 dark:bg-base-900">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
            <Link
              href="/"
              className="inline-flex items-center gap-2.5 text-base font-semibold tracking-tight text-base-900 dark:text-base-100"
            >
              <img
                src="/icons/icon-192.png"
                alt="OpportunityOS logo"
                width={28}
                height={28}
                className="h-7 w-7 rounded-md"
              />
              <span>OpportunityOS</span>
            </Link>

            <nav aria-label="Primary navigation" className="hidden items-center gap-1 md:flex">
              {NAV_LINKS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={
                    item.href === "/opportunities/new"
                      ? "ml-2 rounded-md bg-accent-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-accent-700 dark:bg-accent-600 dark:hover:bg-accent-500"
                      : "rounded-md px-3 py-1.5 text-sm font-medium text-base-700 hover:bg-base-100 hover:text-base-900 dark:text-base-200 dark:hover:bg-base-800 dark:hover:text-white"
                  }
                >
                  {item.label}
                </Link>
              ))}
            </nav>

            <MobileMenu links={NAV_LINKS} />

            {session && (
              <form action={logoutAction}>
                <button
                  type="submit"
                  className="rounded-md px-3 py-1.5 text-sm font-medium text-base-700 hover:bg-base-100 hover:text-base-900 dark:text-base-200 dark:hover:bg-base-800 dark:hover:text-white"
                >
                  Sign out
                </button>
              </form>
            )}
          </div>
        </header>

        <main id="main-content" className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">
          {children}
        </main>

        <footer className="border-t border-base-200 bg-white/80 dark:border-base-800 dark:bg-base-900/80">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs text-base-600 sm:px-6 dark:text-base-400">
            <span>OpportunityOS · © 2026 panditbhavik15</span>
            <span className="flex flex-wrap gap-3">
              <Link href="/privacy" className="hover:underline">Privacy</Link>
              <Link href="/terms" className="hover:underline">Terms</Link>
              <Link href="/settings" className="hover:underline">Settings</Link>
              <span>Licensed under Apache-2.0</span>
            </span>
          </div>
        </footer>
      </body>
    </html>
  );
}
