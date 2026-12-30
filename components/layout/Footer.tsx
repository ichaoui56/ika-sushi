import Link from "next/link";

export function Footer() {
  return (
    <footer className="Ika-reference-footer">
      <div className="Ika-footer-inner">
        <div className="Ika-footer-brand">
          <Link className="Ika-footer-logo" href="/" aria-label="IKA SUSHI home">IKA <b>SUSHI</b></Link>
          <p>Le gout du Japon, a portee de main.</p>
          <div className="Ika-footer-social">
            <a href="#" aria-label="Instagram"><i className="fab fa-instagram" /></a>
            <a href="#" aria-label="Facebook"><i className="fab fa-facebook-f" /></a>
            <a href="#" aria-label="TikTok"><i className="fab fa-tiktok" /></a>
            <a href="#" aria-label="YouTube"><i className="fab fa-youtube" /></a>
          </div>
        </div>

        <nav className="Ika-footer-column" aria-label="Quick links">
          <h2>Liens Rapides</h2>
          <Link href="/">Accueil</Link>
          <Link href="#Ika-full-menu-title">Menu</Link>
          <Link href="#Ika-promo-title">Promotions</Link>
          <Link href="/about-us">A Propos</Link>
        </nav>

        <nav className="Ika-footer-column" aria-label="Information">
          <h2>Informations</h2>
          <Link href="/contact">Contact</Link>
          <Link href="/contact">Horaires</Link>
          <Link href="/delivery">Livraison</Link>
          <Link href="/contact">FAQs</Link>
        </nav>

        <div className="Ika-footer-newsletter">
          <h2>Restez informe</h2>
          <p>Recevez nos offres exclusives</p>
          <form>
            <label className="Ika-visually-hidden" htmlFor="Ika-newsletter-email">Votre email</label>
            <input id="Ika-newsletter-email" type="email" name="email" placeholder="Votre email" />
            <button type="submit" aria-label="S'inscrire"><i className="fas fa-chevron-right" /></button>
          </form>
        </div>
      </div>
      <div className="Ika-footer-bottom">
        <span>© 2026 IKA Sushi. Tous droits reserves.</span>
        <button type="button" aria-label="Language selector">EN <i className="fas fa-chevron-down" /></button>
      </div>
    </footer>
  );
}
