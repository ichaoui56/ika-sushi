"use client";

import "./orders.css";

export default function ErrorState({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="ikao">
      <div className="ikao-wrap">
        <div className="ikao-panel ikao-empty" role="alert">
          <h2>Impossible de charger vos commandes</h2>
          <button type="button" className="ikao-cta" onClick={reset}>Réessayer</button>
        </div>
      </div>
    </main>
  );
}