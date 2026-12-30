CREATE INDEX `User_role_createdAt_idx`
ON `User`(`role`, `createdAt`);

CREATE INDEX `Product_sortOrder_createdAt_idx`
ON `Product`(`sortOrder`, `createdAt` DESC);