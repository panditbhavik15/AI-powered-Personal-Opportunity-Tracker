// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient | undefined };

const prisma = globalForPrisma.prisma ?? new PrismaClient();
if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

// /opportunities/<id> or /opportunities/<id>/edit
const DETAIL_PATTERN = /^\/opportunities\/([^/]+)(?:\/edit)?\/?$/;

function isSafeId(value: string): boolean {
  return value.length > 0 && value !== "new" && value !== "import";
}

export async function proxy(request: NextRequest) {
  const match = DETAIL_PATTERN.exec(request.nextUrl.pathname);
  if (!match) {
    return NextResponse.next();
  }

  const id = decodeURIComponent(match[1]);
  if (!isSafeId(id)) {
    return NextResponse.next();
  }

  // Client-side navigations use the RSC protocol; let those fall through so
  // the page can render its own not-found UI.
  if (request.headers.get("rsc") === "1") {
    return NextResponse.next();
  }

  let exists = false;
  try {
    const row = await prisma.opportunity.findUnique({
      where: { id },
      select: { id: true },
    });
    exists = row !== null;
  } catch {
    // On a DB error, do not block the request; the page handles it.
    return NextResponse.next();
  }

  if (exists) {
    return NextResponse.next();
  }

  // Produce a real 404 before any page or layout streams.
  const html = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="robots" content="noindex" />
    <title>Opportunity not found — OpportunityOS</title>
  </head>
  <body style="font-family:system-ui,sans-serif;margin:0;padding:2rem;background:#f8fafc;color:#0f172a">
    <main style="max-width:32rem;margin:4rem auto;text-align:center">
      <h1 style="font-size:1.5rem;font-weight:600">Opportunity not found</h1>
      <p style="margin-top:0.5rem;color:#475569">
        This opportunity may have been deleted or the link is incorrect.
      </p>
      <p style="margin-top:1.5rem">
        <a href="/opportunities" style="color:#2563eb;text-decoration:underline">View all opportunities</a>
      </p>
    </main>
  </body>
</html>`;

  return new NextResponse(html, {
    status: 404,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

export const config = {
  matcher: ["/opportunities/:path*"],
};
