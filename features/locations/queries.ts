import "server-only";
import { unstable_cache } from "next/cache";
import { prisma } from "../../lib/prisma";
import { CACHE_TAGS } from "../../lib/cache-tags";
import { requirePermission } from "../../lib/auth/permissions";

export async function getAdminLocations() {
  await requirePermission("VIEW_DELIVERY");
  return prisma.location.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: { _count: { select: { addresses: true, orders: true } } },
  });
}

export async function getAdminLocationPage({
  page = 1,
  pageSize = 12,
  search = "",
}: {
  page?: number;
  pageSize?: number;
  search?: string;
} = {}) {
  await requirePermission("VIEW_DELIVERY");
  const searchTerm = search.trim();
  const where = searchTerm
    ? {
        OR: [
          { name: { contains: searchTerm } },
          { slug: { contains: searchTerm } },
        ],
      }
    : undefined;
  const total = await prisma.location.count({ where });
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const currentPage = Math.min(Math.max(1, Math.floor(page)), pageCount);
  const locations = await prisma.location.findMany({
    where,
    skip: (currentPage - 1) * pageSize,
    take: pageSize,
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: { _count: { select: { addresses: true, orders: true } } },
  });

  return { locations, page: currentPage, pageCount, total, pageSize, search: searchTerm };
}

export async function getAdminLocation(locationId: string) {
  await requirePermission("MANAGE_DELIVERY");
  return prisma.location.findUnique({
    where: { id: locationId },
    include: { _count: { select: { addresses: true, orders: true } } },
  });
}

export const getAvailableDeliveryAreas = unstable_cache(
  () => prisma.location.findMany({
    where: {
      isActive: true,
    },
    select: {
      id: true,
      name: true,
      translations: true,
      deliveryFeeMinor: true,
      minimumOrderMinor: true,
      estimatedMinutes: true,
    },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  }),
  ["available-delivery-areas"],
  { revalidate: 60, tags: [CACHE_TAGS.deliveryAreas] },
);