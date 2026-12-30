CREATE INDEX `OrderStatusHistory_next_createdAt_orderId_idx`
ON `OrderStatusHistory`(`next`, `createdAt`, `orderId`);