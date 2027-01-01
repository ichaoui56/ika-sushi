import { NextResponse } from "next/server";
import { getCurrentUser } from "../../../../../lib/auth/session";
import { sendAdminPush } from "../../../../../lib/admin-push";

export async function POST() {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") {
    return NextResponse.json({ error: "Administrator account required." }, { status: 401 });
  }

  try {
    const result = await sendAdminPush(user.id, {
      title: "New Order Received!",
      body: "This is a test notification. Your admin push notifications are enabled.",
      url: "/admin/orders",
      tag: "ika-admin-test",
    });
    if (result.deliveredCount === 0) {
      const error = result.problem === "no-active-devices"
        ? "No active device is registered. Enable notifications on this phone first."
        : result.problem === "not-configured"
          ? "Push notifications are not configured on the server."
          : result.problem === "invalid-vapid-configuration"
            ? "The server push key configuration is invalid. Check that the VAPID keys match."
            : "The push provider rejected the saved device subscription. Remove this device, enable notifications again, then retest.";
      return NextResponse.json({ error, ...result }, { status: 502 });
    }

    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    console.error("[admin-push] Test notification failed.", error);
    return NextResponse.json({ error: "Could not send a test notification." }, { status: 500 });
  }
}
