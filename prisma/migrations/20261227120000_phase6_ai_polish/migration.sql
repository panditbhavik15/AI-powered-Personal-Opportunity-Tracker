-- Phase 6: cached AI fit summaries and closing-deadline reminder tracking.

ALTER TABLE `Opportunity`
    ADD COLUMN `aiFitSummary` TEXT NULL,
    ADD COLUMN `aiFitSummaryCacheKey` VARCHAR(191) NULL,
    ADD COLUMN `aiFitSummaryModel` VARCHAR(191) NULL,
    ADD COLUMN `aiFitSummaryGeneratedAt` DATETIME(3) NULL,
    ADD COLUMN `reminderSentAt` DATETIME(3) NULL,
    ADD COLUMN `reminderSentForDeadline` DATETIME(3) NULL;

CREATE INDEX `Opportunity_deadline_applicationStage_idx` ON `Opportunity`(`deadline`, `applicationStage`);
