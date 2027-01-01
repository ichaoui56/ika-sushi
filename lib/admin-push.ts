import "server-only";
import * as webPush from "web-push";
import { prisma } from "./prisma";

export interface AdminPushPayload {
  title: string;
  body: string;
  url: string;
  tag: string;
}

export async function sendAdminPush(userId: string, payload: AdminPushPayload) {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!publicKey || !privateKey) return;

  const subscriptions = await prisma.pushSubscription.findMany({
    where: { userId, isActive: true },
  });
  if (!subscriptions.length) return;

  try {
    webPush.setVapidDetails(process.env.VAPID_SUBJECT || "mailto:notifications@ikasushi.ma", publicKey, privateKey);
  } catch (error) {
    console.error("[admin-push] VAPID configuration is invalid.", error);
    return;
  }

  await Promise.all(subscriptions.map(async (subscription) => {
    try {
      await webPush.sendNotification({
        endpoint: subscription.endpoint,
        keys: { p256dh: subscription.p256dh, auth: subscription.auth },
      }, JSON.stringify(payload));
      await prisma.pushSubscription.update({
        where: { id: subscription.id },
        data: { lastUsedAt: new Date() },
      });
    } catch (error) {
      const statusCode = typeof error === "object" && error !== null && "statusCode" in error
        ? (error as { statusCode?: number }).statusCode
        : undefined;
      if (statusCode === 404 || statusCode === 410) {
        await prisma.pushSubscription.updateMany({
          where: { id: subscription.id },
          data: { isActive: false },
        });
        return;
      }
      console.error("[admin-push] Could not deliver a push notification.", {
        subscriptionId: subscription.id,
        statusCode,
      });
    }
  }));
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
    await sendAdminPush(admin.id, payload);
  }));
}
