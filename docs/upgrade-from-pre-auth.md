# Upgrading from a pre-auth database

If your database was created before authentication was added (the `Opportunity` table has no `userId` column), apply the SQL below with your MySQL client before running `prisma migrate deploy`. It creates the `User` table, backfills existing rows to a legacy account, and adds the foreign key.

The legacy account uses an unknown password; delete it (and its opportunities) after upgrading if it is not needed.

```sql
-- Add authentication: User table and userId on Opportunity (MySQL).
-- Written to be safe on databases that already contain Opportunity rows:
-- the column is added as nullable, existing rows are assigned to a
-- "legacy-migrated-user" account, and only then is the column made
-- required. The legacy account's password is a random value that is
-- not stored anywhere, so no one can sign in as it. Delete the account
-- (and its opportunities) after upgrading if it is not needed.

-- CreateTable
CREATE TABLE IF NOT EXISTS `User` (
    `id` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `email` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NULL,
    `passwordHash` VARCHAR(191) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE UNIQUE INDEX `User_email_key` ON `User`(`email`);

-- AlterTable: add the column as nullable first.
ALTER TABLE `Opportunity` ADD COLUMN `userId` VARCHAR(191) NULL;

-- Backfill existing rows to a legacy account.
-- (MySQL has no DO block; use a stored procedure-like conditional via
--  a temporary table check is not needed; run the statements directly.)

INSERT INTO `User` (`id`, `createdAt`, `updatedAt`, `email`, `name`, `passwordHash`)
SELECT 'legacy-migrated-user', CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3),
       'legacy@opportunityos.local', 'Legacy (migrated)',
       '$2b$12$ZP.ugBuwFq89mXU/mROvbOe2KEuq1L/h2Kn7VqnWreo.N0XSJrx6u'
FROM DUAL
WHERE EXISTS (SELECT 1 FROM `Opportunity` WHERE `userId` IS NULL)
  AND NOT EXISTS (SELECT 1 FROM `User` WHERE `id` = 'legacy-migrated-user');

UPDATE `Opportunity` SET `userId` = 'legacy-migrated-user' WHERE `userId` IS NULL;

-- Enforce NOT NULL now that every row has a value.
ALTER TABLE `Opportunity` MODIFY `userId` VARCHAR(191) NOT NULL;

-- CreateIndex
CREATE INDEX `Opportunity_userId_idx` ON `Opportunity`(`userId`);

-- AddForeignKey
ALTER TABLE `Opportunity`
  ADD CONSTRAINT `Opportunity_userId_fkey`
  FOREIGN KEY (`userId`) REFERENCES `User`(`id`)
  ON DELETE CASCADE ON UPDATE CASCADE;
```

For a fresh database, `prisma migrate deploy` applies the init migration and no manual step is needed.

For an upgraded database, the manual SQL above already brings the schema to the post-auth shape, so the init migration must be recorded as applied without re-running it. After applying the SQL, run:

```bash
npx prisma migrate resolve --applied 20261212155012_init
npx prisma migrate deploy
```

`migrate resolve` marks the init migration as applied; `migrate deploy` then reports no pending migrations. Confirm the backfill with `SELECT id, userId FROM Opportunity;` (existing rows should show `userId = 'legacy-migrated-user'`).
