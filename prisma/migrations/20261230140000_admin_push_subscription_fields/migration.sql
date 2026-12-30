ALTER TABLE `PushSubscription`
  ADD COLUMN `deviceName` VARCHAR(191) NULL,
  ADD COLUMN `userAgent` TEXT NULL,
  ADD COLUMN `isActive` BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN `lastUsedAt` DATETIME(3) NULL;

DROP INDEX `PushSubscription_userId_idx` ON `PushSubscription`;

CREATE INDEX `PushSubscription_userId_isActive_idx`
  ON `PushSubscription`(`userId`, `isActive`);

CREATE INDEX `PushSubscription_isActive_updatedAt_idx`
  ON `PushSubscription`(`isActive`, `updatedAt`);
