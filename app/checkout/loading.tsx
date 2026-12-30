import "../../components/pages/checkout/checkout.css";

export default function Loading() {
  return (
    <main className="ckx ckx-route-loading" aria-busy="true">
      <div className="ckx-route-loading-content" role="status" aria-live="polite">
        <div className="ckx-ring" aria-hidden="true">
          <div className="ckx-roll">
            <img src="/images/sushi-roll.webp" alt="" />
          </div>
        </div>
        <p>Préparation de votre commande…</p>
      </div>
    </main>
  );
}