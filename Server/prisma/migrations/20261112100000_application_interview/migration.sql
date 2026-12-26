-- Rename SHORTLISTED -> INTERVIEW without losing rows: widen the enum, convert, then narrow it.
ALTER TABLE `Application` MODIFY `status` ENUM('APPLIED', 'SHORTLISTED', 'INTERVIEW', 'REJECTED', 'HIRED') NOT NULL DEFAULT 'APPLIED';
UPDATE `Application` SET `status` = 'INTERVIEW' WHERE `status` = 'SHORTLISTED';
ALTER TABLE `Application` MODIFY `status` ENUM('APPLIED', 'INTERVIEW', 'REJECTED', 'HIRED') NOT NULL DEFAULT 'APPLIED',
    ADD COLUMN `interviewAt` DATETIME(3) NULL,
    ADD COLUMN `interviewNote` VARCHAR(500) NULL;
