// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { PrismaClient } from "@/lib/generated/prisma/client";
import { createPrismaAdapter } from "@/lib/prisma-adapter";
import { jwtVerify } from "jose";

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient | undefined };

const prisma = globalForPrisma.prisma ?? new PrismaClient({ adapter: createPrismaAdapter() });
if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

const PUBLIC_PATHS = ["/login", "/setup", "/privacy", "/terms"];
// This route authenticates itself with CRON_SECRET and must stay reachable
// without a browser session. Keep the exemption to the exact path.
const CRON_PATHS = new Set(["/api/reminders/deadlines"]);
const COOKIE_NAME = "opp_session";

function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

async function isAuthenticated(request: NextRequest): Promise<boolean> {
  const token = request.cookies.get(COOKIE_NAME)?.value;
  if (!token) return false;
  const secret = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET;
  if (!secret) return false;
  try {
    await jwtVerify(token, new TextEncoder().encode(secret));
    return true;
  } catch {
    return false;
  }
}

// /opportunities/<id> or /opportunities/<id>/edit
const DETAIL_PATTERN = /^\/opportunities\/([^/]+)(?:\/edit)?\/?$/;

function isSafeId(value: string): boolean {
  return value.length > 0 && value !== "new" && value !== "import";
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Let static assets and Next internals through.
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/favicon") ||
    pathname.startsWith("/manifest") ||
    CRON_PATHS.has(pathname)
  ) {
    return NextResponse.next();
  }

  const authed = await isAuthenticated(request);

  if (!authed && !isPublicPath(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }

  // Authenticated: keep the 404 check for missing opportunity IDs.
  if (authed) {
    const match = DETAIL_PATTERN.exec(pathname);
    if (match) {
      const id = decodeURIComponent(match[1]);
      if (isSafeId(id)) {
        if (request.headers.get("rsc") !== "1") {
          try {
            const row = await prisma.opportunity.findUnique({
              where: { id },
              select: { id: true },
            });
            if (!row) {
              const html = `<!DOCTYPE html>
<html lang="en">
  <head><meta charset="utf-8"><title>Opportunity not found — OpportunityOS</title></head>
  <body style="font-family:system-ui,sans-serif;margin:0;padding:2rem;background:#f8fafc;color:#0f172a">
    <main style="max-width:32rem;margin:4rem auto;text-align:center">
      <h1 style="font-size:1.5rem;font-weight:600">Opportunity not found</h1>
      <p style="margin-top:0.5rem;color:#475569">This opportunity may have been deleted or the link is incorrect.</p>
      <p style="margin-top:1.5rem"><a href="/opportunities" style="color:#2563eb;text-decoration:underline">View all opportunities</a></p>
    </main>
  </body>
</html>`;
              return new NextResponse(html, {
                status: 404,
                headers: { "content-type": "text/html; charset=utf-8" },
              });
            }
          } catch {
            // On DB error, let the page handle it.
          }
        }
      }
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
