"use client";

import { useEffect, useId, useRef, useState, type PointerEvent } from "react";
import Link from "next/link";
import { Jost, Shippori_Mincho } from "next/font/google";
import { useStore, type StoreProduct } from "./StoreProvider";
import OptimizedImage from "../ui/OptimizedImage";
import type { CatalogProduct } from "./products";
import { useLocale } from "../i18n/LocaleProvider";
import { translate } from "../i18n/translations";
import { formatProductPrice, getProductDescription, getProductName } from "./product-locale";
import { localizeCategoryName } from "../../features/categories/translations";
import { catalogProducts } from "./products";
import "./product-dialog.css";

const serif = Shippori_Mincho({ subsets: ["latin"], weight: ["500"], variable: "--ika-serif" });
const sans = Jost({ subsets: ["latin"], variable: "--ika-sans" });

// Must match the closing transition in product-dialog.css
const SHEET_CLOSE_MS = 340;
// Drag distance (px) on the handle that closes the sheet
const SHEET_DRAG_CLOSE = 100;

interface ProductCardProps {
  product: StoreProduct | CatalogProduct;
  removable?: boolean;
  className?: string;
  cartLabel?: string;
  openDetailsOnCardClick?: boolean;
}

function notify(action: "cart" | "wishlist" | "error", message: string) {
  window.dispatchEvent(new CustomEvent("Ika:store-feedback", { detail: { action, message } }));
}

export function ProductCard({ product, removable = false, className = "", cartLabel = "Add to cart", openDetailsOnCardClick = false }: ProductCardProps) {
  const { locale } = useLocale();
  const { cart, ready, addToCart, removeFromWishlist } = useStore();
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [modalQuantity, setModalQuantity] = useState(1);
  const [modalAdded, setModalAdded] = useState(false);
  const [selectedImage, setSelectedImage] = useState(product.image);
  const [busy, setBusy] = useState<"cart" | "wishlist" | null>(null);
  const detailsRef = useRef<HTMLDialogElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLElement>(null);
  const relatedRef = useRef<HTMLDivElement>(null);
  const dragStart = useRef<number | null>(null);
  const titleId = useId();
  const descriptionId = useId();

  const quantity = cart.find((item) => item.id === product.id)?.quantity ?? 0;
  const description = "description" in product
    ? getProductDescription(product, locale)
    : translate("Freshly prepared with quality ingredients and served with care.", locale);
  const originalPrice = "originalPrice" in product ? product.originalPrice : undefined;
  const discountPercent = "discountPercent" in product ? product.discountPercent : undefined;
  const isOnPromotion = "isOnPromotion" in product && product.isOnPromotion === true;
  const isAvailable = !("isAvailable" in product) || product.isAvailable !== false;
  const currency = "currency" in product && product.currency ? product.currency : "MAD";
  const categoryNames = "categoryDetails" in product
    ? (product.categoryDetails ?? []).map((category) => localizeCategoryName(category, locale))
    : [];
  const discountLabel = originalPrice !== undefined && originalPrice > product.price
    ? `-${Math.round((1 - product.price / originalPrice) * 100)}%`
    : discountPercent && discountPercent > 0
      ? `-${Math.round(discountPercent)}%`
      : translate("Special offer", locale);
  const href = `/shop-single?product=${encodeURIComponent(product.id)}`;
  const name = getProductName(product, locale);
  const canAdd = ready && busy === null && isAvailable;
  const splitCurrency = currency === "MAD" && !String(locale).startsWith("ar");

  useEffect(() => {
    const dialog = detailsRef.current;
    if (!dialog) return;
    if (detailsOpen) {
      if (!dialog.open) {
        dialog.showModal();
        scrollRef.current?.scrollTo(0, 0);
        bodyRef.current?.scrollTo(0, 0);
      }
      void dialog.offsetHeight; // commit the off-screen position before sliding up
      dialog.classList.add("is-open");
      return;
    }
    if (!dialog.open) return;
    dialog.classList.remove("is-open");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = window.setTimeout(() => dialog.close(), reduced ? 0 : SHEET_CLOSE_MS);
    return () => window.clearTimeout(timer);
  }, [detailsOpen]);

  useEffect(() => {
    setModalQuantity(1);
    setSelectedImage(product.image);
    setModalAdded(false);
  }, [product.id, product.image]);

  useEffect(() => setModalAdded(false), [modalQuantity]);

  const openDetails = () => {
    setModalQuantity(1);
    setSelectedImage(product.image);
    setModalAdded(false);
    setDetailsOpen(true);
  };

  const closeDetails = () => setDetailsOpen(false);

  const handleDragStart = (event: PointerEvent<HTMLDivElement>) => {
    dragStart.current = event.clientY;
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handleDragMove = (event: PointerEvent<HTMLDivElement>) => {
    const dialog = detailsRef.current;
    if (dragStart.current === null || !dialog) return;
    dialog.style.transition = "none";
    dialog.style.transform = `translateY(${Math.max(0, event.clientY - dragStart.current)}px)`;
  };

  const handleDragEnd = (event: PointerEvent<HTMLDivElement>) => {
    const dialog = detailsRef.current;
    if (dragStart.current === null || !dialog) return;
    const distance = event.clientY - dragStart.current;
    dragStart.current = null;
    dialog.style.transition = "";
    dialog.style.transform = "";
    if (event.type === "pointerup" && distance > SHEET_DRAG_CLOSE) closeDetails();
  };

  const handleWishlist = async () => {
    if (!ready || busy) return;
    setBusy("wishlist");
    try {
      if (!removable) return;
      await removeFromWishlist(product.id);
      notify("wishlist", translate(`${name} removed from wishlist`, locale));
    } catch (error) {
      notify("error", error instanceof Error ? error.message : "Could not update your wishlist.");
    } finally {
      setBusy(null);
    }
  };

  // Adds any product and runs the fly-to-cart animation from the given element
  const addItem = async (item: StoreProduct | CatalogProduct, requestedQuantity: number, image?: HTMLElement, showModalSuccess = false) => {
    if (!ready || busy !== null) return;
    if (showModalSuccess) setModalAdded(false);
    const rect = image?.getBoundingClientRect();
    const sourceRect = rect && { left: rect.left, top: rect.top, width: rect.width, height: rect.height };

    setBusy("cart");
    try {
      await addToCart({ ...item, quantity: requestedQuantity });
      if (showModalSuccess) setModalAdded(true);
      window.dispatchEvent(new CustomEvent("Ika:store-feedback", {
        detail: {
          action: "cart",
          message: translate(`${getProductName(item, locale)} added to cart`, locale),
          sourceElement: image,
          sourceRect,
          productImage: item.image,
          suppressToast: true,
        },
      }));
    } catch (error) {
      notify("error", error instanceof Error ? error.message : "Could not add this item to your cart.");
    } finally {
      setBusy(null);
    }
  };

  const handleAddToCart = async (requestedQuantity = 1, showModalSuccess = false) => {
    if (!isAvailable) return;
    const card = cardRef.current;
    const image = card?.querySelector<HTMLImageElement>(".Ika-product-image img") ?? card ?? undefined;
    await addItem(product, requestedQuantity, image, showModalSuccess);
  };

  const amount = (value: number) => new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(value);
  const money = (value: number) => splitCurrency ? `${amount(value)} DH` : formatProductPrice(value, currency, locale);
  const price = (value: number) => splitCurrency
    ? <>{amount(value)}<sup>DH</sup></>
    : formatProductPrice(value, currency, locale);

  const images = "images" in product
    ? [product.image, ...(product.images ?? [])].filter((image, index, all) => Boolean(image) && all.indexOf(image) === index)
    : [product.image].filter(Boolean);

  const productCategories = "categories" in product ? product.categories ?? [] : [];
  const sameCategory = catalogProducts
    .filter((item) => item.id !== product.id)
    .filter((item) =>
      item.categoryDetails?.some((category) => productCategories.includes(category.id))
      || item.categories.some((category) => productCategories.includes(category)));
  const relatedProducts = (sameCategory.length > 0
    ? sameCategory
    : catalogProducts.filter((item) => item.id !== product.id)
  ).slice(0, 8);
  const categoryHref = productCategories[0]
    ? `/shop?category=${encodeURIComponent(productCategories[0])}`
    : "/shop";

  const scrollRelated = (direction: -1 | 1) => {
    const rtl = String(locale).startsWith("ar") ? -1 : 1;
    relatedRef.current?.scrollBy({ left: direction * rtl * 380, behavior: "smooth" });
  };

  const placeholder = (
    <span className="Ika-product-image-placeholder">
      <i className="fas fa-utensils" aria-hidden="true" />{translate("Image unavailable", locale)}
    </span>
  );

  return (
    <article
      ref={cardRef}
      className={`Ika-product-card${quantity > 0 ? " is-in-cart" : ""} ${openDetailsOnCardClick ? " is-dialog-card" : ""} ${serif.variable} ${sans.variable} ${className}`.trim()}
      onClick={(event) => {
        if (!openDetailsOnCardClick) return;
        const target = event.target as HTMLElement;
        if (target.closest("dialog, a, button")) return;
        openDetails();
      }}
    >
      {quantity > 0 && (
        <div className="Ika-product-selected-actions" aria-live="polite">
          <button type="button" className="Ika-product-selected-state" disabled>
            <i className="fas fa-check" aria-hidden="true" />
            {translate(`${quantity} in cart`, locale)}
          </button>
          <button type="button" className="Ika-product-add-one-more" disabled={!canAdd} onClick={() => void handleAddToCart()}>
            <i className="fas fa-plus" aria-hidden="true" />
            {translate("Add one more", locale)}
          </button>
        </div>
      )}
      <div className={`Ika-product-image${!isAvailable ? " is-unavailable" : ""}`}>
        <Link
          href={href}
          aria-label={`View ${name}`}
          onClick={openDetailsOnCardClick ? (event) => { event.preventDefault(); openDetails(); } : undefined}
        >
          {product.image
            ? <OptimizedImage src={product.image} alt={name} width={720} height={720} sizes="(max-width: 767px) 100vw, (max-width: 1199px) 50vw, 33vw" />
            : placeholder}
        </Link>
        {(originalPrice !== undefined || isOnPromotion) && <span className="Ika-product-promo-badge">{discountLabel}</span>}
        {!isAvailable && <span className="Ika-product-availability-badge">{translate("Unavailable", locale)}</span>}
        <div className="Ika-product-tools">
          <button type="button" className="Ika-product-tool" aria-label={`View details for ${name}`} onClick={openDetails}>
            <i className="far fa-eye" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="Ika-product-content">
        <h3>
          <Link
            href={href}
            onClick={openDetailsOnCardClick ? (event) => { event.preventDefault(); openDetails(); } : undefined}
          >
            {name}
          </Link>
        </h3>
        <p className="Ika-product-description">{description}</p>
        <div className="Ika-product-footer">
          <div className="Ika-product-price">
            <strong>{price(product.price)}</strong>
            {originalPrice !== undefined && <del className="Ika-product-old-price">{formatProductPrice(originalPrice, currency, locale)}</del>}
          </div>
          {removable && (
            <button type="button" className="Ika-product-remove" aria-label={`Remove ${name} from wishlist`} onClick={() => void handleWishlist()}>
              <i className="fas fa-trash-alt" aria-hidden="true" />
            </button>
          )}
          <button type="button" className={`Ika-card-add${busy === "cart" ? " is-busy" : ""}`} aria-label={`${translate(cartLabel, locale)}: ${name}`} disabled={!canAdd} onClick={() => void handleAddToCart()}>
            <span aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* "ika-pd-*" names are deliberately separate from the legacy .Ika-dialog-* rules */}
      <dialog
        ref={detailsRef}
        className="ika-pd"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        onCancel={(event) => { event.preventDefault(); closeDetails(); }}
        onClose={() => { detailsRef.current?.classList.remove("is-open"); closeDetails(); }}
        onClick={(event) => { if (event.target === detailsRef.current) closeDetails(); }}
      >
        <div
          className="ika-pd-handle"
          aria-hidden="true"
          onPointerDown={handleDragStart}
          onPointerMove={handleDragMove}
          onPointerUp={handleDragEnd}
          onPointerCancel={handleDragEnd}
        />
        <button type="button" className="ika-pd-close Ika-icon-outline" aria-label={translate("Close product details", locale)} onClick={closeDetails}>
          <i className="fas fa-times" aria-hidden="true" />
        </button>

        <div ref={scrollRef} className="ika-pd-scroll">
          <div className="ika-pd-media">
            {selectedImage
              ? <OptimizedImage src={selectedImage} alt={name} width={900} height={900} sizes="(max-width: 767px) 100vw, 480px" />
              : placeholder}
            {images.length > 1 && (
              <div className="ika-pd-gallery" role="group" aria-label={translate("Product images", locale)}>
                {images.map((image, index) => (
                  <button type="button" key={`${image}-${index}`} aria-label={`${translate("View image", locale)} ${index + 1}`} aria-pressed={selectedImage === image} onClick={() => setSelectedImage(image)}>
                    <OptimizedImage src={image} alt="" width={120} height={120} sizes="56px" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div ref={bodyRef} className="ika-pd-body">
            <div className="ika-pd-info">
              <span className="ika-pd-category" data-no-translate={categoryNames.length ? "true" : undefined}>{categoryNames[0] ?? translate("Fresh from our kitchen", locale)}</span>
              <h2 id={titleId}>{name}</h2>
              <div className="ika-pd-price">
                <strong>{money(product.price)}</strong>
                {originalPrice !== undefined && originalPrice > product.price && <del>{money(originalPrice)}</del>}
              </div>
              <p id={descriptionId} className="ika-pd-description">{description}</p>
              {!isAvailable && <p className="ika-pd-notice">{translate("Unavailable", locale)}</p>}

              <div className="ika-pd-quantity">
                <span>{translate("Quantity", locale)}</span>
                <div className="ika-pd-stepper" role="group" aria-label={translate("Quantity", locale)}>
                  <button type="button" aria-label={translate("Decrease quantity", locale)} disabled={modalQuantity <= 1} onClick={() => setModalQuantity((value) => Math.max(1, value - 1))}>
                    <i className="fas fa-minus" aria-hidden="true" />
                  </button>
                  <output aria-live="polite">{modalQuantity}</output>
                  <button type="button" aria-label={translate("Increase quantity", locale)} disabled={modalQuantity >= 99} onClick={() => setModalQuantity((value) => Math.min(99, value + 1))}>
                    <i className="fas fa-plus" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>

            {relatedProducts.length > 0 && (
              <section className="ika-pd-related">
                <div className="ika-pd-related-head">
                  <div>
                    <h3>{translate("Dans la même catégorie", locale)}</h3>
                    <Link href={categoryHref} onClick={closeDetails}>{translate("Voir toute la catégorie", locale)}</Link>
                  </div>
                  <div className="ika-pd-arrows">
                    <button type="button" aria-label={translate("Previous related products", locale)} onClick={() => scrollRelated(-1)}>
                      <i className="fas fa-chevron-left" aria-hidden="true" />
                    </button>
                    <button type="button" aria-label={translate("Next related products", locale)} onClick={() => scrollRelated(1)}>
                      <i className="fas fa-chevron-right" aria-hidden="true" />
                    </button>
                  </div>
                </div>
                <div className="ika-pd-track" ref={relatedRef}>
                  {relatedProducts.map((item) => {
                    const itemName = getProductName(item, locale);
                    const itemAvailable = !("isAvailable" in item) || item.isAvailable !== false;
                    return (
                      <div key={item.id} className="ika-pd-card">
                        <Link href={`/shop-single?product=${encodeURIComponent(item.id)}`} onClick={closeDetails}>
                          <span className="ika-pd-thumb">
                            {item.image
                              ? <OptimizedImage src={item.image} alt="" width={360} height={360} sizes="180px" />
                              : <i className="fas fa-utensils" aria-hidden="true" />}
                          </span>
                          <span className="ika-pd-card-name">{itemName}</span>
                          <span className="ika-pd-card-text">{getProductDescription(item, locale)}</span>
                        </Link>
                        <div className="ika-pd-card-foot">
                          <strong>{price(item.price)}</strong>
                          <button type="button" aria-label={`${translate("Add to cart", locale)}: ${itemName}`} disabled={!ready || busy !== null || !itemAvailable} onClick={(event) => void addItem(item, 1, event.currentTarget)}>
                            <i className="fas fa-plus" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}
          </div>
        </div>

        <div className="ika-pd-bar">
          <button type="button" className="ika-pd-buy" disabled={!canAdd} aria-busy={busy === "cart"} aria-live="polite" onClick={() => void handleAddToCart(modalQuantity, true)}>
            {busy === "cart"
              ? <><span><i className="fas fa-spinner fa-spin" aria-hidden="true" />{translate("Adding...", locale)}</span><span>{money(product.price * modalQuantity)}</span></>
              : modalAdded
                ? <><span><i className="fas fa-check" aria-hidden="true" />{translate("Added to Cart", locale)}</span><span>{money(product.price * modalQuantity)}</span></>
                : isAvailable
              ? <>
                  <span><i className="fas fa-shopping-bag" aria-hidden="true" />{translate("Ajouter au panier", locale)}</span>
                  <span>{money(product.price * modalQuantity)}</span>
                </>
                : translate("Unavailable", locale)}
          </button>
        </div>
      </dialog>
    </article>
  );
}