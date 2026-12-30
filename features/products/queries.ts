import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "../../lib/prisma";
import { requirePermission } from "../../lib/auth/permissions";

export async function getActiveCatalog() {
  return prisma.category.findMany({
    where: { isActive: true },
    orderBy: { sortOrder: "asc" },
    include: {
      products: {
        orderBy: { product: { sortOrder: "asc" } },
        include: {
          product: {
            include: {
              images: { orderBy: { sortOrder: "asc" } },
              categories: { include: { category: true } },
            },
          },
        },
      },
    },
  });
}

export async function getAdminProducts({
  page = 1,
  pageSize = 12,
  search = "",
  categoryId,
}: {
  page?: number;
  pageSize?: number;
  search?: string;
  categoryId?: string;
} = {}) {
  await requirePermission("VIEW_PRODUCTS");
  const searchTerm = search.trim();
  const where: Prisma.ProductWhereInput = {
    ...(searchTerm ? {
      OR: [
        { name: { contains: searchTerm } },
        { slug: { contains: searchTerm } },
        { description: { contains: searchTerm } },
      ],
    } : {}),
    ...(categoryId ? { categories: { some: { categoryId } } } : {}),
  };
  const requestedPage = Math.max(1, Math.floor(page));
  const [total, firstPageProducts] = await Promise.all([
    prisma.product.count({ where }),
    prisma.product.findMany({
      where,
      skip: (requestedPage - 1) * pageSize,
      take: pageSize,
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
      include: {
        categories: { include: { category: true } },
        images: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] },
      },
    }),
  ]);
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const currentPage = Math.min(requestedPage, pageCount);
  const products = currentPage === requestedPage ? firstPageProducts : await prisma.product.findMany({
    where,
    skip: (currentPage - 1) * pageSize,
    take: pageSize,
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
    include: {
      categories: { include: { category: true } },
      images: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] },
    },
  });

  return { products, page: currentPage, pageCount, total, pageSize, search: searchTerm, categoryId: categoryId ?? "" };
}
