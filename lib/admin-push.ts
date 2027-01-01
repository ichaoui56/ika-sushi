import "server-only";
import * as webPush from "web-push";
import { prisma } from "./prisma";

export interface AdminPushPayload {
  title: string;
  body: string;
  url: string;
  tag: string;
}

export interface AdminPushDeliveryResult {
  deliveredCount: number;
  activeDeviceCount: number;
  failureCount: number;
  failedDevices: Array<{ deviceName: string | null; statusCode: number | null }>;
  problem?: "not-configured" | "no-active-devices" | "invalid-vapid-configuration";
}

export async function sendAdminPush(userId: string, payload: AdminPushPayload) {
  const subscriptions = await prisma.pushSubscription.findMany({
    where: { userId, isActive: true },
  });
  if (!subscriptions.length) {
    return { deliveredCount: 0, activeDeviceCount: 0, failureCount: 0, failedDevices: [], problem: "no-active-devices" } satisfies AdminPushDeliveryResult;
  }

  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!publicKey || !privateKey) {
    return { deliveredCount: 0, activeDeviceCount: subscriptions.length, failureCount: subscriptions.length, failedDevices: [], problem: "not-configured" } satisfies AdminPushDeliveryResult;
  }

  try {
    webPush.setVapidDetails(process.env.VAPID_SUBJECT || "mailto:notifications@ikasushi.ma", publicKey, privateKey);
  } catch (error) {
    console.error("[admin-push] VAPID configuration is invalid.", error);
    return { deliveredCount: 0, activeDeviceCount: subscriptions.length, failureCount: subscriptions.length, failedDevices: [], problem: "invalid-vapid-configuration" } satisfies AdminPushDeliveryResult;
  }

  const deliveryResults = await Promise.all(subscriptions.map(async (subscription) => {
    try {
      await webPush.sendNotification({
        endpoint: subscription.endpoint,
        keys: { p256dh: subscription.p256dh, auth: subscription.auth },
      }, JSON.stringify(payload));
      await prisma.pushSubscription.update({ where: { id: subscription.id }, data: { lastUsedAt: new Date() } }).catch((error) => {
        console.error("[admin-push] Could not update subscription usage time.", { subscriptionId: subscription.id, error });
      });
      return { delivered: true as const };
    } catch (error) {
      const statusCode = typeof error === "object" && error !== null && "statusCode" in error
        ? (error as { statusCode?: number }).statusCode
        : undefined;
      if (statusCode && [400, 401, 403, 404, 410].includes(statusCode)) {
        await prisma.pushSubscription.updateMany({
          where: { id: subscription.id },
          data: { isActive: false },
        });
      }
      console.error("[admin-push] Could not deliver a push notification.", {
        subscriptionId: subscription.id,
        statusCode,
      });
      return {
        delivered: false as const,
        failedDevice: { deviceName: subscription.deviceName, statusCode: statusCode ?? null },
      };
    }
  }));

  const deliveredCount = deliveryResults.filter((result) => result.delivered).length;
  const failedDevices = deliveryResults.flatMap((result) => result.delivered ? [] : [result.failedDevice]);
  return {
    deliveredCount,
    activeDeviceCount: subscriptions.length,
    failureCount: subscriptions.length - deliveredCount,
    failedDevices,
  } satisfies AdminPushDeliveryResult;
}

export async function sendAdminOrderPush(payload: AdminPushPayload) {
  const admins = await prisma.user.findMany({
    where: { role: "ADMIN", status: "ACTIVE" },
    select: { id: true },
  });

  await Promise.all(admins.map(async (admin) => {
    try {
      await prisma.adminNotification.create({
        data: {
          userId: admin.id,
          title: payload.title,
          body: payload.body,
          url: payload.url,
          tag: payload.tag,
        },
      });
    } catch (error) {
      console.error("[admin-notifications] Could not save the new-order notification.", {
        userId: admin.id,
        error,
      });
    }
    const delivery = await sendAdminPush(admin.id, payload);
    if (delivery.failureCount > 0 || delivery.problem) {
      console.error("[admin-push] New-order push was not delivered to every active device.", {
        userId: admin.id,
        ...delivery,
      });
    }
  }));
}
