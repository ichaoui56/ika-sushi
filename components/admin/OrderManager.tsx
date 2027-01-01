"use client";

import { useEffect, useState, type FormEvent } from "react";
import { usePathname, useRouter } from "next/navigation";
import { OrderStatus } from "@prisma/client";
import { assignDeliveryOrders, confirmOrder as confirmOrderAction, getAdminOrderDetailAction, updateOrderStatus } from "../../features/orders/actions";
import "./OrderManagement.css";

type OrderView = "cards" | "list";

interface OrderRow {
  id: string;
  reference: string;
  customerName: string;
  customerPhone: string;
  status: OrderStatus;
  paymentStatus: string;
  subtotalMinor: number;
  discountMinor: number;
  deliveryFeeMinor: number;
  totalMinor: number;
  currency: string;
  createdAt: string;
  locationNameSnapshot: string;
  items: { productName: string; quantity: number; unitPriceMinor: number; lineTotalMinor: number }[];
  assignment: { deliveryPerson: { id: string; name: string; phone: string } } | null;
}

type OrderDetail = NonNullable<Awaited<ReturnType<typeof getAdminOrderDetailAction>>>;
type DeliveryPersonOption = { id: string; name: string; phone: string };

const statusLabels: Record<OrderStatus, string> = {
  PENDING: "En attente",
  CONFIRMED: "Confirmée",
  PREPARING: "En préparation",
  READY_FOR_DELIVERY: "Prête à livrer",
  ASSIGNED: "Livreur assigné",
  OUT_FOR_DELIVERY: "En livraison",
  DELIVERED: "Livrée",
  DELIVERY_FAILED: "Livraison à vérifier",
  CANCELLED: "Annulée",
};

const paymentStatusLabels: Record<string, string> = {
  PENDING: "En attente",
  PAID: "Payé",
  REFUNDED: "Remboursé",
};

function statusClass(status: OrderStatus) {
  return `is-${status.toLowerCase().replaceAll("_", "-")}`;
}

function canAssignOrder(status: OrderStatus) {
  return status === "CONFIRMED" || status === "READY_FOR_DELIVERY" || status === "ASSIGNED" || status === "DELIVERY_FAILED";
}

function canCancelOrder(status: OrderStatus) {
  return status === "PENDING" || status === "CONFIRMED" || status === "PREPARING" || status === "READY_FOR_DELIVERY" || status === "DELIVERY_FAILED";
}

function formatMoney(minor: number, currency: string) {
  return new Intl.NumberFormat("fr-MA", { style: "currency", currency }).format(minor / 100);
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" })[character] ?? character);
}

function receiptHtml(order: OrderRow) {
  const items = order.items.map((item) => `<tr><td><strong>${escapeHtml(item.productName)}</strong><small>${item.quantity} × ${escapeHtml(formatMoney(item.unitPriceMinor, order.currency))}</small></td><td>${escapeHtml(formatMoney(item.lineTotalMinor, order.currency))}</td></tr>`).join("");
  const discount = order.discountMinor > 0 ? `<div><dt>Remise</dt><dd>−${escapeHtml(formatMoney(order.discountMinor, order.currency))}</dd></div>` : "";
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Ticket ${escapeHtml(order.reference)}</title><style>
    @page{size:80mm auto;margin:2mm}*{box-sizing:border-box}body{width:76mm;margin:0 auto;color:#171717;font:11px/1.3 Arial,sans-serif}header{text-align:center;padding:0 0 7px;border-bottom:1px dashed #555}header img{display:block;width:auto;height:auto;max-width:44mm;max-height:18mm;margin:0 auto 4px}header h1{margin:0;font-size:15px;letter-spacing:1px}header p{margin:1px 0;color:#555;font-size:9px}.order{padding:5px 0;border-bottom:1px dashed #555}.order div{display:flex;justify-content:space-between;gap:6px}.order p{margin:2px 0}.order .reference{font-weight:bold;font-size:12px}.items{width:100%;border-collapse:collapse}.items td{padding:4px 0;vertical-align:top}.items td:last-child{text-align:right;white-space:nowrap}.items tr+tr td{border-top:1px dotted #bbb}.items small{display:block;color:#555;font-size:9px}.totals{padding:5px 0;border-top:1px dashed #555}.totals div{display:flex;justify-content:space-between;gap:6px;padding:1px 0}.totals dt,.totals dd{margin:0}.totals .grand{margin-top:3px;padding-top:4px;border-top:1px solid #222;font-size:13px;font-weight:bold}.thanks{padding:7px 0;text-align:center;border-top:1px dashed #555;font-weight:bold}@media print{body{width:auto}}
    </style></head><body><header><img src="/logo.png" alt="IKA Sushi"><h1>IKA SUSHI</h1><p>TICKET DE COMMANDE</p></header><section class="order"><div class="reference"><span>${escapeHtml(order.reference)}</span><span>${escapeHtml(statusLabels[order.status])}</span></div><p>${escapeHtml(new Date(order.createdAt).toLocaleString("fr-MA", { dateStyle: "medium", timeStyle: "short" }))}</p><p><strong>${escapeHtml(order.customerName)}</strong> · ${escapeHtml(order.customerPhone)}</p><p>${escapeHtml(order.locationNameSnapshot)}</p></section><table class="items"><tbody>${items}</tbody></table><dl class="totals"><div><dt>Sous-total</dt><dd>${escapeHtml(formatMoney(order.subtotalMinor, order.currency))}</dd></div>${discount}<div><dt>Livraison</dt><dd>${escapeHtml(formatMoney(order.deliveryFeeMinor, order.currency))}</dd></div><div class="grand"><dt>Total</dt><dd>${escapeHtml(formatMoney(order.totalMinor, order.currency))}</dd></div></dl><footer class="thanks">Merci pour votre commande !</footer></body></html>`;
}

function groupByDay(orders: OrderRow[]) {
  const grouped = new Map<string, { date: Date; orders: OrderRow[] }>();
  for (const order of orders) {
    const date = new Date(order.createdAt);
    const key = date.toLocaleDateString("sv-SE");
    const group = grouped.get(key) ?? { date, orders: [] };
    group.orders.push(order);
    grouped.set(key, group);
  }
  return [...grouped.entries()].sort(([first], [second]) => second.localeCompare(first)).map(([key, group]) => ({ key, ...group }));
}

function whatsappHref(phone: string) {
  const digits = phone.replace(/\D/g, "");
  const international = digits.startsWith("0") && digits.length === 10 ? `212${digits.slice(1)}` : digits;
  return `https://wa.me/${international}`;
}

function OrderActions({ order, onDetails, onPrint }: { order: OrderRow; onDetails: () => void; onPrint: () => void }) {
  return (
    <div className="Ika-orders-actions">
      <a href={`tel:${order.customerPhone}`} aria-label={`Appeler ${order.customerName}`} title="Appeler le client"><i className="fas fa-phone" aria-hidden="true" /></a>
      <a href={whatsappHref(order.customerPhone)} aria-label={`Écrire à ${order.customerName} sur WhatsApp`} title="Écrire sur WhatsApp" target="_blank" rel="noreferrer"><i className="fab fa-whatsapp" aria-hidden="true" /></a>
      <button type="button" onClick={onDetails}><i className="far fa-eye" aria-hidden="true" /><span>Détails</span></button>
      <button type="button" onClick={onPrint} title="Imprimer le ticket" aria-label={`Imprimer le ticket ${order.reference}`}><i className="fas fa-print" aria-hidden="true" /><span>Ticket</span></button>
    </div>
  );
}

function InlineAssignmentControl({ order, deliveryPeople, onAssign }: {
  order: OrderRow;
  deliveryPeople: DeliveryPersonOption[];
  onAssign: (orderId: string, deliveryPersonId: string) => Promise<{ success: boolean; message: string }>;
}) {
  const assignedPersonId = order.assignment?.deliveryPerson.id ?? "";
  const [deliveryPersonId, setDeliveryPersonId] = useState(assignedPersonId);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const assignable = canAssignOrder(order.status);

  useEffect(() => setDeliveryPersonId(assignedPersonId), [assignedPersonId]);

  const assign = async () => {
    if (!assignable || !deliveryPersonId || deliveryPersonId === assignedPersonId) return;
    setPending(true);
    setError("");
    try {
      const result = await onAssign(order.id, deliveryPersonId);
      if (!result.success) setError(result.message);
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="Ika-orders-inline-assignment">
      <label>
        <select aria-label={`Livreur pour ${order.reference}`} value={deliveryPersonId} disabled={pending || !deliveryPeople.length} onChange={(event) => setDeliveryPersonId(event.target.value)}>
          <option value="">Choisir un livreur</option>
          {deliveryPeople.map((person) => <option value={person.id} key={person.id}>{person.name}</option>)}
        </select>
      </label>
      <button type="button" disabled={!assignable || !deliveryPersonId || deliveryPersonId === assignedPersonId || pending} onClick={() => void assign()}>
        <i className={`fas ${pending ? "fa-spinner fa-spin" : "fa-user-plus"}`} aria-hidden="true" />
        <span>{pending ? "Attribution…" : assignedPersonId ? "Réassigner" : "Assigner"}</span>
      </button>
      {!deliveryPeople.length && <p>Aucun livreur actif.</p>}
      {error && <p className="Ika-orders-error" role="alert">{error}</p>}
    </div>
  );
}

function OrderDrawer({ order, loading, error, assignmentError, canManage, canAssign, deliveryPeople, selectedDeliveryPersonId, assignmentPending, pending, onClose, onSelectedDeliveryPersonChange, onAssign, onConfirm, onCancel }: {
  order: OrderDetail | null;
  loading: boolean;
  error: string;
  assignmentError: string;
  canManage: boolean;
  canAssign: boolean;
  deliveryPeople: DeliveryPersonOption[];
  selectedDeliveryPersonId: string;
  assignmentPending: boolean;
  pending: boolean;
  onClose: () => void;
  onSelectedDeliveryPersonChange: (deliveryPersonId: string) => void;
  onAssign: () => void;
  onConfirm: (orderId: string) => void;
  onCancel: (orderId: string, status: OrderStatus) => void;
}) {
  return (
    <div className="Ika-orders-drawer-layer">
      <button type="button" className="Ika-orders-drawer-scrim" aria-label="Fermer les détails de la commande" onClick={onClose} />
      <aside className="Ika-orders-drawer" role="dialog" aria-modal="true" aria-labelledby="Ika-orders-drawer-title">
        <header className="Ika-orders-drawer-header">
          <div><span>DÉTAILS DE LA COMMANDE</span><h2 id="Ika-orders-drawer-title">{order?.reference ?? "Commande"}</h2></div>
          <button type="button" className="Ika-icon-outline" aria-label="Fermer" onClick={onClose}><i className="fas fa-times" aria-hidden="true" /></button>
        </header>
        {loading ? <div className="Ika-orders-drawer-state" aria-live="polite">Chargement des détails…</div>
          : error ? <p className="Ika-orders-error" role="alert">{error}</p>
            : order && <>
              <div className="Ika-orders-drawer-content">
                <section className="Ika-orders-detail-status">
                  <span className={`Ika-orders-status-pill ${statusClass(order.status)}`}>{statusLabels[order.status]}</span>
                  <time dateTime={order.createdAt}>{new Date(order.createdAt).toLocaleString("fr-MA", { dateStyle: "full", timeStyle: "short" })}</time>
                </section>
                <section className="Ika-orders-detail-section">
                  <h3>Client</h3>
                  <strong className="Ika-orders-customer-name">{order.customerName}</strong>
                  <span className="Ika-orders-customer-phone">{order.customerPhone}</span>
                  <div className="Ika-orders-contact-actions">
                    <a href={`tel:${order.customerPhone}`}><i className="fas fa-phone" aria-hidden="true" /> Appeler</a>
                    <a href={whatsappHref(order.customerPhone)} target="_blank" rel="noreferrer"><i className="fab fa-whatsapp" aria-hidden="true" /> WhatsApp</a>
                  </div>
                </section>
                <section className="Ika-orders-detail-section">
                  <h3>Livraison</h3>
                  <dl className="Ika-orders-detail-list">
                    <div><dt>Zone</dt><dd>{order.locationName}</dd></div>
                    <div><dt>Adresse</dt><dd>{order.address || "—"}</dd></div>
                    <div><dt>Livreur</dt><dd>{order.deliveryPerson ? <>{order.deliveryPerson.name} · <a href={`tel:${order.deliveryPerson.phone}`}>{order.deliveryPerson.phone}</a></> : "Non assigné"}</dd></div>
                    {order.deliveryNotes && <div><dt>Instructions</dt><dd>{order.deliveryNotes}</dd></div>}
                    {order.cancellationReason && <div><dt>Motif d'annulation</dt><dd>{order.cancellationReason}</dd></div>}
                  </dl>
                </section>
                <section className="Ika-orders-detail-section">
                  <h3>Paiement</h3>
                  <dl className="Ika-orders-detail-list">
                    <div><dt>Statut</dt><dd>{paymentStatusLabels[order.paymentStatus] ?? order.paymentStatus}</dd></div>
                    <div><dt>Moyen</dt><dd>{order.paymentMethod === "CASH_ON_DELIVERY" ? "Espèces à la livraison" : order.paymentMethod}</dd></div>
                  </dl>
                </section>
                {canAssign && canAssignOrder(order.status) && <section className="Ika-orders-detail-section Ika-orders-assignment-section">
                  <h3>Attribution du livreur</h3>
                  {assignmentError && <p className="Ika-orders-error" role="alert">{assignmentError}</p>}
                  {deliveryPeople.length ? <>
                    <label htmlFor="Ika-orders-delivery-person">Livreur disponible</label>
                    <select id="Ika-orders-delivery-person" value={selectedDeliveryPersonId} disabled={assignmentPending} onChange={(event) => onSelectedDeliveryPersonChange(event.target.value)}>
                      <option value="">Choisir un livreur</option>
                      {deliveryPeople.map((person) => <option value={person.id} key={person.id}>{person.name} · {person.phone}</option>)}
                    </select>
                    <button className="Ika-orders-assign-button" type="button" disabled={!canAssignOrder(order.status) || !selectedDeliveryPersonId || selectedDeliveryPersonId === order.deliveryPerson?.id || assignmentPending} onClick={onAssign}>
                      <i className={`fas ${assignmentPending ? "fa-spinner fa-spin" : "fa-user-plus"}`} aria-hidden="true" />
                      {assignmentPending ? "Attribution…" : order.deliveryPerson ? "Réassigner la commande" : "Assigner la commande"}
                    </button>
                  </> : <p>Aucun livreur actif n'est disponible.</p>}
                </section>}
                <section className="Ika-orders-detail-section">
                  <h3>Articles</h3>
                  <ul className="Ika-orders-detail-items">
                    {order.items.map((item, index) => <li key={`${item.name}-${index}`}><div><strong>{item.name}</strong><span>{item.quantity} × {formatMoney(item.unitPriceMinor, order.currency)}</span></div><b>{formatMoney(item.lineTotalMinor, order.currency)}</b></li>)}
                  </ul>
                  <dl className="Ika-orders-detail-totals">
                    <div><dt>Sous-total</dt><dd>{formatMoney(order.subtotalMinor, order.currency)}</dd></div>
                    {order.discountMinor > 0 && <div><dt>Remise</dt><dd>−{formatMoney(order.discountMinor, order.currency)}</dd></div>}
                    <div><dt>Livraison</dt><dd>{formatMoney(order.deliveryFeeMinor, order.currency)}</dd></div>
                    <div className="is-total"><dt>Total</dt><dd>{formatMoney(order.totalMinor, order.currency)}</dd></div>
                  </dl>
                </section>
                <section className="Ika-orders-detail-section">
                  <h3>Historique</h3>
                  <ol className="Ika-orders-history">
                    {order.history.map((entry, index) => <li key={`${entry.status}-${entry.createdAt}`}>
                      <span className="Ika-orders-history-dot" />
                      <div><strong>{entry.status === "PENDING" ? "Commande passée" : statusLabels[entry.status]}</strong><time dateTime={entry.createdAt}>{new Date(entry.createdAt).toLocaleString("fr-MA", { dateStyle: "medium", timeStyle: "short" })}</time>{entry.note && <p>{entry.note}</p>}</div>
                    </li>)}
                  </ol>
                </section>
              </div>
              {canManage && canCancelOrder(order.status) && <footer className="Ika-orders-drawer-footer">
                {order.status === "PENDING" && <button className="Ika-orders-confirm-button" type="button" disabled={pending} onClick={() => onConfirm(order.id)}>
                  <i className={`fas ${pending ? "fa-spinner fa-spin" : "fa-check"}`} aria-hidden="true" />
                  {pending ? "Confirmation…" : "Confirmer la commande"}
                </button>}
                <button className="Ika-orders-cancel-button" type="button" disabled={pending} onClick={() => onCancel(order.id, order.status)}>Annuler la commande</button>
              </footer>}
            </>}
      </aside>
    </div>
  );
}

function ordersHref(view: OrderView, status: string, from: string, to: string, query: string, allDates = false, page = 1) {
  const params = new URLSearchParams({ view });
  if (status) params.set("status", status);
  if (from) params.set("from", from);
  if (to) params.set("to", to);
  if (query) params.set("q", query);
  if (allDates) params.set("all", "1");
  if (page > 1) params.set("page", String(page));
  return `/admin/orders?${params.toString()}`;
}

export default function OrderManager({ orders, page, hasNextPage, hasPreviousPage, canManage, canAssign, deliveryPeople, view, status, from, to, query, allDates, today }: {
  orders: OrderRow[];
  page: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
  canManage: boolean;
  canAssign: boolean;
  deliveryPeople: DeliveryPersonOption[];
  view: OrderView;
  status: string;
  from: string;
  to: string;
  query: string;
  allDates: boolean;
  today: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [rows, setRows] = useState(orders);
  const [searchValue, setSearchValue] = useState(query);
  const [selectedOrder, setSelectedOrder] = useState<OrderDetail | null>(null);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [selectedDeliveryPersonId, setSelectedDeliveryPersonId] = useState("");
  const [assignmentPending, setAssignmentPending] = useState(false);
  const [assignmentError, setAssignmentError] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const groupedOrders = groupByDay(rows);

  useEffect(() => setRows(orders), [orders]);
  useEffect(() => setSearchValue(query), [query]);
  useEffect(() => {
    if (!selectedOrderId) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSelectedOrderId(null);
        setSelectedOrder(null);
      }
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [selectedOrderId]);

  useEffect(() => {
    const orderId = new URLSearchParams(window.location.search).get("orderId");
    if (orderId) void openDetails(orderId);
  }, []);

  const openDetails = async (orderId: string) => {
    setSelectedOrderId(orderId);
    setSelectedOrder(null);
    setSelectedDeliveryPersonId("");
    setAssignmentError("");
    setDetailError("");
    setDetailLoading(true);
    try {
      const details = await getAdminOrderDetailAction(orderId);
      if (!details) setDetailError("La commande est introuvable.");
      else {
        setSelectedOrder(details);
        setSelectedDeliveryPersonId(details.deliveryPerson?.id ?? "");
      }
    } catch (loadError) {
      setDetailError(loadError instanceof Error ? loadError.message : "Impossible de charger la commande.");
    } finally {
      setDetailLoading(false);
    }
  };

  const printOrder = (order: OrderRow) => {
    setError("");
    const printFrame = document.createElement("iframe");
    printFrame.title = `Ticket ${order.reference}`;
    printFrame.setAttribute("aria-hidden", "true");
    printFrame.style.cssText = "position:fixed;left:-10000px;top:0;width:80mm;height:1px;border:0";
    try {
      document.body.appendChild(printFrame);
      const printWindow = printFrame.contentWindow;
      const printDocument = printFrame.contentDocument;
      if (!printWindow || !printDocument) throw new Error("Impossible d'ouvrir l'aperçu d'impression.");
      printWindow.addEventListener("afterprint", () => printFrame.remove(), { once: true });
      printDocument.open();
      printDocument.write(receiptHtml(order));
      printDocument.close();
      printWindow.focus();
      printWindow.print();
    } catch (printError) {
      printFrame.remove();
      setError(printError instanceof Error ? printError.message : "Impossible de préparer le ticket.");
    }
  };

  const assignSelectedOrder = async () => {
    if (!selectedOrder || !selectedDeliveryPersonId) return;
    setAssignmentPending(true);
    setAssignmentError("");
    try {
      const result = await performAssignment(selectedOrder.id, selectedDeliveryPersonId);
      if (!result.success) {
        setAssignmentError(result.message);
      }
    } finally {
      setAssignmentPending(false);
    }
  };

  const confirmSelectedOrder = async (orderId: string) => {
    setPendingId(orderId);
    setError("");
    setNotice("");
    try {
      const result = await confirmOrderAction(orderId);
      if (!result.success) {
        setError(result.message);
        return;
      }
      const confirmedAt = new Date().toISOString();
      setRows((current) => current.map((order) => order.id === orderId ? { ...order, status: "CONFIRMED" } : order));
      setSelectedOrder((current) => current?.id === orderId ? {
        ...current,
        status: "CONFIRMED",
        history: [{ status: "CONFIRMED", previous: "PENDING", note: null, createdAt: confirmedAt, changedBy: "Vous" }, ...current.history],
      } : current);
      setNotice("Commande confirmée.");
      router.refresh();
    } catch (confirmError) {
      setError(confirmError instanceof Error ? confirmError.message : "Impossible de confirmer la commande.");
    } finally {
      setPendingId(null);
    }
  };

  const performAssignment = async (orderId: string, deliveryPersonId: string) => {
    const deliveryPerson = deliveryPeople.find((person) => person.id === deliveryPersonId);
    if (!deliveryPerson) return { success: false, message: "Choisissez un livreur actif." };
    setNotice("");
    let result;
    try {
      result = await assignDeliveryOrders({ orderIds: [orderId], deliveryPersonId });
    } catch (assignmentFailure) {
      return { success: false, message: assignmentFailure instanceof Error ? assignmentFailure.message : "Impossible d'assigner ce livreur." };
    }
    if (!result.success) return result;

    const assignedAt = new Date().toISOString();
    setRows((current) => current.map((order) => order.id === orderId
      ? { ...order, status: "READY_FOR_DELIVERY", assignment: { deliveryPerson: { id: deliveryPerson.id, name: deliveryPerson.name, phone: deliveryPerson.phone } } }
      : order));
    setSelectedOrder((current) => current?.id === orderId ? {
      ...current,
      status: "READY_FOR_DELIVERY",
      deliveryPerson: { id: deliveryPerson.id, name: deliveryPerson.name, phone: deliveryPerson.phone },
      history: [
        { status: "READY_FOR_DELIVERY", previous: current.status, note: null, createdAt: assignedAt, changedBy: "Vous" },
        { status: "ASSIGNED", previous: null, note: null, createdAt: assignedAt, changedBy: "Vous" },
        ...current.history,
      ],
    } : current);
    setNotice("Livreur assigné. La commande est prête à être livrée.");
    router.refresh();
    return result;
  };

  const changeStatus = async (orderId: string, currentStatus: OrderStatus, value: string) => {
    const nextStatus = value as OrderStatus;
    if (nextStatus === currentStatus) return;
    const note = nextStatus === "CANCELLED" ? window.prompt("Motif de l'annulation :")?.trim() : undefined;
    if (nextStatus === "CANCELLED" && !note) return;
    setPendingId(orderId);
    setError("");
    setNotice("");
    try {
      const result = await updateOrderStatus(orderId, nextStatus, note);
      if (!result.success) setError(result.message);
      else {
        setNotice("Commande annulée.");
        setRows((current) => current.map((order) => order.id === orderId ? { ...order, status: nextStatus } : order));
        setSelectedOrder((current) => current?.id === orderId ? {
          ...current,
          status: nextStatus,
          history: [{ status: nextStatus, previous: current.status, note: note ?? null, createdAt: new Date().toISOString(), changedBy: "Vous" }, ...current.history],
        } : current);
        router.refresh();
      }
    } catch (statusFailure) {
      setError(statusFailure instanceof Error ? statusFailure.message : "Impossible de mettre à jour la commande.");
    } finally { setPendingId(null); }
  };

  const applyFilters = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const params = new URLSearchParams({ view });
    const nextStatus = String(formData.get("status") ?? "");
    const nextFrom = String(formData.get("from") ?? "");
    const nextTo = String(formData.get("to") ?? "");
    const nextQuery = String(formData.get("q") ?? "").trim();
    if (nextStatus) params.set("status", nextStatus);
    if (nextFrom) params.set("from", nextFrom);
    if (nextTo) params.set("to", nextTo);
    if (nextQuery) params.set("q", nextQuery);
    if (allDates && !nextFrom && !nextTo) params.set("all", "1");
    router.push(`${pathname}?${params.toString()}`);
  };

  return (
    <section className="Ika-orders-manager">
      <header className="Ika-orders-toolbar">
        <form className="Ika-orders-filters" onSubmit={applyFilters}>
          <label className="Ika-orders-search"><span>Rechercher</span><div><i className="fas fa-search" aria-hidden="true" /><input name="q" type="search" value={searchValue} onChange={(event) => setSearchValue(event.target.value)} placeholder="Référence, client, téléphone" /></div></label>
          <label><span>Statut</span><select name="status" defaultValue={status}><option value="">Tous les statuts</option>{Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          <label><span>Du</span><input type="date" name="from" defaultValue={from} /></label>
          <label><span>Au</span><input type="date" name="to" defaultValue={to} /></label>
          <button type="submit" className="Ika-orders-filter-submit"><i className="fas fa-filter" aria-hidden="true" /><span>Filtrer</span></button>
          {(status || from || to || query || allDates) && <button type="button" className="Ika-orders-filter-clear" onClick={() => router.push(allDates ? ordersHref(view, status, today, today, query) : ordersHref(view, status, "", "", query, true))}>{allDates ? "Aujourd'hui" : "Toutes les dates"}</button>}
        </form>
        <div className="Ika-orders-view-switch" role="group" aria-label="Disposition des commandes">
          <button type="button" aria-pressed={view === "cards"} className={view === "cards" ? "is-active" : ""} onClick={() => router.push(ordersHref("cards", status, from, to, query, allDates, page))} title="Cartes"><i className="fas fa-th-large" aria-hidden="true" /><span>Cartes</span></button>
          <button type="button" aria-pressed={view === "list"} className={view === "list" ? "is-active" : ""} onClick={() => router.push(ordersHref("list", status, from, to, query, allDates, page))} title="Liste"><i className="fas fa-list" aria-hidden="true" /><span>Liste</span></button>
        </div>
      </header>
      <div className="Ika-orders-results-bar"><strong>{rows.length}</strong><span>{rows.length === 1 ? "commande" : "commandes"}</span>{allDates ? <span className="Ika-orders-range-label">Toutes les dates</span> : from === today && to === today ? <span className="Ika-orders-range-label">Aujourd'hui</span> : (from || to) && <span className="Ika-orders-range-label">Période sélectionnée</span>}</div>
      {(hasPreviousPage || hasNextPage) && <nav className="Ika-orders-pagination" aria-label="Pagination des commandes">
        <span>Page {page}</span>
        <button type="button" disabled={!hasPreviousPage} onClick={() => router.push(ordersHref(view, status, from, to, query, allDates, page - 1))}>Précédente</button>
        <button type="button" disabled={!hasNextPage} onClick={() => router.push(ordersHref(view, status, from, to, query, allDates, page + 1))}>Suivante</button>
      </nav>}
      {error && <p className="Ika-orders-error" role="alert">{error}</p>}
      {notice && <p className="Ika-orders-notice" role="status">{notice}</p>}
      {rows.length === 0 ? <div className="Ika-orders-empty"><i className="fas fa-inbox" aria-hidden="true" /><h2>Aucune commande trouvée</h2><p>Modifiez la période ou les filtres pour afficher des commandes.</p></div> : groupedOrders.map((group) => (
        <section className="Ika-orders-day-group" key={group.key}>
          <header className="Ika-orders-day-heading"><div><span>{group.date.toLocaleDateString("fr-MA", { weekday: "long" })}</span><h2>{group.date.toLocaleDateString("fr-MA", { day: "numeric", month: "long", year: "numeric" })}</h2></div><span className="Ika-orders-day-count">{group.orders.length} {group.orders.length === 1 ? "commande" : "commandes"}</span></header>
          {view === "cards" ? <div className="Ika-orders-card-grid">{group.orders.map((order) => (
            <article className="Ika-order-card" key={order.id}>
              <header><span>{order.reference}</span><time dateTime={order.createdAt}>{new Date(order.createdAt).toLocaleTimeString("fr-MA", { hour: "2-digit", minute: "2-digit" })}</time></header>
              <button type="button" className="Ika-order-card-customer" onClick={() => void openDetails(order.id)}><strong>{order.customerName}</strong><span>{order.customerPhone}</span></button>
              <div className="Ika-order-card-meta"><span><i className="fas fa-map-marker-alt" aria-hidden="true" />{order.locationNameSnapshot}</span><strong>{formatMoney(order.totalMinor, order.currency)}</strong></div>
              <div className="Ika-order-card-footer"><span className={`Ika-orders-status-pill ${statusClass(order.status)}`}>{statusLabels[order.status]}</span><span className="Ika-orders-payment-status">Paiement · {paymentStatusLabels[order.paymentStatus] ?? order.paymentStatus}</span>{order.assignment && <a className="Ika-order-assignee" href={`tel:${order.assignment.deliveryPerson.phone}`}><i className="fas fa-motorcycle" aria-hidden="true" />{order.assignment.deliveryPerson.name}</a>}</div>
              {canManage && order.status === "PENDING" && <button className="Ika-orders-confirm-button" type="button" disabled={pendingId === order.id} onClick={() => void confirmSelectedOrder(order.id)}><i className={`fas ${pendingId === order.id ? "fa-spinner fa-spin" : "fa-check"}`} aria-hidden="true" />{pendingId === order.id ? "Confirmation…" : "Confirmer la commande"}</button>}
              {canAssign && order.status === "CONFIRMED" && <InlineAssignmentControl order={order} deliveryPeople={deliveryPeople} onAssign={performAssignment} />}
              <OrderActions order={order} onDetails={() => void openDetails(order.id)} onPrint={() => printOrder(order)} />
            </article>
          ))}</div> : (
            <div className="Ika-admin-table-scroll Ika-orders-list-scroll"><table className="Ika-admin-table Ika-orders-list"><thead><tr><th>Commande</th><th>Client</th><th>Zone</th><th>Total</th><th>Paiement</th><th>Livreur</th><th>Statut</th><th aria-label="Actions" /></tr></thead><tbody>
              {group.orders.map((order) => <tr key={order.id}>
                <td><button className="Ika-orders-reference-button" type="button" onClick={() => void openDetails(order.id)}>{order.reference}<time dateTime={order.createdAt}>{new Date(order.createdAt).toLocaleTimeString("fr-MA", { hour: "2-digit", minute: "2-digit" })}</time></button></td>
                <td><strong>{order.customerName}</strong><a className="Ika-orders-phone-link" href={`tel:${order.customerPhone}`}>{order.customerPhone}</a></td>
                <td>{order.locationNameSnapshot}</td><td><strong>{formatMoney(order.totalMinor, order.currency)}</strong></td><td><span className="Ika-orders-payment-status">{paymentStatusLabels[order.paymentStatus] ?? order.paymentStatus}</span></td><td>{canAssign && order.status === "CONFIRMED" ? <InlineAssignmentControl order={order} deliveryPeople={deliveryPeople} onAssign={performAssignment} /> : order.assignment ? <a href={`tel:${order.assignment.deliveryPerson.phone}`}>{order.assignment.deliveryPerson.name}</a> : "Non assigné"}</td>
                <td>{canManage && order.status === "PENDING" ? <button className="Ika-orders-confirm-button" type="button" disabled={pendingId === order.id} onClick={() => void confirmSelectedOrder(order.id)}><i className={`fas ${pendingId === order.id ? "fa-spinner fa-spin" : "fa-check"}`} aria-hidden="true" />{pendingId === order.id ? "Confirmation…" : "Confirmer"}</button> : <span className={`Ika-orders-status-pill ${statusClass(order.status)}`}>{statusLabels[order.status]}</span>}</td>
                <td><OrderActions order={order} onDetails={() => void openDetails(order.id)} onPrint={() => printOrder(order)} /></td>
              </tr>)}
            </tbody></table></div>
          )}
        </section>
      ))}
      {selectedOrderId && <OrderDrawer order={selectedOrder} loading={detailLoading} error={detailError} assignmentError={assignmentError} canManage={canManage} canAssign={canAssign} deliveryPeople={deliveryPeople} selectedDeliveryPersonId={selectedDeliveryPersonId} assignmentPending={assignmentPending} pending={pendingId === selectedOrderId} onClose={() => { setSelectedOrderId(null); setSelectedOrder(null); }} onSelectedDeliveryPersonChange={setSelectedDeliveryPersonId} onAssign={() => void assignSelectedOrder()} onConfirm={(id) => void confirmSelectedOrder(id)} onCancel={(id, current) => void changeStatus(id, current, "CANCELLED")} />}
    </section>
  );
}
