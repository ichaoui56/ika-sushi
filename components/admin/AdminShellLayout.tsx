"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { logoutAction } from "../../features/auth/actions";
import type { UserRole } from "@prisma/client";
import { AdminBreadcrumb } from "./AdminBreadcrumb";
import { AdminNavigation } from "./AdminNavigation";
import { AdminNotificationBell } from "./AdminNotifications";

type NavigationItem = {
  label: string;
  href: string;
  icon: string;
  section: string;
};

const SIDEBAR_STORAGE_KEY = "Ika-admin-sidebar";

export function AdminShellLayout({
  children,
  name,
  role,
  items,
}: {
  children: ReactNode;
  name: string;
  role: UserRole;
  items: NavigationItem[];
}) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  useEffect(() => {
    setIsCollapsed(window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === "collapsed");
  }, []);

  useEffect(() => {
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setIsMobileSidebarOpen(false);
    }

    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, []);

  function toggleSidebar() {
    setIsCollapsed((collapsed) => {
      const nextCollapsed = !collapsed;
      window.localStorage.setItem(SIDEBAR_STORAGE_KEY, nextCollapsed ? "collapsed" : "expanded");
      return nextCollapsed;
    });
  }

  const initials = name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();

  return (
    <div className={`Ika-admin-shell${isCollapsed ? " is-sidebar-collapsed" : ""}${isMobileSidebarOpen ? " is-mobile-menu-open" : ""}`}>
      <aside className="Ika-admin-sidebar">
        <div className={`Ika-admin-brand-row${role === "ADMIN" ? " has-notifications" : ""}`}>
          <Link className="Ika-admin-brand" href="/" aria-label="IKA Sushi, boutique">
            <img className="is-full-logo" src="/white-logo.png" alt="IKA Sushi" />
            <img className="is-compact-logo" src="/adventure-bay.webp" alt="IKA Sushi" />
          </Link>
          {role === "ADMIN" && <AdminNotificationBell />}
          <button
            className="Ika-admin-sidebar-toggle"
            type="button"
            onClick={toggleSidebar}
            aria-label={isCollapsed ? "Ouvrir le menu" : "Réduire le menu"}
            aria-expanded={!isCollapsed}
            aria-controls="Ika-admin-navigation"
            title={isCollapsed ? "Ouvrir le menu" : "Réduire le menu"}
          >
            <i className="fas fa-angle-left" aria-hidden="true" />
          </button>
        </div>
        <AdminNavigation items={items} id="Ika-admin-navigation" onNavigate={() => setIsMobileSidebarOpen(false)} />
        <div className="Ika-admin-account">
          <span className="Ika-admin-avatar">{initials}</span>
          <span className="Ika-admin-account-copy"><strong>{name}</strong><small>{role === "ADMIN" ? "Administrateur" : "Équipe"}</small></span>
          <form action={logoutAction}>
            <button type="submit" aria-label="Se déconnecter" title="Se déconnecter"><i className="fas fa-sign-out-alt" aria-hidden="true" /></button>
          </form>
        </div>
      </aside>
      {isMobileSidebarOpen && (
        <button
          className="Ika-admin-mobile-backdrop"
          type="button"
          aria-label="Fermer le menu"
          onClick={() => setIsMobileSidebarOpen(false)}
        />
      )}
      <div className="Ika-admin-workspace">
        <header className="Ika-admin-topbar">
          <button
            className="Ika-admin-mobile-menu-toggle"
            type="button"
            onClick={() => setIsMobileSidebarOpen((open) => !open)}
            aria-label={isMobileSidebarOpen ? "Fermer le menu" : "Ouvrir le menu"}
            aria-expanded={isMobileSidebarOpen}
            aria-controls="Ika-admin-navigation"
          >
            <i className={`fas ${isMobileSidebarOpen ? "fa-times" : "fa-bars"}`} aria-hidden="true" />
          </button>
          <AdminBreadcrumb />
          <div className="Ika-admin-top-actions">
            <Link href="/" target="_blank" className="Ika-admin-top-button"><span>Voir la boutique</span><i className="fas fa-external-link-alt" aria-hidden="true" /></Link>
            <span className="Ika-admin-avatar is-top" aria-label={name}>{initials}</span>
          </div>
        </header>
        <main className="Ika-admin-main">{children}</main>
      </div>
    </div>
  );
}