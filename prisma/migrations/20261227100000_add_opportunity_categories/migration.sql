-- Add opportunity categories for scholarships, research opportunities,
-- fellowships, and career programs.

ALTER TABLE `Opportunity`
    MODIFY `category` ENUM('INTERNSHIP', 'JOB', 'HACKATHON', 'COMPETITION', 'SCHOLARSHIP', 'RESEARCH', 'FELLOWSHIP', 'CAREER_PROGRAM') NOT NULL;
