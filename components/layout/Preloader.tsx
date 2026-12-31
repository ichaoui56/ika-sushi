"use client";

import { createContext, useContext, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { preload } from "react-dom";
import "./preloader.css";

const LOGO = "/ika-preloader/ika-logo.webp";
const RING = "/ika-preloader/ika-ring.webp";

// Slices of the "— SUSHI —" line in the original artwork: left %, right %, start offset, delay
const SUSHI = [
  [20.3, 32.7, "-5%", 0.2],
  [32.7, 40.4, "-4%", 0.1],
  [40.4, 44.3, "-2%", 0.05],
  [44.3, 48.1, "0%", 0],
  [48.1, 55.8, "2%", 0.05],
  [55.8, 68.3, "4%", 0.1],
  [68.3, 80.5, "5%", 0.2],
] as const;

// Resets on every page refresh; only prevents a replay during in-site navigation
let played = false;

const RootPreloaderContext = createContext(false);

export function PreloaderRoot({ children }: { children: ReactNode }) {
  return (
    <RootPreloaderContext.Provider value>
      <div id="ika-app-root" inert>{children}</div>
      <PreloaderOverlay />
    </RootPreloaderContext.Provider>
  );
}

export function Preloader() {
  const isHostedAtRoot = useContext(RootPreloaderContext);
  if (isHostedAtRoot) return null;

  return <PreloaderOverlay />;
}

function PreloaderOverlay() {
  const root = useRef<HTMLDivElement>(null);
  const [done, setDone] = useState(() => played);

  preload(LOGO, { as: "image", fetchPriority: "high" });
  preload(RING, { as: "image", fetchPriority: "high" });

  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    document.body.classList.add("Ika-preloader-active");
    const finish = () => {
      played = true;
      document.body.classList.remove("Ika-preloader-active");
      const appRoot = document.getElementById("ika-app-root");
      if (appRoot) appRoot.inert = false;
      setDone(true);
    };
    // Remove the loader only when its final (exit) animation has ended
    const onEnd = (e: AnimationEvent) => {
      if (e.target === el && e.animationName === "ika-out") finish();
    };
    el.addEventListener("animationend", onEnd);
    // Covers an exit that ended before React loaded
    const ended = el.getAnimations().some(
      (a) => (a as CSSAnimation).animationName === "ika-out" && a.playState === "finished",
    );
    if (ended) finish();
    // Safety net only, so a missing stylesheet can never block the site
    const safety = window.setTimeout(finish, 10000);
    return () => {
      document.body.classList.remove("Ika-preloader-active");
      el.removeEventListener("animationend", onEnd);
      window.clearTimeout(safety);
    };
  }, []);

  if (done) return null;

  return (
    <div ref={root} className="ika-pre" role="img" aria-label="IKA Sushi, livraison uniquement">
      <div className="ika-stage" aria-hidden="true">
        
        <div className="ika-spark" />
        <div className="ika-ring"><img src={RING} alt="" /></div>
        <div className="ika-comet" />
        <img className="ika-word" src={LOGO} alt="" />
        {SUSHI.map(([l, r, x, d]) => (
          <img key={l} className="ika-sushi" src={LOGO} alt=""
            style={{ "--l": `${l}%`, "--r": `${r}%`, "--x": x, "--d": `${d}s` } as CSSProperties} />
        ))}
        <img className="ika-tag" src={LOGO} alt="" />
      </div>
      <div className="ika-disc" aria-hidden="true" />
    </div>
  );
}
