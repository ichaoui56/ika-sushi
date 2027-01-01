"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

type NavigationItem = {
  label: string;
  href: string;
  icon: string;
  section: string;
};

export function AdminNavigation({ items, id, onNavigate }: { items: NavigationItem[]; id?: string; onNavigate?: () => void }) {
  const pathname = usePathname();
  const [pendingHref, setPendingHref] = useState<string | null>(null);
  const sections = [...new Set(items.map((item) => item.section))];

  useEffect(() => setPendingHref(null), [pathname]);

  return (
    <nav className="Ika-admin-nav" id={id} aria-label="Administration">
      {sections.map((section) => (
        <div className="Ika-admin-nav-group" key={section}>
          <span className="Ika-admin-nav-label">{section}</span>
          {items.filter((item) => item.section === section).map((item) => {
            const activePath = pendingHref ?? pathname;
            const isActive = activePath === item.href || (item.href !== "/admin/dashboard" && activePath.startsWith(`${item.href}/`));
            return (
              <Link key={item.href} href={item.href} onClick={(event) => {
                if (event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
                  setPendingHref(item.href);
                  onNavigate?.();
                }
              }} className={isActive ? "is-active" : undefined} aria-current={isActive ? "page" : undefined} title={item.label}>
                <i className={`fas ${item.icon}`} aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}