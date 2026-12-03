-- AlterTable
ALTER TABLE `InvoiceAutoRule` MODIFY `id` VARCHAR(191) NOT NULL DEFAULT 'default';

-- AlterTable
ALTER TABLE `WorkTaskAssignee` MODIFY `assignedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3);
