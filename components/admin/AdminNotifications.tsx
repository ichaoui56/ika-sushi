"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

type AdminNotification = {
  id: string;
  title: string;
  body: string;
  url: string;
  readAt: string | null;
  createdAt: string;
};

type NotificationResponse = {
  notifications: AdminNotification[];
  unreadCount: number;
};

async function loadNotifications(limit?: number): Promise<NotificationResponse> {
  const query = limit ? `?limit=${limit}` : "";
  const response = await fetch(`/api/admin/notifications${query}`, { cache: "no-store" });
  if (!response.ok) throw new Error("Could not load notifications.");
  return response.json() as Promise<NotificationResponse>;
}

async function markNotificationRead(id?: string) {
  const response = await fetch("/api/admin/notifications", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(id ? { id } : { markAllRead: true }),
  });
  if (!response.ok) throw new Error("Could not update notifications.");
  return response.json() as Promise<{ unreadCount: number }>;
}

function notificationDate(value: string) {
  return new Date(value).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function AdminNotificationBell() {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState<AdminNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [error, setError] = useState("");

  const refresh = async () => {
    try {
      const data = await loadNotifications(5);
      setNotifications(data.notifications);
      setUnreadCount(data.unreadCount);
      setError("");
    } catch {
      setError("Notifications are unavailable right now.");
    }
  };

  useEffect(() => {
    void refresh();
    const interval = window.setInterval(() => void refresh(), 60_000);
    const refreshOnFocus = () => void refresh();
    window.addEventListener("focus", refreshOnFocus);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", refreshOnFocus);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [isOpen]);

  const openNotification = async (notification: AdminNotification) => {
    if (!notification.readAt) {
      try {
        const result = await markNotificationRead(notification.id);
        setUnreadCount(result.unreadCount);
        setNotifications((current) => current.map((item) => item.id === notification.id ? { ...item, readAt: new Date().toISOString() } : item));
      } catch {
        setError("Could not mark this notification as read.");
      }
    }
    setIsOpen(false);
    router.push(notification.url);
  };

  return (
    <div className="Ika-admin-notification-bell">
      <button
        className="Ika-admin-notification-trigger Ika-icon-outline"
        type="button"
        aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : "Notifications"}
        aria-expanded={isOpen}
        aria-controls="Ika-admin-notification-preview"
        title="Notifications"
        onClick={() => {
          setIsOpen((open) => !open);
          void refresh();
        }}
      >
        <i className="fas fa-bell" aria-hidden="true" />
        {unreadCount > 0 && <span className="Ika-admin-notification-count">{unreadCount > 99 ? "99+" : unreadCount}</span>}
      </button>
      {isOpen && (
        <section className="Ika-admin-notification-preview" id="Ika-admin-notification-preview" aria-label="Recent notifications">
          <header>
            <strong>Notifications</strong>
            {unreadCount > 0 && <span>{unreadCount} unread</span>}
          </header>
          {error ? <p className="Ika-admin-notification-empty">{error}</p> : notifications.length ? (
            <div className="Ika-admin-notification-items">
              {notifications.map((notification) => (
                <button
                  key={notification.id}
                  type="button"
                  className={`Ika-admin-notification-item${notification.readAt ? "" : " is-unread"}`}
                  onClick={() => void openNotification(notification)}
                >
                  <span className="Ika-admin-notification-item-icon"><i className="fas fa-box" aria-hidden="true" /></span>
                  <span className="Ika-admin-notification-copy">
                    <strong>{notification.title}</strong>
                    <span>{notification.body}</span>
                    <time dateTime={notification.createdAt}>{notificationDate(notification.createdAt)}</time>
                  </span>
                  {!notification.readAt && <span className="Ika-admin-notification-unread-dot" aria-label="Unread" />}
                </button>
              ))}
            </div>
          ) : <p className="Ika-admin-notification-empty">No notifications yet.</p>}
          <Link className="Ika-admin-notification-all" href="/admin/notifications" onClick={() => setIsOpen(false)}>
            See all notifications <i className="fas fa-arrow-right" aria-hidden="true" />
          </Link>
        </section>
      )}
    </div>
  );
}

export default function AdminNotifications() {
  const router = useRouter();
  const [notifications, setNotifications] = useState<AdminNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const refresh = async () => {
    try {
      const data = await loadNotifications();
      setNotifications(data.notifications);
      setUnreadCount(data.unreadCount);
    } catch {
      setError("Could not load notifications. Refresh the page to try again.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { void refresh(); }, []);

  const openNotification = async (event: React.MouseEvent<HTMLAnchorElement>, notification: AdminNotification) => {
    event.preventDefault();
    if (!notification.readAt) {
      try {
        const result = await markNotificationRead(notification.id);
        setUnreadCount(result.unreadCount);
        setNotifications((current) => current.map((item) => item.id === notification.id ? { ...item, readAt: new Date().toISOString() } : item));
      } catch {
        setError("Could not mark this notification as read.");
      }
    }
    router.push(notification.url);
  };

  const markAllRead = async () => {
    try {
      const result = await markNotificationRead();
      const readAt = new Date().toISOString();
      setNotifications((current) => current.map((notification) => ({ ...notification, readAt: notification.readAt ?? readAt })));
      setUnreadCount(result.unreadCount);
      setError("");
    } catch {
      setError("Could not update notifications.");
    }
  };

  return (
    <section className="Ika-admin-notifications-page" aria-label="Notifications">
      <div className="Ika-admin-notifications-toolbar">
        <p>{unreadCount ? `${unreadCount} unread notification${unreadCount === 1 ? "" : "s"}` : "You’re all caught up."}</p>
        <button type="button" className="Ika-admin-notifications-mark-all" disabled={!unreadCount || isLoading} onClick={() => void markAllRead()}>
          <i className="fas fa-check-double" aria-hidden="true" /> Mark all as read
        </button>
      </div>
      {error && <p className="Ika-admin-notifications-error" role="alert">{error}</p>}
      {isLoading ? <p className="Ika-admin-notifications-empty">Loading notifications…</p> : notifications.length ? (
        <div className="Ika-admin-notifications-list">
          {notifications.map((notification) => (
            <Link
              key={notification.id}
              href={notification.url}
              className={`Ika-admin-notification-row${notification.readAt ? "" : " is-unread"}`}
              onClick={(event) => void openNotification(event, notification)}
            >
              <span className="Ika-admin-notification-item-icon"><i className="fas fa-box" aria-hidden="true" /></span>
              <span className="Ika-admin-notification-copy">
                <strong>{notification.title}</strong>
                <span>{notification.body}</span>
                <time dateTime={notification.createdAt}>{notificationDate(notification.createdAt)}</time>
              </span>
              {!notification.readAt && <span className="Ika-admin-notification-unread-dot" aria-label="Unread" />}
              <i className="fas fa-chevron-right Ika-admin-notification-row-arrow" aria-hidden="true" />
            </Link>
          ))}
        </div>
      ) : <p className="Ika-admin-notifications-empty">No notifications yet. New order alerts will appear here.</p>}
    </section>
  );
}