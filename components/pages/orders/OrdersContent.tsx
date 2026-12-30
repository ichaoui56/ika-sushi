import { getMyOrders } from "../../../features/orders/queries";
import OrdersView from "./OrdersView";

export default async function OrdersContent() {
  const orders = await getMyOrders();

  return (
    <OrdersView
      orders={orders?.map((order) => ({
        reference: order.reference,
        createdAt: order.createdAt.toISOString(),
        status: String(order.status),
        area: order.locationNameSnapshot ?? "",
        currency: order.currency,
        totalMinor: order.totalMinor,
        items: order.items.map(({ quantity, productName, productImageUrl, lineTotalMinor }) => ({
          quantity,
          productName,
          image: productImageUrl,
          lineTotalMinor,
        })),
      })) ?? null}
    />
  );
}