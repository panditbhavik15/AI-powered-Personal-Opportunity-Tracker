// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx scripts/seed.ts",
  },
  datasource: {
    // Empty when absent, so `prisma generate` works without a database.
    // Commands that open a connection (migrate, db seed) need DATABASE_URL.
    url: process.env.DATABASE_URL ?? "",
  },
});
