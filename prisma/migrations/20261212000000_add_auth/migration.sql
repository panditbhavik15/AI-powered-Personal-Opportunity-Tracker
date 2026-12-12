-- Add authentication: User table and userId on Opportunity.
-- Written to be safe on databases that already contain Opportunity rows:
-- the column is added as nullable, existing rows are assigned to a
-- "legacy-migrated-user" account, and only then is the column made
-- required. The legacy account uses the password
-- "change-me-on-first-login"; change or delete it after upgrading.

-- CreateTable
CREATE TABLE IF NOT EXISTS "User" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT,
    "passwordHash" TEXT NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "User_email_key" ON "User"("email");

-- AlterTable: add the column as nullable first.
ALTER TABLE "Opportunity" ADD COLUMN IF NOT EXISTS "userId" TEXT;

-- Backfill existing rows to a legacy account.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM "Opportunity" WHERE "userId" IS NULL) THEN
    INSERT INTO "User" ("id", "createdAt", "updatedAt", "email", "name", "passwordHash")
    VALUES (
      'legacy-migrated-user',
      CURRENT_TIMESTAMP,
      CURRENT_TIMESTAMP,
      'legacy@opportunityos.local',
      'Legacy (migrated)',
      '$2b$12$2JC5nZ4IdUFk1swZgPN2MOHUnvApzeGSYpeR9yCxOYxEm/8bupjve'
    )
    ON CONFLICT ("id") DO NOTHING;

    UPDATE "Opportunity" SET "userId" = 'legacy-migrated-user' WHERE "userId" IS NULL;
  END IF;
END $$;

-- Enforce NOT NULL now that every row has a value.
ALTER TABLE "Opportunity" ALTER COLUMN "userId" SET NOT NULL;

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Opportunity_userId_idx" ON "Opportunity"("userId");

-- AddForeignKey
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'Opportunity_userId_fkey'
  ) THEN
    ALTER TABLE "Opportunity" ADD CONSTRAINT "Opportunity_userId_fkey"
      FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
EOF
echo "written"