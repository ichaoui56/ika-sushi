import LegacyPage from "../../legacy-page";
import { Preloader } from "../../layout/Preloader";
import { SiteHeader } from "../../layout/SiteHeader";
import { Footer } from "../../layout/Footer";
import HeroSection from "./sections/HeroSection";
import ValidthemeShopAreaSection from "./sections/ValidthemeShopAreaSection";
import { getHomeStorefrontData } from "../../store/storefront-data";
import { getCurrentUser } from "../../../lib/auth/session";
import { getPublicOpeningHours } from "../../../lib/store-hours";

export default async function Page() {
  let storefront;
  try {
    storefront = await getHomeStorefrontData();
  } catch (error) {
    console.error("Unable to load homepage storefront data.", error);
    storefront = { categories: [], products: [], heroSlides: [], bestSellers: [], promotions: [] };
  }
  const currentUser = await getCurrentUser();
  const openingHours = await getPublicOpeningHours();
  const now = new Date();
  const dateLabel = new Intl.DateTimeFormat("fr-MA", {
    timeZone: "Africa/Casablanca",
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(now);
  const weekday = new Intl.DateTimeFormat("en-US", {
    timeZone: "Africa/Casablanca",
    weekday: "long",
  }).format(now).toLowerCase() as keyof typeof openingHours.days;
  const today = openingHours.days[weekday];
  const todayHours = today.open
    ? `${dateLabel} · Ouvert · ${today.start}–${today.end}`
    : `${dateLabel} · Fermé aujourd'hui`;

  return (
    <LegacyPage dark>
      <Preloader />
      <SiteHeader />
      <main>
        <HeroSection slides={storefront.heroSlides} isAuthenticated={Boolean(currentUser)} todayHours={todayHours} />
        <ValidthemeShopAreaSection products={storefront.products} categories={storefront.categories} />

        <section className="Ika-promo-banner" aria-labelledby="Ika-promo-title">
          <div className="Ika-promo-inner">
            <div className="Ika-promo-copy">
              <span>SPECIAL OFFER</span>
              <h2 id="Ika-promo-title">FESTIN DE SUSHI<br />ET FRUITS DE MER</h2>
              <p>Une experience gourmande inoubliable.</p>
              <a href="#Ika-full-menu-title">COMMANDER MAINTENANT <i className="fas fa-arrow-right" aria-hidden="true" /></a>
            </div>
            <div className="Ika-promo-image" aria-hidden="true" />
          </div>
        </section>

        <section className="Ika-service-benefits" aria-label="Services IKA Sushi">
          <div className="Ika-service-benefits-inner">
            <article><i className="fas fa-leaf" aria-hidden="true" /><span>Produits Frais<br />et de Qualite</span></article>
            <article><i className="fas fa-truck" aria-hidden="true" /><span>Livraison Rapide<br />a Domicile</span></article>
            <article><i className="fas fa-shield-alt" aria-hidden="true" /><span>Paiement<br />Securise</span></article>
            <article><i className="fas fa-headset" aria-hidden="true" /><span>Service Client<br />Reactif</span></article>
          </div>
        </section>
      </main>
      <Footer />
    </LegacyPage>
  );
}
