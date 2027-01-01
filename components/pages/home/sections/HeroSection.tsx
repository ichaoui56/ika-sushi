"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Bebas_Neue } from "next/font/google";
import type { HeroSlideTranslations } from "../../../../features/hero/translations";
import type { ProductTranslations } from "../../../../features/products/translations";
import { toLocalImageUrl } from "../../../../lib/image-url";
import { LanguageSwitcher } from "../../../i18n/LocaleProvider";
import { useStore } from "../../../store/StoreProvider";
import ScrollIndicator from "./ScrollIndicator";
import "./hero.css";

const display = Bebas_Neue({ weight: "400", subsets: ["latin"] });

export interface HeroSlideContent {
  id: string;
  translations?: HeroSlideTranslations;
  eyebrow: string;
  badgeLine: string;
  titleLineOne: string;
  titleLineTwo: string;
  description: string;
  image: string;
  imageAlt: string;
  imagePosition: string;
  ctaText: string;
  ctaDestination: string;
  associatedProduct?: {
    id: string;
    name: string;
    translations?: ProductTranslations;
    price: number;
    currency: string;
  };
}

export default function HeroSection({ slides = [], isAuthenticated = false, todayHours = "" }: { slides?: HeroSlideContent[]; isAuthenticated?: boolean; todayHours?: string }) {
  const [index, setIndex] = useState(0);
  const { cartCount } = useStore();
  const slide = slides[index] ?? slides[0];
  const image = toLocalImageUrl(slide?.image || "/assets/img/ika-sushi-hero.jpg");

  return (
    <>
      <div className="ikh-mobile-topbar">
        <button
          type="button"
          className="ikh-mobile-menu Ika-icon-outline"
          aria-label="Ouvrir le menu"
          onClick={() => window.dispatchEvent(new Event("Ika:open-navigation-panel"))}
        >
          <span aria-hidden="true" />
          <span aria-hidden="true" />
          <span aria-hidden="true" />
        </button>
        <Link className="ikh-mobile-brand" href="/" aria-label="IKA Sushi home">
          <Image src="/logo.png" alt="IKA Sushi" width="120" height="120" priority />
        </Link>
        <div className="ikh-mobile-top-actions">
          <Link className="ikh-mobile-account" href="/account" aria-label="Ouvrir mon compte">
            <i className="far fa-user" aria-hidden="true" />
          </Link>
          {/* <div className="ikh-mobile-location">
            <LanguageSwitcher />
          </div> */}
          <button
            type="button"
            className="ikh-mobile-cart"
            aria-label={`Ouvrir le panier, ${cartCount} ${cartCount === 1 ? "article" : "articles"}`}
            aria-haspopup="dialog"
            onClick={() => window.dispatchEvent(new Event("Ika:open-cart-drawer"))}
          >
            <i className="fas fa-shopping-bag" aria-hidden="true" />
            {cartCount > 0 && <span className="ikh-mobile-cart-count" key={cartCount} aria-hidden="true">{cartCount > 99 ? "99+" : cartCount}</span>}
          </button>
        </div>
      </div>

      <section className="ikh" aria-labelledby="ikh-title">
        <Image className="ikh-bg" src="/hero-bg.png" alt="" fill priority sizes="100vw" />
        <Image className="ikh-mobile-bg" src="/mobile-bg.png" alt="" fill priority sizes="100vw" />
        <Image className="ikh-brand-logo" src="/logo.png" alt="IKA Sushi" width="180" height="180" priority />
        <div className="ikh-layout">
          <div className="ikh-card">
            <div className="ikh-card-inner">
              <Image
                key={image}
                className="ikh-photo"
                src={image}
                alt={slide?.imageAlt || "Sushi IKA"}
                fill
                priority
                unoptimized={image.startsWith("/api/images/")}
                sizes="(max-width: 767px) 50vw, 450px"
                style={{ objectPosition: slide?.imagePosition || "center" }}
              />
              <Link className="ikh-btn ikh-menu" href="#ikh-next">Voir la carte</Link>
            </div>
          </div>

          <div className="ikh-title">
            <p className="ikh-eyebrow">IKA SUSHI</p>
            <h1 id="ikh-title" className={display.className}>IKA<br />SUSHI</h1>
            <p className="ikh-tagline">Une expérience culinaire unique.</p>
          </div>

          <div className="ikh-actions">
            <div className="ikh-action-row">
              <Link className="ikh-btn ikh-primary" href="/#ikh-next">Commander <span aria-hidden="true">→</span></Link>
              <Link className="ikh-btn" href="/orders"><span className="ikh-desktop-action">Suivre votre commande</span><span className="ikh-mobile-action">Réserver une table</span></Link>
              {!isAuthenticated && <Link className="ikh-btn ikh-login-link" href="/login">Se connecter</Link>}
            </div>
            {/* <div className="ikh-language"><LanguageSwitcher /></div> */}
          </div>
        </div>

        <div className="ikh-mobile-footer">
          <span>Livraison offerte</span>
          <strong>{todayHours || "Horaires du jour"}</strong>
        </div>

        {slides.length > 1 && (
          <div className="ikh-dots">
            {slides.map((item, i) => (
              <button key={item.id} type="button" aria-label={`Photo ${i + 1}`} aria-current={i === index} onClick={() => setIndex(i)} />
            ))}
          </div>
        )}

        <ScrollIndicator />
      </section>
      <a className="ikh-phone" href="tel:+212632933941" aria-label="Appeler IKA Sushi">
        <i className="fas fa-phone" aria-hidden="true" />
      </a>
      <div id="ikh-next" />
    </>
  );
}