"use client";

import type { MouseEvent } from "react";
import "./scroll-indicator.css";

const TARGET_ID = "Ika-full-menu";

export default function ScrollIndicator() {
  const scrollToMenu = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey) return;

    const target = document.getElementById(TARGET_ID);
    if (!target) return; // the native anchor behaviour stays as fallback

    event.preventDefault();
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    target.scrollIntoView({ behavior: reduced ? "instant" : "smooth", block: "start" });
    window.history.pushState(null, "", `#${TARGET_ID}`);
  };

  return (
    <a className="ikh-scroll" href={`#${TARGET_ID}`} onClick={scrollToMenu} aria-label="Voir la carte">
      <svg className="ikh-scroll-arrow" viewBox="0 0 32 96" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {/* diamond head of the stem */}
        <path d="m16 2 4 6-4 6-4-6z" fill="currentColor" stroke="none" />
        <circle cx="16" cy="21" r="1.75" fill="currentColor" stroke="none" />
        {/* tall line */}
        <path d="M16 28v60" strokeWidth="2" />
        {/* decorative leaves along the stem */}
      
        {/* arrow head */}
        <path d="M3 74q10 5 13 18 3-13 13-18" strokeWidth="2.5" />
      </svg>
    </a>
  );
}