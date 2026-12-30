import "server-only";
import { UserRole } from "@prisma/client";
import { prisma } from "../../lib/prisma";
import { requirePermission } from "../../lib/auth/permissions";

export async function getDashboardSummary() {
  await requirePermission("VIEW_REPORTS");
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const chartStart = new Date(startOfDay);
  chartStart.setDate(chartStart.getDate() - 13);

  const [orderStatsRows, catalogStatsRows, activeDeliveryZones, revenueByDay, recentOrders, recentCustomers, recentProducts] = await Promise.all([
    prisma.$queryRaw<Array<{
      totalOrders: number | bigint;
      todayOrders: number | bigint;
      pendingOrders: number | bigint;
      completedOrders: number | bigint;
      cancelledOrders: number | bigint;
      revenueMinor: number | bigint;
      todayRevenueMinor: number | bigint;
    }>>`
      SELECT COUNT(*) AS totalOrders,
        SUM(CASE WHEN \`createdAt\` >= ${startOfDay} THEN 1 ELSE 0 END) AS todayOrders,
        SUM(CASE WHEN \`status\` = 'PENDING' THEN 1 ELSE 0 END) AS pendingOrders,
        SUM(CASE WHEN \`status\` = 'DELIVERED' THEN 1 ELSE 0 END) AS completedOrders,
        SUM(CASE WHEN \`status\` = 'CANCELLED' THEN 1 ELSE 0 END) AS cancelledOrders,
        COALESCE(SUM(CASE WHEN \`status\` = 'DELIVERED' THEN \`totalMinor\` ELSE 0 END), 0) AS revenueMinor,
        COALESCE(SUM(CASE WHEN \`status\` = 'DELIVERED' AND \`createdAt\` >= ${startOfDay} THEN \`totalMinor\` ELSE 0 END), 0) AS todayRevenueMinor
      FROM \`Order\`
    `,
    prisma.$queryRaw<Array<{
      customers: number | bigint;
      products: number | bigint;
      promotionalProducts: number | bigint;
      bestSellers: number | bigint;
    }>>`
      SELECT (SELECT COUNT(*) FROM \`User\` WHERE \`role\` = 'CUSTOMER') AS customers,
        SUM(CASE WHEN \`isAvailable\` = 1 THEN 1 ELSE 0 END) AS products,
        SUM(CASE WHEN \`isOnPromotion\` = 1 AND \`isAvailable\` = 1 THEN 1 ELSE 0 END) AS promotionalProducts,
        SUM(CASE WHEN \`isFeaturedBestSeller\` = 1 AND \`isAvailable\` = 1 THEN 1 ELSE 0 END) AS bestSellers
      FROM \`Product\`
    `,
    prisma.location.findMany({
      where: {
        isActive: true,
      },
      select: { id: true, name: true, deliveryFeeMinor: true, estimatedMinutes: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    }),
    prisma.$queryRaw<Array<{ day: Date; totalMinor: number | bigint }>>`
      SELECT DATE(\`createdAt\`) AS day,
        COALESCE(SUM(\`totalMinor\`), 0) AS totalMinor
      FROM \`Order\`
      WHERE \`status\` = 'DELIVERED' AND \`createdAt\` >= ${chartStart}
      GROUP BY DATE(\`createdAt\`)
      ORDER BY day ASC
    `,
    prisma.order.findMany({
      orderBy: { createdAt: "desc" },
      take: 4,
      select: { id: true, reference: true, customerName: true, status: true, totalMinor: true, createdAt: true },
    }),
    prisma.user.findMany({
      where: { role: UserRole.CUSTOMER },
      orderBy: { createdAt: "desc" },
      take: 3,
      select: { id: true, name: true, createdAt: true },
    }),
    prisma.product.findMany({
      orderBy: { createdAt: "desc" },
      take: 3,
      select: { id: true, name: true, isOnPromotion: true, createdAt: true },
    }),
  ]);

  const orderStats = orderStatsRows[0];
  const catalogStats = catalogStatsRows[0];
  const dailyRevenue = Array.from({ length: 14 }, (_, index) => {
    const date = new Date(chartStart);
    date.setDate(chartStart.getDate() + index);
    return { date, totalMinor: 0 };
  });
  for (const row of revenueByDay) {
    const rowDate = new Date(row.day);
    const index = Math.round((new Date(rowDate.getFullYear(), rowDate.getMonth(), rowDate.getDate()).getTime() - chartStart.getTime()) / 86_400_000);
    if (index >= 0 && index < dailyRevenue.length) dailyRevenue[index].totalMinor = Number(row.totalMinor);
  }

  const activity = [
    ...recentOrders.map((order) => ({
      id: `order-${order.id}`,
      kind: "order" as const,
      title: `Nouvelle commande ${order.reference}`,
      detail: `${order.customerName} · ${order.totalMinor.toLocaleString("fr-MA")} MAD`,
      status: order.status,
      createdAt: order.createdAt,
    })),
    ...recentCustomers.map((customer) => ({
      id: `customer-${customer.id}`,
      kind: "customer" as const,
      title: "Nouveau client inscrit",
      detail: customer.name,
      status: null,
      createdAt: customer.createdAt,
    })),
    ...recentProducts.map((product) => ({
      id: `product-${product.id}`,
      kind: "product" as const,
      title: product.isOnPromotion ? "Produit en promotion" : "Produit ajouté",
      detail: product.name,
      status: null,
      createdAt: product.createdAt,
    })),
  ].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()).slice(0, 5);

  return {
    totalOrders: Number(orderStats.totalOrders),
    todayOrders: Number(orderStats.todayOrders),
    pendingOrders: Number(orderStats.pendingOrders),
    completedOrders: Number(orderStats.completedOrders),
    cancelledOrders: Number(orderStats.cancelledOrders),
    revenueMinor: Number(orderStats.revenueMinor),
    todayRevenueMinor: Number(orderStats.todayRevenueMinor),
    customers: Number(catalogStats.customers),
    products: Number(catalogStats.products),
    promotionalProducts: Number(catalogStats.promotionalProducts),
    bestSellers: Number(catalogStats.bestSellers),
    activeLocations: activeDeliveryZones.length,
    activeDeliveryZones,
    dailyRevenue: dailyRevenue.slice(7),
    weeklyRevenueMinor: dailyRevenue.slice(7).reduce((sum, day) => sum + day.totalMinor, 0),
    previousWeekRevenueMinor: dailyRevenue.slice(0, 7).reduce((sum, day) => sum + day.totalMinor, 0),
    activity,
  };
}