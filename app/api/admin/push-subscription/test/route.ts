import { NextResponse } from "next/server";
import { getCurrentUser } from "../../../../../lib/auth/session";
import { sendAdminPush } from "../../../../../lib/admin-push";

export async function POST() {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") {
    return NextResponse.json({ error: "Administrator account required." }, { status: 401 });
  }

  try {
    await sendAdminPush(user.id, {
      title: "New Order Received!",
      body: "This is a test notification. Your admin push notifications are enabled.",
      url: "/admin/orders",
      tag: "ika-admin-test",
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[admin-push] Test notification failed.", error);
    return NextResponse.json({ error: "Could not send a test notification." }, { status: 500 });
  }
}
