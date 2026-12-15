// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import { db } from "@/lib/db";
import { readSession } from "@/lib/auth";
import { buildDeadlineIcs, icsFileName } from "@/lib/ics";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await readSession();
  if (!session) {
    return new Response("Unauthorized", { status: 401 });
  }

  const { id } = await params;
  const opportunity = await db.opportunity.findUnique({ where: { id } });
  if (!opportunity || opportunity.userId !== session.userId) {
    return new Response("Not found", { status: 404 });
  }
  if (!opportunity.deadline) {
    return new Response("This opportunity has no deadline.", { status: 404 });
  }

  const body = buildDeadlineIcs({
    ...opportunity,
    deadline: opportunity.deadline,
  });
  const fileName = icsFileName(opportunity.title);

  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${fileName}"`,
      "Cache-Control": "no-store",
    },
  });
}
