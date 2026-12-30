"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { CheckoutResult } from "../../../../features/orders/actions";
import { translate } from "../../../i18n/translations";
import { getProductName } from "../../../store/product-locale";
import { toLocalImageUrl } from "../../../../lib/image-url";

type Locale = Parameters<typeof translate>[1];

const copy = {
  fr: { badge: "Finaliser votre commande", title: "Paiement", sub: "Une dernière étape avant de savourer votre commande.", load: ["Nous préparons votre commande…", "Validation de vos informations…", "Un instant, s’il vous plaît…"], done: "Commande réussie !", thanks: "Merci", copy: "Copier", copied: "Référence copiée" },
  en: { badge: "Complete your order", title: "Checkout", sub: "One last step before you enjoy your order.", load: ["Preparing your order…", "Checking your details…", "One moment, please…"], done: "Order placed!", thanks: "Thank you", copy: "Copy", copied: "Reference copied" },
  ar: { badge: "أكمل طلبك", title: "الدفع", sub: "خطوة أخيرة قبل الاستمتاع بطلبك.", load: ["نحضّر طلبك…", "نتحقق من معلوماتك…", "لحظة من فضلك…"], done: "تم إرسال طلبك!", thanks: "شكراً", copy: "نسخ", copied: "تم النسخ" },
};
const text = (locale: Locale) => copy[locale as keyof typeof copy] ?? copy.fr;

function useModal() {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);
  return ref;
}

export function CheckoutHeader({ locale }: { locale: Locale }) {
  const t = text(locale);
  return (
    <header className="ckx-head">
      <Link href="/"><img src="/logo.png" alt="IKA Sushi" width="92" height="92" /></Link>
      <span><i className="fas fa-shopping-cart" aria-hidden="true" /> {t.badge}</span>
      <h1>{t.title}</h1>
      <p>{t.sub}</p>
    </header>
  );
}

function Roll() {
  return <div className="ckx-roll"><img src="/images/sushi-roll.webp" alt="" /></div>;
}

export function OrderLoader({ locale }: { locale: Locale }) {
  const ref = useModal();
  const messages = text(locale).load;
  const [step, setStep] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => setStep((s) => Math.min(s + 1, messages.length - 1)), 1800);
    return () => window.clearInterval(timer);
  }, [messages.length]);
  return (
    <dialog ref={ref} className="ckx-dialog ckx-loader" onCancel={(e) => e.preventDefault()}>
      <img src="/logo.png" alt="" width="80" height="80" />
      <div className="ckx-ring"><Roll /></div>
      <p role="status">{messages[step]}</p>
    </dialog>
  );
}

interface SuccessProps {
  locale: Locale;
  order: CheckoutResult["order"];
  reference: string;
  name: string;
  phone: string;
  area: string;
  address: string;
  hasAccount: boolean;
  formatPrice: (price: number) => string;
}

export function OrderSuccess({ locale, order, reference, name, phone, area, address, hasAccount, formatPrice }: SuccessProps) {
  const ref = useModal();
  const t = text(locale);
  const [copied, setCopied] = useState(false);
  const money = (minor = 0) => formatPrice(minor / 100);
  const copyReference = () => navigator.clipboard?.writeText(reference).then(() => setCopied(true), () => setCopied(false));

  return (
    <dialog ref={ref} className="ckx-dialog ckx-success" aria-labelledby="ckx-done" onCancel={(e) => e.preventDefault()}>
      <span className="ckx-check"><i className="fas fa-check" aria-hidden="true" /></span>
      <Roll />
      <h2 id="ckx-done">{t.done}</h2>
      <p>{t.thanks}, {name}. {translate("Your order details are confirmed.", locale)}</p>
      <button type="button" className="ckx-ref" onClick={copyReference}>
        {translate("Order reference", locale)} : <strong>{reference}</strong>
        <small aria-live="polite">{copied ? t.copied : t.copy}</small>
      </button>
      <ul>
        {order?.items.map((item) => (
          <li key={item.id}>
            <img src={toLocalImageUrl(item.image)} alt="" />
            <span>{getProductName(item, locale)} × {item.quantity}</span>
            <strong>{money(item.lineTotalMinor)}</strong>
          </li>
        ))}
      </ul>
      <dl>
        <dt>{translate("Phone number", locale)}</dt><dd dir="ltr">{phone}</dd>
        <dt>{translate("Delivery area", locale)}</dt><dd>{area}</dd>
        {address && <><dt>{translate("Delivery address", locale)}</dt><dd>{address}</dd></>}
        <dt>{translate("Subtotal", locale)}</dt><dd>{money(order?.subtotalMinor)}</dd>
        {(order?.discountMinor ?? 0) > 0 && <><dt>{translate("Discount", locale)}</dt><dd>-{money(order?.discountMinor)}</dd></>}
        <dt>{translate("Delivery", locale)}</dt><dd>{money(order?.deliveryFeeMinor)}</dd>
        <dt className="ckx-total">{translate("Total", locale)}</dt><dd className="ckx-total">{money(order?.totalMinor)}</dd>
      </dl>
      <Link className="Ika-checkout-submit" href={hasAccount ? "/orders" : "/track-order"}>
        {translate(hasAccount ? "View my orders" : "Track this order", locale)} <i className="fas fa-arrow-right" aria-hidden="true" />
      </Link>
      <Link className="ckx-secondary" href="/">{translate("Continue shopping", locale)}</Link>
    </dialog>
  );
}