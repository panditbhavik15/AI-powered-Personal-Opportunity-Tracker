// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

// Creates a demo account and three sample opportunities.
// Run with: npm run db:seed
// Safe to run more than once: records are matched on email and sourceUrl.

import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient } from "../lib/generated/prisma/client";
import { createPrismaAdapter } from "../lib/prisma-adapter";

const DEMO_EMAIL = "demo@opportunityos.local";
const DEMO_PASSWORD = "demo1234";
const DAY = 24 * 60 * 60 * 1000;

interface Sample {
  title: string;
  organization: string;
  category:
    | "INTERNSHIP"
    | "JOB"
    | "HACKATHON"
    | "COMPETITION"
    | "SCHOLARSHIP"
    | "RESEARCH"
    | "FELLOWSHIP"
    | "CAREER_PROGRAM";
  sourceUrl: string;
  deadline: Date;
  deadlineTimezone: string;
  location: string;
  isRemote: boolean;
  stipendOrPrize: string;
  eligibility: string;
  requiredDocuments: string[];
  status: "DISCOVERED" | "SAVING" | "APPLIED" | "INTERVIEWING" | "OFFER" | "REJECTED" | "CLOSED";
  notes: string;
}

const samples: Sample[] = [
  {
    title: "Frontend Engineering Intern",
    organization: "Acme Labs",
    category: "INTERNSHIP",
    sourceUrl: "https://example.com/internships/frontend-2027",
    deadline: new Date(Date.now() + 3 * DAY),
    deadlineTimezone: "Asia/Kolkata",
    location: "Bengaluru, India",
    isRemote: false,
    stipendOrPrize: "INR 30,000 per month",
    eligibility: "Final-year students in Computer Science or a related field.",
    requiredDocuments: ["Resume", "Transcript"],
    status: "APPLIED",
    notes: "Closes in three days. Demo record for the Closing soon badge.",
  },
  {
    title: "Open Source Contribution Challenge",
    organization: "Hack Club",
    category: "HACKATHON",
    sourceUrl: "https://example.com/hackathons/open-source-2027",
    deadline: new Date(Date.now() + 20 * DAY),
    deadlineTimezone: "UTC",
    location: "Online",
    isRemote: true,
    stipendOrPrize: "USD 5,000 prize pool",
    eligibility: "Open to all students.",
    requiredDocuments: ["GitHub profile"],
    status: "DISCOVERED",
    notes: "Demo record with a remote, online event.",
  },
  {
    title: "Junior Data Analyst",
    organization: "Northwind Traders",
    category: "JOB",
    sourceUrl: "https://example.com/jobs/data-analyst-2026",
    deadline: new Date(Date.now() - 2 * DAY),
    deadlineTimezone: "Asia/Kolkata",
    location: "Pune, India",
    isRemote: false,
    stipendOrPrize: "INR 8,00,000 per year",
    eligibility: "0-2 years of experience with SQL and spreadsheets.",
    requiredDocuments: [],
    status: "REJECTED",
    notes: "Demo record with a past deadline. Shows the Expired badge.",
  },
];

async function main() {
  if (!process.env.DATABASE_URL) {
    console.error("DATABASE_URL is not set. Copy .env.example to .env first.");
    process.exitCode = 1;
    return;
  }

  const db = new PrismaClient({ adapter: createPrismaAdapter() });

  try {
    const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);

    const user = await db.user.upsert({
      where: { email: DEMO_EMAIL },
      update: {},
      create: { email: DEMO_EMAIL, name: "Demo User", passwordHash },
    });

    for (const sample of samples) {
      await db.opportunity.upsert({
        where: { sourceUrl: sample.sourceUrl },
        update: {},
        create: { ...sample, userId: user.id },
      });
    }

    console.log(`Seeded ${user.email} with ${samples.length} opportunities.`);
    console.log(`Sign in with ${DEMO_EMAIL} / ${DEMO_PASSWORD}.`);
  } finally {
    await db.$disconnect();
  }
}

main().catch((error) => {
  console.error("Seed failed:", error.message);
  console.error("Check that MySQL is running and migrations are applied: npx prisma migrate deploy");
  process.exitCode = 1;
});
