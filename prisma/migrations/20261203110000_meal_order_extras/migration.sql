CREATE TABLE `MealOrderExtra` (
    `id` VARCHAR(191) NOT NULL,
    `orderId` VARCHAR(191) NOT NULL,
    `itemId` VARCHAR(191) NOT NULL,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `MealGuestOrderExtra` (
    `id` VARCHAR(191) NOT NULL,
    `guestOrderId` VARCHAR(191) NOT NULL,
    `itemId` VARCHAR(191) NOT NULL,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE UNIQUE INDEX `MealOrderExtra_orderId_itemId_key` ON `MealOrderExtra`(`orderId`, `itemId`);
CREATE INDEX `MealOrderExtra_orderId_idx` ON `MealOrderExtra`(`orderId`);
CREATE INDEX `MealOrderExtra_itemId_idx` ON `MealOrderExtra`(`itemId`);

CREATE UNIQUE INDEX `MealGuestOrderExtra_guestOrderId_itemId_key` ON `MealGuestOrderExtra`(`guestOrderId`, `itemId`);
CREATE INDEX `MealGuestOrderExtra_guestOrderId_idx` ON `MealGuestOrderExtra`(`guestOrderId`);
CREATE INDEX `MealGuestOrderExtra_itemId_idx` ON `MealGuestOrderExtra`(`itemId`);

ALTER TABLE `MealOrderExtra` ADD CONSTRAINT `MealOrderExtra_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `MealOrder`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `MealOrderExtra` ADD CONSTRAINT `MealOrderExtra_itemId_fkey` FOREIGN KEY (`itemId`) REFERENCES `MealMenuItem`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE `MealGuestOrderExtra` ADD CONSTRAINT `MealGuestOrderExtra_guestOrderId_fkey` FOREIGN KEY (`guestOrderId`) REFERENCES `MealGuestOrder`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `MealGuestOrderExtra` ADD CONSTRAINT `MealGuestOrderExtra_itemId_fkey` FOREIGN KEY (`itemId`) REFERENCES `MealMenuItem`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

INSERT INTO `MealOrderExtra` (`id`, `orderId`, `itemId`, `sortOrder`)
SELECT CONCAT('moe_', `id`), `id`, `dessertItemId`, 0
FROM `MealOrder`
WHERE `dessertItemId` IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM `MealOrderExtra` e WHERE e.`orderId` = `MealOrder`.`id` AND e.`itemId` = `MealOrder`.`dessertItemId`
  );

INSERT INTO `MealGuestOrderExtra` (`id`, `guestOrderId`, `itemId`, `sortOrder`)
SELECT CONCAT('mge_', `id`), `id`, `dessertItemId`, 0
FROM `MealGuestOrder`
WHERE `dessertItemId` IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM `MealGuestOrderExtra` e WHERE e.`guestOrderId` = `MealGuestOrder`.`id` AND e.`itemId` = `MealGuestOrder`.`dessertItemId`
  );
