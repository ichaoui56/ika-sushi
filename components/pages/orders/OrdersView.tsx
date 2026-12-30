"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useLocale } from "../../i18n/LocaleProvider";
import { toLocalImageUrl } from "../../../lib/image-url";
import { logoutAction } from "../../../features/auth/actions";

interface Order {
  reference: string;
  createdAt: string;
  status: string;
  area: string;
  currency: string;
  totalMinor: number;
  items: { quantity: number; productName: string; image: string | null; lineTotalMinor: number }[];
}

const PAGE_SIZE = 6;

const copy = {
  fr: { back: "Retour au menu", logout: "Déconnexion", eyebrow: "Votre activité IKA", a: "Mes", b: "Commandes", sub: "Suivez vos commandes et retrouvez tout votre historique.", menu: "Parcourir le menu", history: "Historique des commandes", historySub: "Retrouvez toutes vos commandes passées", count: "commande(s)", all: "Toutes les commandes", area: "Zone de livraison", details: "Voir détails", total: "Total", close: "Fermer", prev: "Page précédente", next: "Page suivante", signTitle: "Connectez-vous pour voir vos commandes", sign: "Se connecter", emptyTitle: "Aucune commande pour le moment", emptyText: "Votre prochaine expérience gourmande commence ici.", discover: "Découvrir le menu" },
  en: { back: "Back to menu", logout: "Log out", eyebrow: "Your IKA activity", a: "My", b: "Orders", sub: "Track your orders and revisit your history.", menu: "Browse menu", history: "Order history", historySub: "All your past orders", count: "order(s)", all: "All orders", area: "Delivery area", details: "View details", total: "Total", close: "Close", prev: "Previous page", next: "Next page", signTitle: "Sign in to view your orders", sign: "Sign in", emptyTitle: "No orders yet", emptyText: "Your next tasty experience starts here.", discover: "Explore the menu" },
  ar: { back: "العودة إلى القائمة", logout: "تسجيل الخروج", eyebrow: "نشاطك في IKA", a: "", b: "طلباتي", sub: "تتبع طلباتك وراجع سجلك.", menu: "تصفح القائمة", history: "سجل الطلبات", historySub: "جميع طلباتك السابقة", count: "طلبات", all: "كل الطلبات", area: "منطقة التوصيل", details: "عرض التفاصيل", total: "المجموع", close: "إغلاق", prev: "الصفحة السابقة", next: "الصفحة التالية", signTitle: "سجل الدخول لعرض طلباتك", sign: "تسجيل الدخول", emptyTitle: "لا توجد طلبات بعد", emptyText: "تجربتك الشهية القادمة تبدأ هنا.", discover: "اكتشف القائمة" },
};

// status: [tone, icon, fr, en, ar]
const statuses: Record<string, string[]> = {
  PENDING: ["amber", "fa-clock", "En attente", "Pending", "قيد الانتظار"],
  CONFIRMED: ["blue", "fa-check", "Confirmée", "Confirmed", "مؤكد"],
  PREPARING: ["violet", "fa-utensils", "En préparation", "Preparing", "قيد التحضير"],
  ASSIGNED: ["cyan", "fa-motorcycle", "Livreur assigné", "Delivery person assigned", "تم تعيين سائق"],
  READY_FOR_DELIVERY: ["cyan", "fa-truck", "Prête à livrer", "Ready for delivery", "جاهز للتوصيل"],
  OUT_FOR_DELIVERY: ["cyan", "fa-truck", "En livraison", "Out for delivery", "في الطريق"],
  DELIVERY_FAILED: ["red", "fa-exclamation-circle", "Livraison à vérifier", "Delivery needs attention", "تحتاج التوصيلة إلى متابعة"],
  DELIVERED: ["green", "fa-check-circle", "Livrée", "Delivered", "تم التوصيل"],
  CANCELLED: ["red", "fa-times-circle", "Annulée", "Cancelled", "ملغى"],
};

export default function OrdersView({ orders }: { orders: Order[] | null }) {
  const { locale } = useLocale();
  const lang = locale === "en" || locale === "ar" ? locale : "fr";
  const t = copy[lang];
  const [filter, setFilter] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Order | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (selected && !dialogRef.current?.open) dialogRef.current?.showModal();
  }, [selected]);

  const money = (minor: number, currency: string) => new Intl.NumberFormat(lang, { style: "currency", currency }).format(minor / 100);
  const date = (iso: string) => new Intl.DateTimeFormat(lang, { dateStyle: "medium", timeZone: "Africa/Casablanca" }).format(new Date(iso));
  const label = (status: string) => statuses[status]?.[lang === "fr" ? 2 : lang === "en" ? 3 : 4] ?? status.replaceAll("_", " ");
  const badge = (status: string) => (
    <span className={`ikao-status is-${statuses[status]?.[0] ?? "other"}`}>
      <i className={`fas ${statuses[status]?.[1] ?? "fa-circle"}`} aria-hidden="true" /> {label(status)}
    </span>
  );

  const filtered = (orders ?? []).filter((order) => !filter || order.status === filter);
  const pages = Math.ceil(filtered.length / PAGE_SIZE);
  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const present = [...new Set((orders ?? []).map((order) => order.status))];

  const empty = (icon: string, title: string, text: string, href: string, action: string) => (
    <div className="ikao-panel ikao-empty">
      <i className={`fas ${icon}`} aria-hidden="true" />
      <h2>{title}</h2>
      {text && <p>{text}</p>}
      <Link className="ikao-cta" href={href}>{action}</Link>
    </div>
  );

  return (
    <main className="ikao" dir={lang === "ar" ? "rtl" : "ltr"}>
      <div className="ikao-wrap">
        <nav className="ikao-nav">
          <Link className="ikao-back" href="/"><i className="fas fa-arrow-left" aria-hidden="true" /> {t.back}</Link>
          <Link href="/"><img src="/logo.png" alt="IKA Sushi" width="92" height="92" /></Link>
          {orders !== null && (
            <form className="ikao-logout-form" action={logoutAction}>
              <button className="ikao-logout" type="submit">
                <i className="fas fa-sign-out-alt" aria-hidden="true" /> {t.logout}
              </button>
            </form>
          )}
        </nav>
        <header className="ikao-hero">
          <div>
            <span>{t.eyebrow}</span>
            <h1>{t.a} <em>{t.b}</em></h1>
            <p>{t.sub}</p>
          </div>
          <Link className="ikao-cta" href="/"><i className="fas fa-utensils" aria-hidden="true" /> {t.menu}</Link>
        </header>

        {orders === null ? empty("fa-user-lock", t.signTitle, "", "/login", t.sign)
          : orders.length === 0 ? empty("fa-box-open", t.emptyTitle, t.emptyText, "/", t.discover)
          : (
            <section className="ikao-panel" aria-labelledby="ikao-history">
              <header className="ikao-head">
                <i className="fas fa-history" aria-hidden="true" />
                <div>
                  <h2 id="ikao-history">{t.history}</h2>
                  <p>{t.historySub} · {orders.length} {t.count}</p>
                </div>
                <select aria-label={t.all} value={filter} onChange={(e) => { setFilter(e.target.value); setPage(1); }}>
                  <option value="">{t.all}</option>
                  {present.map((status) => <option key={status} value={status}>{label(status)}</option>)}
                </select>
              </header>
              {visible.map((order) => (
                <article className="ikao-card" key={order.reference}>
                  <span className="ikao-thumb" aria-hidden="true"><i className="fas fa-utensils" /></span>
                  <div className="ikao-info">
                    <p><strong>{order.reference}</strong><time dateTime={order.createdAt}>{date(order.createdAt)}</time>{badge(order.status)}</p>
                    <p><i className="fas fa-map-marker-alt" aria-hidden="true" /> {t.area} : {order.area}</p>
                    <p><i className="fas fa-box" aria-hidden="true" /> {order.items[0]?.quantity} × {order.items[0]?.productName}{order.items.length > 1 && ` +${order.items.length - 1}`}</p>
                  </div>
                  <strong className="ikao-price">{money(order.totalMinor, order.currency)}</strong>
                  <button type="button" className="ikao-more" onClick={() => setSelected(order)}>{t.details} <i className="fas fa-arrow-right" aria-hidden="true" /></button>
                </article>
              ))}
            </section>
          )}

        {pages > 1 && (
          <nav className="ikao-pages">
            <button type="button" aria-label={t.prev} disabled={page === 1} onClick={() => setPage(page - 1)}>‹</button>
            <span aria-current="page">{page} / {pages}</span>
            <button type="button" aria-label={t.next} disabled={page === pages} onClick={() => setPage(page + 1)}>›</button>
          </nav>
        )}
      </div>

      <dialog ref={dialogRef} className="ikao-dialog" aria-labelledby="ikao-detail" onClose={() => setSelected(null)}>
        {selected && (
          <>
            <h2 id="ikao-detail">{selected.reference}</h2>
            <p>{date(selected.createdAt)} · {t.area} : {selected.area}</p>
            {badge(selected.status)}
            <ul>
              {selected.items.map((item, index) => (
                <li className="ikao-dialog-item" key={index}>
                  <span className="ikao-dialog-item-image" aria-hidden="true">
                    <i className="fas fa-utensils" />
                    {item.image && <img src={toLocalImageUrl(item.image)} alt="" onError={(event) => event.currentTarget.remove()} />}
                  </span>
                  <span className="ikao-dialog-item-name">{item.quantity} × {item.productName}</span>
                  <strong>{money(item.lineTotalMinor, selected.currency)}</strong>
                </li>
              ))}
              <li className="ikao-total"><span>{t.total}</span><strong>{money(selected.totalMinor, selected.currency)}</strong></li>
            </ul>
            <button type="button" className="ikao-cta" onClick={() => dialogRef.current?.close()}>{t.close}</button>
          </>
        )}
      </dialog>
    </main>
  );
}