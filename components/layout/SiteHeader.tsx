"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useStore } from "../store/StoreProvider";
import { LanguageSwitcher } from "../i18n/LocaleProvider";

const links = [
  { label: "Home", href: "/" },
  { label: "Menu", href: "#Ika-full-menu-title" },
  { label: "Promotions", href: "/promotions" },
  { label: "About us", href: "/about-us" },
];

function CountBadge({
  count,
  ready = true,
  animateOnIncrease = false,
}: {
  count: number;
  ready?: boolean;
  animateOnIncrease?: boolean;
}) {
  const [isPopping, setIsPopping] = useState(false);
  const previousCountRef = useRef(count);
  const hasLoadedRef = useRef(false);

  useEffect(() => {
    if (!ready) {
      previousCountRef.current = count;
      return;
    }
    let timer: number | null = null;
    if (animateOnIncrease && hasLoadedRef.current && count > previousCountRef.current) {
      setIsPopping(true);
      timer = window.setTimeout(() => setIsPopping(false), 620);
    } else if (count <= previousCountRef.current) {
      setIsPopping(false);
    }
    previousCountRef.current = count;
    hasLoadedRef.current = true;
    return () => {
      if (timer !== null) window.clearTimeout(timer);
    };
  }, [animateOnIncrease, count, ready]);

  if (count === 0) return null;
  return (
    <span className={`Ika-count-badge${isPopping ? " is-popping" : ""}`}>
      {count > 99 ? "99+" : count}
    </span>
  );
}

function ThemeModeToggle() {
  const [darkMode, setDarkMode] = useState(false);

  useEffect(() => {
    try {
      const savedMode = window.localStorage.getItem("Ika-color-mode");
      const isDark = savedMode
        ? savedMode === "dark"
        : document.body.classList.contains("bg-dark-secondary");
      document.body.classList.toggle("bg-dark-secondary", isDark);
      setDarkMode(isDark);
    } catch (error) {
      console.error("Could not read the saved color mode.", error);
      setDarkMode(document.body.classList.contains("bg-dark-secondary"));
    }
  }, []);

  const toggleTheme = () => {
    const nextDarkMode = !darkMode;
    document.body.classList.toggle("bg-dark-secondary", nextDarkMode);
    setDarkMode(nextDarkMode);
    try {
      window.localStorage.setItem("Ika-color-mode", nextDarkMode ? "dark" : "light");
    } catch (error) {
      console.error("Could not save the selected color mode.", error);
    }
  };

  return (
    <button
      className="Ika-theme-toggle"
      type="button"
      aria-label={darkMode ? "Switch to light mode" : "Switch to dark mode"}
      aria-pressed={darkMode}
      onClick={toggleTheme}
    >
      <i className={`fas ${darkMode ? "fa-sun" : "fa-moon"}`} aria-hidden="true" />
    </button>
  );
}

export function SiteHeader() {
  const { cartCount, wishlistCount, error, ready } = useStore();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    let scrollIdleTimer: number | null = null;
    const updateScrolled = () => {
      setScrolled(window.scrollY > 24);
      document.body.classList.add("Ika-is-scrolling");
      if (scrollIdleTimer !== null) window.clearTimeout(scrollIdleTimer);
      scrollIdleTimer = window.setTimeout(() => {
        document.body.classList.remove("Ika-is-scrolling");
      }, 160);
    };
    updateScrolled();
    window.addEventListener("scroll", updateScrolled, { passive: true });
    return () => {
      window.removeEventListener("scroll", updateScrolled);
      if (scrollIdleTimer !== null) window.clearTimeout(scrollIdleTimer);
      document.body.classList.remove("Ika-is-scrolling");
    };
  }, []);

  useEffect(() => {
    document.body.classList.toggle("Ika-menu-open", menuOpen);
    return () => document.body.classList.remove("Ika-menu-open");
  }, [menuOpen]);

  useEffect(() => {
    const openNavigationPanel = () => setMenuOpen(true);
    window.addEventListener("Ika:open-navigation-panel", openNavigationPanel);
    return () => window.removeEventListener("Ika:open-navigation-panel", openNavigationPanel);
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [menuOpen]);

  const closeMenu = () => setMenuOpen(false);

  const isPrimaryLinkActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <>
      <header
        className={`Ika-header${scrolled ? " is-scrolled" : ""}${menuOpen ? " is-menu-open" : ""}`}
      >
        <div className="Ika-header-inner">
          <div className="Ika-header-primary">
            <Link className="Ika-brand" href="/" aria-label="IKA SUSHI home">
              <img src="/logo.png" alt="IKA Sushi" width="120" height="120" />
              <span aria-hidden="true">IKA <b>SUSHI</b></span>
            </Link>
            <nav className="Ika-desktop-nav" aria-label="Main navigation">
              {links.map((link) => {
                const active = isPrimaryLinkActive(link.href);
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={active ? "is-active" : link.href === "/track-order" ? "Ika-nav-track-link" : undefined}
                    aria-current={active ? "page" : undefined}
                  >
                    {link.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="Ika-header-controls">
            <div className="Ika-header-actions">
              {/* <LanguageSwitcher /> */}

              <Link
                className="Ika-icon-link"
                href="/account"
                aria-label="Account"
                title="Account"
              >
                <i className="far fa-user" aria-hidden="true" />
              </Link>
              <Link
                className="Ika-icon-link Ika-desktop-cart"
                href="/cart"
                aria-label={`Cart, ${cartCount} items`}
                title="Cart"
                onClick={(event) => {
                  event.preventDefault();
                  window.dispatchEvent(new Event("Ika:open-cart-drawer"));
                }}
              >
                <i className="far fa-shopping-bag" aria-hidden="true" />
                <CountBadge count={cartCount} animateOnIncrease />
              </Link>
              <Link
                className="Ika-icon-link Ika-header-wishlist"
                href="/wishlist"
                aria-label={`Wishlist, ${wishlistCount} items`}
                title="Wishlist"
              >
                <i className="far fa-heart" aria-hidden="true" />
                <CountBadge count={wishlistCount} />
              </Link>
            </div>
            <Link
              className="Ika-icon-link Ika-mobile-account"
              href="/account"
              aria-label="My account"
              title="My account"
            >
              <i className="far fa-user" aria-hidden="true" />
            </Link>
            <button
              className={`Ika-menu-toggle${menuOpen ? " is-open" : ""}`}
              type="button"
              aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={menuOpen}
              aria-controls="Ika-mobile-menu"
              onClick={() => setMenuOpen((open) => !open)}
            >
              <span aria-hidden="true" />
              <span aria-hidden="true" />
              <span aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      <div className={`Ika-mobile-menu${menuOpen ? " is-open" : ""}`} id="Ika-mobile-menu" aria-hidden={!menuOpen}>
        <div className="Ika-mobile-menu-top">
          <span className="Ika-mobile-eyebrow">Good food, good mood</span>
          <img className="Ika-mobile-mark" src="/logo.png" alt="IKA Sushi" width="120" height="120" />
          <button type="button" className="Ika-mobile-menu-close" aria-label="Close navigation menu" onClick={closeMenu}>
            <i className="fas fa-times" aria-hidden="true" />
          </button>
        </div>
        <nav aria-label="Mobile navigation">
          {links.map((link, index) => {
            const active = isPrimaryLinkActive(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={active ? "is-active" : undefined}
                aria-current={active ? "page" : undefined}
                onClick={closeMenu}
                tabIndex={menuOpen ? 0 : -1}
                style={{ "--menu-index": index } as CSSProperties}
              >
                <span className="Ika-mobile-link-number">{String(index + 1).padStart(2, "0")}</span>
                <span>{link.label}</span>
                <i className="fas fa-arrow-right" aria-hidden="true" />
              </Link>
            );
          })}
        </nav>
        <div className="Ika-mobile-shortcuts">
          <Link href="/wishlist" onClick={closeMenu} tabIndex={menuOpen ? 0 : -1}>
            <i className="far fa-heart" aria-hidden="true" />
            Wishlist <CountBadge count={wishlistCount} />
          </Link>
          <Link href="/account" onClick={closeMenu} tabIndex={menuOpen ? 0 : -1}>
            <i className="far fa-user" aria-hidden="true" />
            My account
          </Link>
          <Link href="/cart" onClick={closeMenu} tabIndex={menuOpen ? 0 : -1}>
            <i className="far fa-shopping-bag" aria-hidden="true" />
            Cart <CountBadge count={cartCount} animateOnIncrease />
          </Link>
        </div>
        <div className="Ika-mobile-language"><LanguageSwitcher /></div>
        <p className="Ika-mobile-tagline">Made fresh. Shared with love.</p>
      </div>
      {menuOpen && <button type="button" className="Ika-menu-scrim" aria-label="Close navigation menu" onClick={closeMenu} />}

      {!menuOpen && <a
        className="Ika-floating-whatsapp"
        href="https://wa.me/212632933941"
        aria-label="Message us on WhatsApp"
        title="Message us on WhatsApp"
        target="_blank"
        rel="noreferrer"
      >
        <i className="fab fa-whatsapp" aria-hidden="true" />
      </a>}

      {!menuOpen && (
        <button
          className="Ika-floating-panel"
          type="button"
          aria-label={`Open cart, ${cartCount} items`}
          aria-haspopup="dialog"
          onClick={() => window.dispatchEvent(new Event("Ika:open-cart-drawer"))}
        >
          <i className="fas fa-shopping-bag" aria-hidden="true" />
          <span className="Ika-floating-cart-count" aria-hidden="true">
            {cartCount > 99 ? "99+" : cartCount}
          </span>
        </button>
      )}

      {scrolled && !menuOpen && (
        <button
          className="Ika-back-to-top"
          type="button"
          aria-label="Back to top"
          title="Back to top"
          onClick={() =>
            document.documentElement.scrollIntoView({
              block: "start",
              behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
            })
          }
        >
          <i className="fas fa-arrow-up" aria-hidden="true" />
        </button>
      )}

      {error && (
        <div className="Ika-store-error" role="alert">
          Saved cart unavailable: {error}
        </div>
      )}
      {!ready && (
        <span className="Ika-store-loading" aria-live="polite">
          Loading saved items…
        </span>
      )}
    </>
  );
}
