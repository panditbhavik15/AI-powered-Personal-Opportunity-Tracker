// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import { PrismaMariaDb } from "@prisma/adapter-mariadb";

// Prisma 7 needs a driver adapter for MySQL. The adapter reads the same
// DATABASE_URL as before (mysql://user:pass@host:port/database).
export function createPrismaAdapter(url: string = process.env.DATABASE_URL ?? "") {
  return new PrismaMariaDb(url);
}
