-- Phase 2: resume intelligence, eligibility, skill gaps, recommendations, and
-- the application command center.

ALTER TABLE `UserProfile`
    ADD COLUMN `degree` VARCHAR(191) NULL,
    ADD COLUMN `college` VARCHAR(191) NULL,
    ADD COLUMN `cgpa` DOUBLE NULL,
    ADD COLUMN `careerGoals` TEXT NULL,
    ADD COLUMN `preferredCategories` JSON NOT NULL DEFAULT (JSON_ARRAY()),
    ADD COLUMN `resumeUrl` VARCHAR(191) NULL,
    ADD COLUMN `portfolioUrl` VARCHAR(191) NULL,
    ADD COLUMN `resumeFileName` VARCHAR(191) NULL,
    ADD COLUMN `resumeParsedAt` DATETIME(3) NULL,
    ADD COLUMN `education` JSON NOT NULL DEFAULT (JSON_ARRAY()),
    ADD COLUMN `experience` JSON NOT NULL DEFAULT (JSON_ARRAY()),
    ADD COLUMN `projects` JSON NOT NULL DEFAULT (JSON_ARRAY()),
    ADD COLUMN `certifications` JSON NOT NULL DEFAULT (JSON_ARRAY());

ALTER TABLE `Opportunity`
    ADD COLUMN `requiredSkills` JSON NOT NULL DEFAULT (JSON_ARRAY()),
    ADD COLUMN `applicationStage` ENUM('SAVED', 'PREPARING', 'READY_TO_APPLY', 'APPLIED', 'ASSESSMENT', 'INTERVIEW', 'SELECTED', 'REJECTED') NOT NULL DEFAULT 'SAVED',
    ADD COLUMN `applicationNotes` TEXT NULL,
    ADD COLUMN `interviewDate` DATETIME(3) NULL,
    ADD COLUMN `outcomeNotes` TEXT NULL,
    ADD COLUMN `appliedAt` DATETIME(3) NULL,
    ADD COLUMN `outcomeAt` DATETIME(3) NULL,
    ADD COLUMN `stageUpdatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3);

-- Keep existing records aligned with the new lifecycle.
UPDATE `Opportunity`
SET `applicationStage` = CASE `status`
    WHEN 'DISCOVERED' THEN 'SAVED'
    WHEN 'SAVING' THEN 'PREPARING'
    WHEN 'APPLIED' THEN 'APPLIED'
    WHEN 'INTERVIEWING' THEN 'INTERVIEW'
    WHEN 'OFFER' THEN 'SELECTED'
    WHEN 'REJECTED' THEN 'REJECTED'
    WHEN 'CLOSED' THEN 'REJECTED'
    ELSE 'SAVED'
END;

CREATE INDEX `Opportunity_userId_applicationStage_idx` ON `Opportunity`(`userId`, `applicationStage`);

CREATE TABLE `ApplicationTask` (
    `id` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `opportunityId` VARCHAR(191) NOT NULL,
    `kind` ENUM('TASK', 'CHECKLIST') NOT NULL DEFAULT 'TASK',
    `title` VARCHAR(191) NOT NULL,
    `dueDate` DATETIME(3) NULL,
    `completed` BOOLEAN NOT NULL DEFAULT false,
    `completedAt` DATETIME(3) NULL,

    INDEX `ApplicationTask_userId_completed_idx`(`userId`, `completed`),
    INDEX `ApplicationTask_opportunityId_idx`(`opportunityId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `ApplicationTask`
    ADD CONSTRAINT `ApplicationTask_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
    ADD CONSTRAINT `ApplicationTask_opportunityId_fkey` FOREIGN KEY (`opportunityId`) REFERENCES `Opportunity`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
