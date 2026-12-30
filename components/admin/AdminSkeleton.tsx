import "./AdminSkeleton.css";

export type AdminSkeletonVariant =
  | "dashboard"
  | "reports"
  | "orders"
  | "products"
  | "categories"
  | "locations"
  | "employees"
  | "delivery"
  | "hero"
  | "settings"
  | "product-form"
  | "category-form"
  | "location-form"
  | "employee-form"
  | "hero-form";

function Block({ className = "" }: { className?: string }) {
  return <span className={`Ika-admin-skeleton-block ${className}`.trim()} aria-hidden="true" />;
}

function PageTitle({ compact = false }: { compact?: boolean }) {
  return (
    <header className={`Ika-admin-skeleton-title${compact ? " is-compact" : ""}`}>
      <Block className="is-eyebrow" />
      <Block className="is-heading" />
      <Block className="is-description" />
    </header>
  );
}

function Toolbar() {
  return <div className="Ika-admin-skeleton-toolbar"><Block className="is-search" /><Block className="is-filter" /><Block className="is-action" /></div>;
}

function Table({ rows = 5, columns = 5 }: { rows?: number; columns?: number }) {
  return (
    <div className="Ika-admin-skeleton-table">
      <div className="is-table-head">{Array.from({ length: columns }, (_, index) => <Block key={index} />)}</div>
      {Array.from({ length: rows }, (_, row) => (
        <div className="is-table-row" key={row}>
          {Array.from({ length: columns }, (_, column) => <Block key={column} className={column === 0 ? "is-cell-primary" : ""} />)}
        </div>
      ))}
      <div className="is-pagination"><Block /><Block /><Block /></div>
    </div>
  );
}

function StatCards({ count = 4 }: { count?: number }) {
  return <div className="Ika-admin-skeleton-stats">{Array.from({ length: count }, (_, index) => <div className="is-stat" key={index}><Block className="is-short" /><Block className="is-value" /><Block className="is-short" /></div>)}</div>;
}

function FormFields({ count = 5 }: { count?: number }) {
  return <div className="Ika-admin-skeleton-fields">{Array.from({ length: count }, (_, index) => <div className="is-field" key={index}><Block className="is-label" /><Block className="is-input" /></div>)}</div>;
}

function Cards({ variant, count = 6 }: { variant: "product" | "category" | "location" | "employee" | "hero"; count?: number }) {
  return <div className={`Ika-admin-skeleton-cards is-${variant}`}>{Array.from({ length: count }, (_, index) => (
    <article className="is-card" key={index}>
      {variant === "product" || variant === "hero" ? <Block className="is-image" /> : null}
      {variant === "employee" ? <Block className="is-avatar" /> : null}
      <div className="is-card-copy"><Block className="is-title" /><Block className="is-copy" /><Block className="is-copy is-short" /></div>
      <div className="is-card-foot"><Block className="is-chip" /><Block className="is-actions" /></div>
    </article>
  ))}</div>;
}

function Editor({ variant }: { variant: Extract<AdminSkeletonVariant, `${string}-form`> }) {
  const fieldCount = variant === "product-form" ? 8 : variant === "hero-form" ? 6 : variant === "employee-form" ? 6 : 5;
  return (
    <>
      <PageTitle compact />
      <div className={`Ika-admin-skeleton-editor is-${variant}`}>
        {variant === "product-form" || variant === "hero-form" ? <Block className="is-upload" /> : null}
        <FormFields count={fieldCount} />
        {variant === "product-form" || variant === "hero-form" ? <FormFields count={3} /> : null}
        <div className="is-form-actions"><Block className="is-cancel" /><Block className="is-submit" /></div>
      </div>
    </>
  );
}

function DashboardOverview() {
  return <>
    <div className="Ika-admin-skeleton-welcome"><Block className="is-date" /><Block className="is-welcome" /><Block className="is-description" /><Block className="is-action" /></div>
    <StatCards count={10} />
    <div className="Ika-admin-skeleton-split"><section className="is-panel is-chart"><Block className="is-panel-title" /><Block className="is-panel-copy" /><Block className="is-chart-area" /></section><section className="is-panel is-activity"><Block className="is-panel-title" />{Array.from({ length: 5 }, (_, index) => <div className="is-activity-row" key={index}><Block className="is-avatar" /><Block className="is-activity-copy" /></div>)}</section></div>
    <section className="is-panel"><Block className="is-panel-title" /><Table rows={3} columns={4} /></section>
  </>;
}

function Reports() {
  return <><PageTitle /><Block className="Ika-admin-skeleton-date" /><StatCards count={5} /><section className="Ika-admin-skeleton-panel"><Block className="is-panel-title" /><Block className="is-chart-area" /><Table rows={7} columns={6} /></section><div className="Ika-admin-skeleton-split"><section className="is-panel"><Block className="is-panel-title" />{Array.from({ length: 6 }, (_, index) => <div className="is-summary-row" key={index}><Block /><Block /></div>)}</section><section className="is-panel"><Block className="is-panel-title" />{Array.from({ length: 4 }, (_, index) => <div className="is-summary-row" key={index}><Block /><Block /></div>)}</section></div></>;
}

export function AdminSkeleton({ variant }: { variant: AdminSkeletonVariant }) {
  let content;
  switch (variant) {
    case "dashboard": content = <DashboardOverview />; break;
    case "reports": content = <Reports />; break;
    case "orders": content = <><PageTitle /><Toolbar /><div className="Ika-admin-skeleton-order-summary"><StatCards count={3} /></div><Table rows={7} columns={6} /></>; break;
    case "products": content = <><PageTitle /><Toolbar /><Cards variant="product" /></>; break;
    case "categories": content = <><PageTitle /><Toolbar /><Cards variant="category" /></>; break;
    case "locations": content = <><PageTitle /><Toolbar /><Cards variant="location" /></>; break;
    case "employees": content = <><PageTitle /><Toolbar /><Cards variant="employee" /></>; break;
    case "delivery": content = <><PageTitle /><div className="Ika-admin-skeleton-split"><section className="is-panel"><Block className="is-panel-title" /><Cards variant="employee" count={3} /></section><section className="is-panel"><Block className="is-panel-title" /><Table rows={5} columns={4} /></section></div></>; break;
    case "hero": content = <><PageTitle /><Cards variant="hero" count={3} /></>; break;
    case "settings": content = <><PageTitle /><div className="Ika-admin-skeleton-settings"><section className="is-panel"><Block className="is-panel-title" /><FormFields count={6} /></section><section className="is-panel"><Block className="is-panel-title" /><FormFields count={4} /></section></div></>; break;
    default: content = <Editor variant={variant} />;
  }

  return <div className="Ika-admin-skeleton" aria-busy="true" aria-label="Loading page content">{content}</div>;
}