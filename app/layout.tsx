import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "OpportunityOS",
  description:
    "Track internships, jobs, hackathons, and competitions for students and fresh graduates.",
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
  { href: "/opportunities/import", label: "Import" },
  { href: "/opportunities/new", label: "New" },
] as const;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-base-50 text-base-900 dark:bg-base-950 dark:text-base-100">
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

            <details className="relative md:hidden">
              <summary className="list-none cursor-pointer rounded-md border border-base-300 bg-white px-3 py-1.5 text-sm font-medium text-base-800 hover:bg-base-100 dark:border-base-700 dark:bg-base-900 dark:text-base-100 dark:hover:bg-base-800">
                Menu
              </summary>
              <nav
                aria-label="Mobile navigation"
                className="absolute right-0 z-40 mt-2 w-48 rounded-lg border border-base-200 bg-white p-1.5 shadow-lg dark:border-base-700 dark:bg-base-900"
              >
                {NAV_LINKS.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="block rounded-md px-3 py-2 text-sm font-medium text-base-800 hover:bg-base-100 dark:text-base-100 dark:hover:bg-base-800"
                  >
                    {item.label}
                  </Link>
                ))}
              </nav>
            </details>
          </div>
        </header>

        <main id="main-content" className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6">
          {children}
        </main>
      </body>
    </html>
  );
}
