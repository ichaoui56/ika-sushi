import "./orders.css";

export default function Loading() {
  return (
    <main className="ikao" aria-busy="true" aria-label="Chargement">
      <div className="ikao-wrap">
        {[1, 2, 3, 4].map((key) => <div className="ikao-card ikao-skeleton" key={key} />)}
      </div>
    </main>
  );
}