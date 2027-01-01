"use client";

import { useEffect, useState } from "react";

interface SubscriptionRow {
  id: string;
  endpoint: string;
  deviceName: string | null;
  createdAt: string;
  lastUsedAt: string | null;
}

function decodeVapidPublicKey(value: string) {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
  const decoded = atob(padded);
  return Uint8Array.from(decoded, (character) => character.charCodeAt(0));
}

function subscriptionUsesVapidKey(subscription: PushSubscription, publicKey: string) {
  const applicationServerKey = subscription.options.applicationServerKey;
  if (!applicationServerKey || !publicKey) return false;
  const currentKey = new Uint8Array(applicationServerKey);
  const expectedKey = decodeVapidPublicKey(publicKey);
  return currentKey.length === expectedKey.length && currentKey.every((byte, index) => byte === expectedKey[index]);
}

export default function AdminPushNotifications() {
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">("default");
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [subscriptions, setSubscriptions] = useState<SubscriptionRow[]>([]);
  const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

  const refresh = async () => {
    const response = await fetch("/api/admin/push-subscription", { cache: "no-store" });
    if (response.ok) {
      const data = await response.json() as { subscriptions: SubscriptionRow[] };
      setSubscriptions(data.subscriptions);
      try {
        const registration = await navigator.serviceWorker.ready;
        const localSubscription = await registration.pushManager.getSubscription();
        setEnabled(Boolean(localSubscription
          && subscriptionUsesVapidKey(localSubscription, vapidPublicKey)
          && data.subscriptions.some(({ endpoint }) => endpoint === localSubscription.endpoint)));
      } catch {
        setEnabled(false);
      }
    }
  };

  useEffect(() => {
    let active = true;
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
      setPermission("unsupported");
      return;
    }
    setPermission(Notification.permission);
    void refresh();
    return () => { active = false; };
  }, []);

  const enableNotifications = async () => {
    setBusy(true);
    setMessage("");
    try {
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
        throw new Error("This browser does not support web push or service workers.");
      }
      if (!vapidPublicKey) throw new Error("Push notifications are not configured on this server.");

      const isStandalone = window.matchMedia("(display-mode: standalone)").matches;
      const isIOS = /iPhone|iPad|iPod/i.test(navigator.userAgent);
      if (isIOS && !isStandalone) {
        throw new Error("On iPhone or iPad, install IKA Sushi to your Home Screen first, then enable notifications from the installed app.");
      }

      const granted = await Notification.requestPermission();
      setPermission(granted);
      if (granted !== "granted") {
        setMessage(granted === "denied" ? "Notifications are denied. Allow notifications in this browser or device settings." : "Notification permission was not granted.");
        return;
      }

      await navigator.serviceWorker.register("/sw.js");
      const registration = await navigator.serviceWorker.ready;
      let subscription = await registration.pushManager.getSubscription();
      const savedResponse = await fetch("/api/admin/push-subscription", { cache: "no-store" });
      if (!savedResponse.ok) throw new Error("Could not check this device’s saved subscription.");
      const savedData = await savedResponse.json() as { subscriptions: SubscriptionRow[] };
      const isSubscriptionCurrent = subscription
        && subscriptionUsesVapidKey(subscription, vapidPublicKey)
        && savedData.subscriptions.some(({ endpoint }) => endpoint === subscription?.endpoint);
      if (subscription && !isSubscriptionCurrent) {
        const removeResponse = await fetch("/api/admin/push-subscription", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: subscription.endpoint }),
        });
        if (!removeResponse.ok) throw new Error("Could not remove the outdated device subscription.");
        await subscription.unsubscribe();
        subscription = null;
      }
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: decodeVapidPublicKey(vapidPublicKey),
        });
      }
      const response = await fetch("/api/admin/push-subscription", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(subscription),
      });
      if (!response.ok) throw new Error("Could not save this device subscription.");
      setEnabled(true);
      setMessage("Push notifications enabled for this device.");
      await refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not enable push notifications.");
    } finally {
      setBusy(false);
    }
  };

  const disableNotifications = async () => {
    setBusy(true);
    setMessage("");
    try {
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();
      if (subscription) {
        const response = await fetch("/api/admin/push-subscription", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: subscription.endpoint }),
        });
        if (!response.ok) throw new Error("Could not remove this device subscription.");
        await subscription.unsubscribe();
      }
      setEnabled(false);
      setMessage("Push notifications disabled for this device.");
      await refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not disable push notifications.");
    } finally {
      setBusy(false);
    }
  };

  const removeDevice = async (subscription: SubscriptionRow) => {
    setBusy(true);
    try {
      const response = await fetch("/api/admin/push-subscription", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endpoint: subscription.endpoint }),
      });
      if (!response.ok) throw new Error("Could not remove this device subscription.");
      const registration = await navigator.serviceWorker.ready;
      const localSubscription = await registration.pushManager.getSubscription();
      if (localSubscription?.endpoint === subscription.endpoint) {
        await localSubscription.unsubscribe();
      }
      await refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not remove this device subscription.");
    } finally {
      setBusy(false);
    }
  };

  const sendTest = async () => {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/push-subscription/test", { method: "POST" });
      const result = await response.json() as {
        error?: string;
        deliveredCount?: number;
        failureCount?: number;
        failedDevices?: Array<{ deviceName: string | null; statusCode: number | null }>;
      };
      if (!response.ok) throw new Error(result.error || "Could not send the test notification.");
      const deliveredCount = result.deliveredCount ?? 0;
      const failureCount = result.failureCount ?? 0;
      const failedDeviceNames = result.failedDevices?.map(({ deviceName, statusCode }) =>
        `${deviceName || "Device"}${statusCode ? ` (HTTP ${statusCode})` : ""}`,
      ).join(", ");
      setMessage(failureCount
        ? `Push service accepted the test for ${deliveredCount} device${deliveredCount === 1 ? "" : "s"}; ${failureCount} failed${failedDeviceNames ? `: ${failedDeviceNames}` : ""}. Re-enable notifications on failed devices to refresh their subscriptions.`
        : `Push service accepted the test for ${deliveredCount} device${deliveredCount === 1 ? "" : "s"}.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not send the test notification.");
    } finally {
      setBusy(false);
    }
  };

  return <section className="Ika-admin-form" aria-labelledby="admin-push-heading">
    <div className="Ika-admin-form-heading"><div><span>NOTIFICATIONS</span><h2 id="admin-push-heading">Push Notifications</h2></div></div>
    <p><strong>Permission:</strong> {permission === "unsupported" ? "Unsupported" : permission}</p>
    <p><strong>Current device:</strong> {enabled ? "Registered" : "Not registered"}</p>
    <div className="Ika-admin-form-grid">
      <button type="button" className="Ika-admin-button" disabled={busy || enabled || permission === "unsupported" || !vapidPublicKey} onClick={() => void enableNotifications()}>
        Enable Notifications
      </button>
      {enabled && <button type="button" className="Ika-admin-button" disabled={busy} onClick={() => void disableNotifications()}>Disable Notifications</button>}
      <button type="button" className="Ika-admin-button" disabled={busy || subscriptions.length === 0} onClick={() => void sendTest()}>Send Test Notification</button>
    </div>
    {message && <p className="Ika-admin-feedback" role="status">{message}</p>}
    <h3>Registered devices</h3>
    {subscriptions.length === 0 ? <p>No active devices are registered.</p> : <div>
      {subscriptions.map((subscription) => <div key={subscription.id} className="Ika-admin-form-grid" style={{ alignItems: "center", marginBottom: "8px" }}>
        <div><strong>{subscription.deviceName || "Web browser"}</strong><br /><small>Registered {new Date(subscription.createdAt).toLocaleString()}</small></div>
        <button type="button" className="Ika-admin-button" disabled={busy} onClick={() => void removeDevice(subscription)}>Remove</button>
      </div>)}
    </div>}
  </section>;
}
