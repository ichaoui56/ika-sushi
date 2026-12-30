import { AdminPageHeading } from "../AdminShell";
import OrderManager from "../OrderManager";
import { getAdminOrders, getAssignableDeliveryPeople } from "../../../features/orders/queries";
import { getCurrentUser } from "../../../lib/auth/session";
import { OrderStatus } from "@prisma/client";

type SearchParams = { view?: string | string[]; status?: string | string[]; from?: string | string[]; to?: string | string[]; q?: string | string[]; all?: string | string[]; page?: string | string[] };

function firstValue(value?: string | string[]) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function AdminOrdersPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  const statusValue = firstValue(params.status);
  const status = Object.values(OrderStatus).includes(statusValue as OrderStatus) ? statusValue as OrderStatus : undefined;
  const todayDate = new Date();
  const today = `${todayDate.getFullYear()}-${String(todayDate.getMonth() + 1).padStart(2, "0")}-${String(todayDate.getDate()).padStart(2, "0")}`;
  const allDates = firstValue(params.all) === "1";
  const fromValue = firstValue(params.from);
  const toValue = firstValue(params.to);
  const requestedPage = Number.parseInt(firstValue(params.page) ?? "1", 10);
  const hasDateRange = fromValue !== undefined || toValue !== undefined;
  const filters = {
    status,
    from: allDates ? undefined : hasDateRange ? fromValue : today,
    to: allDates ? undefined : hasDateRange ? toValue : today,
    query: firstValue(params.q),
  };
  const orderPagePromise = getAdminOrders({ ...filters, page: Number.isFinite(requestedPage) ? requestedPage : 1 });
  const currentUser = await getCurrentUser();
  const canManage = currentUser?.role === "ADMIN" || Boolean(currentUser?.permissions.includes("MANAGE_ORDERS"));
  const canAssign = currentUser?.role === "ADMIN" || Boolean(currentUser?.permissions.includes("MANAGE_DELIVERY"));
  const [orderPage, deliveryPeople] = await Promise.all([
    orderPagePromise,
    canAssign ? getAssignableDeliveryPeople() : Promise.resolve([]),
  ]);
  return <><AdminPageHeading title="Orders" description="Review daily orders, contact customers, and update delivery status." /><OrderManager orders={orderPage.orders.map((order) => ({ ...order, createdAt: order.createdAt.toISOString() }))} page={orderPage.page} hasNextPage={orderPage.hasNextPage} hasPreviousPage={orderPage.hasPreviousPage} canManage={canManage} canAssign={canAssign} deliveryPeople={deliveryPeople} view={firstValue(params.view) === "list" ? "list" : "cards"} status={status ?? ""} from={filters.from ?? ""} to={filters.to ?? ""} query={filters.query ?? ""} allDates={allDates} today={today} /></>;
}