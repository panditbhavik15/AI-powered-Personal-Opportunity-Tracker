// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

// Checks the rows that scripts/seed.ts must create.
// Run after `npx prisma migrate deploy` and `npm run db:seed`.
// Exits with code 1 and lists every problem it finds.

import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient } from "../lib/generated/prisma/client";
import { createPrismaAdapter } from "../lib/prisma-adapter";

const DEMO_EMAIL = "demo@opportunityos.local";
const DEMO_PASSWORD = "demo1234";
const DAY = 24 * 60 * 60 * 1000;

const EXPECTED_URLS = [
  "https://example.com/internships/frontend-2027",
  "https://example.com/hackathons/open-source-2027",
  "https://example.com/jobs/data-analyst-2026",
];

async function main() {
  const problems: string[] = [];
  const db = new PrismaClient({ adapter: createPrismaAdapter() });

  try {
    const user = await db.user.findUnique({
      where: { email: DEMO_EMAIL },
      include: { opportunities: true },
    });

    if (!user) {
      problems.push(`no user with the email ${DEMO_EMAIL}`);
    } else {
      if (!(await bcrypt.compare(DEMO_PASSWORD, user.passwordHash))) {
        problems.push(`the demo password ${DEMO_PASSWORD} does not match the stored hash`);
      }

      const urls = user.opportunities.map((row) => row.sourceUrl).sort();
      if (urls.length !== EXPECTED_URLS.length) {
        problems.push(`expected ${EXPECTED_URLS.length} seeded opportunities, found ${urls.length}`);
      }
      if (JSON.stringify(urls) !== JSON.stringify([...EXPECTED_URLS].sort())) {
        problems.push(`seeded sourceUrl values do not match: ${urls.join(", ")}`);
      }

      const withDeadline = user.opportunities.filter((row) => row.deadline);
      if (withDeadline.length !== 3) {
        problems.push(`expected 3 opportunities with a deadline, found ${withDeadline.length}`);
      }

      const now = Date.now();
      const expired = withDeadline.filter((row) => row.deadline!.getTime() < now).length;
      const closingSoon = withDeadline.filter((row) => {
        const diff = row.deadline!.getTime() - now;
        return diff >= 0 && diff <= 7 * DAY;
      }).length;

      if (expired !== 1) {
        problems.push(`expected 1 expired opportunity, found ${expired}`);
      }
      if (closingSoon !== 1) {
        problems.push(`expected 1 opportunity closing within 7 days, found ${closingSoon}`);
      }
    }
  } finally {
    await db.$disconnect();
  }

  if (problems.length > 0) {
    for (const problem of problems) {
      console.error(`FAIL: ${problem}`);
    }
    process.exit(1);
  }

  console.log(`OK: ${DEMO_EMAIL} has ${EXPECTED_URLS.length} seeded opportunities.`);
}

main().catch((error) => {
  console.error("Check failed:", error.message);
  process.exitCode = 1;
});
