import "server-only";
import { OrderStatus } from "@prisma/client";
import { prisma } from "../../lib/prisma";
import { getCurrentUser } from "../../lib/auth/session";
import { requirePermission } from "../../lib/auth/permissions";

export async function getMyOrders() {
  const user = await getCurrentUser();
  if (!user || user.role !== "CUSTOMER") return null;

  return prisma.order.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: {
      reference: true,
      status: true,
      createdAt: true,
      totalMinor: true,
      currency: true,
      locationNameSnapshot: true,
      items: { select: { productName: true, productImageUrl: true, quantity: true, lineTotalMinor: true } },
    },
  });
}

export async function getAdminOrders(filters: { status?: OrderStatus; query?: string; from?: string; to?: string; page?: number } = {}) {
  await requirePermission("VIEW_ORDERS");
  const pageSize = 50;
  const page = Math.max(1, Math.floor(filters.page ?? 1));
  const query = filters.query?.trim();
  const createdAt: { gte?: Date; lt?: Date } = {};
  if (filters.from && /^\d{4}-\d{2}-\d{2}$/.test(filters.from)) {
    const from = new Date(`${filters.from}T00:00:00.000Z`);
    if (!Number.isNaN(from.getTime())) createdAt.gte = from;
  }
  if (filters.to && /^\d{4}-\d{2}-\d{2}$/.test(filters.to)) {
    const to = new Date(`${filters.to}T00:00:00.000Z`);
    if (!Number.isNaN(to.getTime())) {
      to.setUTCDate(to.getUTCDate() + 1);
      createdAt.lt = to;
    }
  }
  const where = {
    ...(filters.status ? { status: filters.status } : {}),
    ...(Object.keys(createdAt).length ? { createdAt } : {}),
    ...(query ? {
      OR: [
        { reference: { contains: query } },
        { customerName: { contains: query } },
        { customerPhone: { contains: query } },
      ],
    } : {}),
  };
  const orders = await prisma.order.findMany({
    where,
    skip: (page - 1) * pageSize,
    take: pageSize + 1,
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      reference: true,
      customerName: true,
      customerPhone: true,
      status: true,
      paymentStatus: true,
      subtotalMinor: true,
      discountMinor: true,
      deliveryFeeMinor: true,
      totalMinor: true,
      currency: true,
      createdAt: true,
      locationNameSnapshot: true,
      items: { select: { productName: true, quantity: true, unitPriceMinor: true, lineTotalMinor: true } },
      assignment: { select: { deliveryPerson: { select: { id: true, name: true, phone: true } } } },
    },
  });
  return {
    orders: orders.slice(0, pageSize),
    page,
    hasNextPage: orders.length > pageSize,
    hasPreviousPage: page > 1,
  };
}

export async function getOrderReportSummary() {
  await requirePermission("VIEW_REPORTS");
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const reportStart = new Date(today);
  reportStart.setDate(reportStart.getDate() - 13);
  const reportEnd = new Date(today);
  reportEnd.setDate(reportEnd.getDate() + 1);

  const [summaryRows, statusGroups, createdByDay, sentByDay, deliveredByDay] = await Promise.all([
    prisma.$queryRaw<Array<{
      totalOrders: number | bigint;
      todayOrders: number | bigint;
      pendingOrders: number | bigint;
      deliveringOrders: number | bigint;
      deliveredOrders: number | bigint;
      deliveredRevenueMinor: number | bigint;
      customers: number | bigint;
      products: number | bigint;
      categories: number | bigint;
      locations: number | bigint;
    }>>`
      SELECT COUNT(*) AS totalOrders,
        COALESCE(SUM(CASE WHEN \`createdAt\` >= ${today} THEN 1 ELSE 0 END), 0) AS todayOrders,
        COALESCE(SUM(CASE WHEN \`status\` = 'PENDING' THEN 1 ELSE 0 END), 0) AS pendingOrders,
        COALESCE(SUM(CASE WHEN \`status\` IN ('ASSIGNED', 'OUT_FOR_DELIVERY') THEN 1 ELSE 0 END), 0) AS deliveringOrders,
        COALESCE(SUM(CASE WHEN \`status\` = 'DELIVERED' THEN 1 ELSE 0 END), 0) AS deliveredOrders,
        COALESCE(SUM(CASE WHEN \`status\` = 'DELIVERED' THEN \`totalMinor\` ELSE 0 END), 0) AS deliveredRevenueMinor,
        (SELECT COUNT(*) FROM \`User\` WHERE \`role\` = 'CUSTOMER') AS customers,
        (SELECT COUNT(*) FROM \`Product\` WHERE \`isAvailable\` = 1) AS products,
        (SELECT COUNT(*) FROM \`Category\` WHERE \`isActive\` = 1) AS categories,
        (SELECT COUNT(*) FROM \`Location\` WHERE \`isActive\` = 1) AS locations
      FROM \`Order\`
    `,
    prisma.order.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.$queryRaw<Array<{ day: Date; orders: number | bigint; totalMinor: number | bigint }>>`
      SELECT DATE(\`createdAt\`) AS day,
        COUNT(*) AS orders,
        COALESCE(SUM(\`totalMinor\`), 0) AS totalMinor
      FROM \`Order\`
      WHERE \`createdAt\` >= ${reportStart} AND \`createdAt\` < ${reportEnd}
      GROUP BY DATE(\`createdAt\`)
      ORDER BY day ASC
    `,
    prisma.$queryRaw<Array<{ day: Date; orders: number | bigint; totalMinor: number | bigint }>>`
      SELECT DATE(sent.createdAt) AS day, COUNT(*) AS orders,
        COALESCE(SUM(orders.totalMinor), 0) AS totalMinor
      FROM (
        SELECT \`orderId\`, MIN(\`createdAt\`) AS createdAt
        FROM \`OrderStatusHistory\`
        WHERE \`next\` = 'OUT_FOR_DELIVERY' AND \`createdAt\` >= ${reportStart} AND \`createdAt\` < ${reportEnd}
        GROUP BY \`orderId\`
      ) AS sent
      INNER JOIN \`Order\` AS orders ON orders.id = sent.orderId
      GROUP BY DATE(sent.createdAt)
      ORDER BY day ASC
    `,
    prisma.$queryRaw<Array<{ day: Date; orders: number | bigint; totalMinor: number | bigint }>>`
      SELECT DATE(delivered.createdAt) AS day, COUNT(*) AS orders,
        COALESCE(SUM(orders.totalMinor), 0) AS totalMinor
      FROM (
        SELECT \`orderId\`, MIN(\`createdAt\`) AS createdAt
        FROM \`OrderStatusHistory\`
        WHERE \`next\` = 'DELIVERED' AND \`createdAt\` >= ${reportStart} AND \`createdAt\` < ${reportEnd}
        GROUP BY \`orderId\`
      ) AS delivered
      INNER JOIN \`Order\` AS orders ON orders.id = delivered.orderId
      GROUP BY DATE(delivered.createdAt)
      ORDER BY day ASC
    `,
  ]);
  const summary = summaryRows[0];

  const days = Array.from({ length: 14 }, (_, index) => {
    const date = new Date(reportStart);
    date.setDate(date.getDate() + index);
    return { date, orderCount: 0, orderValueMinor: 0, sentOrders: 0, sentValueMinor: 0, deliveredOrders: 0, deliveredValueMinor: 0 };
  });
  const dayIndexes = new Map(days.map((day, index) => [day.date.toLocaleDateString("sv-SE"), index]));
  for (const row of createdByDay) {
    const index = dayIndexes.get(row.day.toLocaleDateString("sv-SE"));
    if (index !== undefined) {
      days[index].orderCount = Number(row.orders);
      days[index].orderValueMinor = Number(row.totalMinor);
    }
  }
  for (const row of sentByDay) {
    const index = dayIndexes.get(row.day.toLocaleDateString("sv-SE"));
    if (index !== undefined) {
      days[index].sentOrders = Number(row.orders);
      days[index].sentValueMinor = Number(row.totalMinor);
    }
  }
  for (const row of deliveredByDay) {
    const index = dayIndexes.get(row.day.toLocaleDateString("sv-SE"));
    if (index !== undefined) {
      days[index].deliveredOrders = Number(row.orders);
      days[index].deliveredValueMinor = Number(row.totalMinor);
    }
  }
  const todayKey = today.toLocaleDateString("sv-SE");
  const todayReport = days.find((day) => day.date.toLocaleDateString("sv-SE") === todayKey);
  return {
    totalOrders: Number(summary.totalOrders),
    todayOrders: Number(summary.todayOrders),
    pendingOrders: Number(summary.pendingOrders),
    deliveringOrders: Number(summary.deliveringOrders),
    deliveredOrders: Number(summary.deliveredOrders),
    deliveredRevenueMinor: Number(summary.deliveredRevenueMinor),
    customers: Number(summary.customers),
    products: Number(summary.products),
    categories: Number(summary.categories),
    locations: Number(summary.locations),
    statusCounts: statusGroups.map((group) => ({ status: group.status, count: group._count._all })),
    todaySentOrders: todayReport?.sentOrders ?? 0,
    todayDeliveredRevenueMinor: todayReport?.deliveredValueMinor ?? 0,
    days,
  };
}

export async function getAdminOrderDetail(orderId: string) {
  await requirePermission("VIEW_ORDERS");
  return prisma.order.findUnique({
    where: { id: orderId },
    include: {
      items: true,
      statusHistory: { orderBy: { createdAt: "asc" }, include: { changedBy: { select: { name: true, role: true } } } },
      assignment: { include: { deliveryPerson: { select: { id: true, name: true, phone: true } } } },
    },
  });
}

export async function getAssignableDeliveryPeople() {
  await requirePermission("MANAGE_DELIVERY");
  return prisma.user.findMany({
    where: { role: "DELIVERY", status: "ACTIVE" },
    orderBy: { name: "asc" },
    select: { id: true, name: true, phone: true },
  });
}

export async function getMyDeliveryOrders() {
  const user = await getCurrentUser();
  if (!user || user.role !== "DELIVERY") return null;

  return prisma.deliveryAssignment.findMany({
    where: { deliveryPersonId: user.id },
    orderBy: { assignedAt: "desc" },
    take: 100,
    include: {
      order: {
        include: {
          items: true,
          location: { select: { name: true } },
          statusHistory: {
            where: { next: "DELIVERY_FAILED" },
            orderBy: { createdAt: "desc" },
            take: 1,
            select: { note: true },
          },
        },
      },
    },
  });
}

export async function getDeliveryOverview() {
  await requirePermission("VIEW_DELIVERY");
  const [deliveryPeople, unassignedOrders] = await Promise.all([
    prisma.user.findMany({
      where: { role: "DELIVERY" },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        phone: true,
        status: true,
        _count: { select: { deliveryAssignments: true } },
      },
    }),
    prisma.order.findMany({
      where: {
        status: { in: [OrderStatus.CONFIRMED, OrderStatus.READY_FOR_DELIVERY, OrderStatus.DELIVERY_FAILED] },
        assignment: null,
      },
      orderBy: { createdAt: "asc" },
      take: 100,
      select: { id: true, reference: true, customerName: true, locationNameSnapshot: true, status: true, createdAt: true },
    }),
  ]);
  return { deliveryPeople, unassignedOrders };
}