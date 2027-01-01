"use client";

import { useEffect, useState, type MouseEvent, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Caveat, Noto_Serif } from "next/font/google";
import "./IkaSidebar.css";

const serif = Noto_Serif({ subsets: ["latin"], weight: ["400", "600", "700"] });
const script = Caveat({ subsets: ["latin"], weight: "500" });

const HOURS = "10:00 – 00:00";
const DAYS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const TRACK_HREF = "/track-order";

// Paste the real profile URLs here. An empty entry shows the icon without a link.
const SOCIALS = [
  { name: "Facebook", icon: "fa-facebook-f", url: "" },
  { name: "Instagram", icon: "fa-instagram", url: "" },
  { name: "TikTok", icon: "fa-tiktok", url: "" },
  { name: "YouTube", icon: "fa-youtube", url: "" },
];

type Props = { open: boolean; onClose: () => void; children?: ReactNode };

export function IkaSidebar({ open, onClose, children }: Props) {
  const pathname = usePathname();
  const [today, setToday] = useState(-1);
  const tab = open ? 0 : -1;

  useEffect(() => {
    if (!open) return;
    const day = new Intl.DateTimeFormat("en-US", {
      weekday: "short",
      timeZone: "Africa/Casablanca",
    }).format(new Date());
    setToday(WEEKDAYS.indexOf(day));
  }, [open]);

  const goToMenu = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey) return;
    onClose();
    const target = pathname === "/" ? document.getElementById("EK") : null;
    if (!target) return; // another page: Next handles /#EK
    event.preventDefault();
    window.history.pushState(null, "", "/#EK");
    // wait for the body scroll lock to be released
    window.setTimeout(() => target.scrollIntoView({ behavior: "smooth" }), 60);
  };

  const openCart = () => {
    onClose();
    window.dispatchEvent(new Event("Ika:open-cart-drawer"));
  };

  const arrow = <i className="fas fa-chevron-right ika-sb-arrow" aria-hidden="true" />;

  return (
    <div
      id="Ika-mobile-menu"
      className={`Ika-mobile-menu ika-sb ${serif.className}${open ? " is-open" : ""}`}
      aria-hidden={!open}
    >
      <button type="button" className="ika-sb-close Ika-icon-outline" aria-label="Fermer le menu" onClick={onClose} tabIndex={tab}>
        <i className="fas fa-times" aria-hidden="true" />
      </button>
      <div className="ika-sb-scroll">

        <img className="ika-sb-logo" src="/logo.png" alt="IKA Sushi" />
        <p className="ika-sb-pill"><span />Ouvert aujourd’hui</p>
        <p className="ika-sb-now"><i className="far fa-clock" aria-hidden="true" />{HOURS}</p>

        <h2 className="ika-sb-title">
          <i className="far fa-calendar-alt" aria-hidden="true" />Nos horaires
        </h2>
        <ul className="ika-sb-week">
          {DAYS.map((day, index) => (
            <li key={day} className={index === today ? "is-today" : undefined} aria-current={index === today ? "date" : undefined}>
              <span>{day}</span>
              <span><i className="far fa-clock" aria-hidden="true" />{HOURS}</span>
            </li>
          ))}
        </ul>

        <div className="ika-sb-actions" role="navigation" aria-label="Navigation principale">
          <Link href="/#EK" className="ika-sb-btn is-primary" onClick={goToMenu} tabIndex={tab}>
            <i className="fas fa-utensils" aria-hidden="true" />Menu{arrow}
          </Link>
          <Link href={TRACK_HREF} className="ika-sb-btn" onClick={onClose} tabIndex={tab}>
            <i className="fas fa-map-marker-alt" aria-hidden="true" />Track Your Order{arrow}
          </Link>
          <button type="button" className="ika-sb-btn" onClick={openCart} tabIndex={tab} aria-haspopup="dialog">
            <i className="far fa-heart" aria-hidden="true" />Ma commande{arrow}
          </button>
        </div>

        <footer className="ika-sb-footer">
          <div className="ika-sb-divider" aria-hidden="true">
            <svg viewBox="0 0 32 24" width="30" height="22" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round">
              <path d="M16 3c5 5 5 11 0 17-5-6-5-12 0-17Z" />
              <path d="M16 20C9 20 5 15 5 8c6 1 10 5 11 12Zm0 0c7 0 11-5 11-12-6 1-10 5-11 12Z" />
              <path d="M16 21c-5 2-11 0-14-5 4-1 8 0 10 2m4 3c5 2 11 0 14-5-4-1-8 0-10 2" />
            </svg>
          </div>
          <p className={`ika-sb-bon ${script.className}`}>Bon appétit !</p>
          <div className="ika-sb-socials">
            {SOCIALS.map(({ name, icon, url }) => {
              const glyph = <i className={`fab ${icon}`} aria-hidden="true" />;
              return url ? (
                <a key={name} href={url} target="_blank" rel="noreferrer" aria-label={name} tabIndex={tab}>{glyph}</a>
              ) : (
                <span key={name} role="img" aria-label={name}>{glyph}</span>
              );
            })}
          </div>
          {children}
        </footer>
      </div>
    </div>
  );
}