-- CreateTable
CREATE TABLE `User` (
    `id` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `email` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NULL,
    `passwordHash` VARCHAR(191) NOT NULL,

    UNIQUE INDEX `User_email_key`(`email`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Opportunity` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `organization` VARCHAR(191) NOT NULL,
    `category` ENUM('INTERNSHIP', 'JOB', 'HACKATHON', 'COMPETITION') NOT NULL,
    `sourceUrl` VARCHAR(191) NULL,
    `sourceText` TEXT NULL,
    `deadline` DATETIME(3) NULL,
    `deadlineTimezone` VARCHAR(191) NOT NULL DEFAULT 'Asia/Kolkata',
    `location` VARCHAR(191) NULL,
    `isRemote` BOOLEAN NOT NULL DEFAULT false,
    `stipendOrPrize` TEXT NULL,
    `eligibility` TEXT NULL,
    `requiredDocuments` JSON NOT NULL,
    `status` ENUM('DISCOVERED', 'SAVING', 'APPLIED', 'INTERVIEWING', 'OFFER', 'REJECTED', 'CLOSED') NOT NULL DEFAULT 'DISCOVERED',
    `notes` TEXT NULL,

    UNIQUE INDEX `Opportunity_sourceUrl_key`(`sourceUrl`),
    INDEX `Opportunity_deadline_idx`(`deadline`),
    INDEX `Opportunity_userId_idx`(`userId`),
    INDEX `Opportunity_category_status_idx`(`category`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `Opportunity` ADD CONSTRAINT `Opportunity_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
