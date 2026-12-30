import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "../../../../lib/auth/session";
import { prisma } from "../../../../lib/prisma";

const subscriptionSchema = z.object({
  endpoint: z.string().url().max(2048).refine((value) => new URL(value).protocol === "https:"),
  keys: z.object({
    p256dh: z.string().min(1).max(256),
    auth: z.string().min(1).max(256),
  }),
});

const endpointSchema = z.object({
  endpoint: z.string().url().max(2048).refine((value) => new URL(value).protocol === "https:"),
});

async function requireAdmin() {
  const user = await getCurrentUser();
  return user?.role === "ADMIN" ? user : null;
}

function deviceName(userAgent: string | null) {
  if (!userAgent) return "Unknown device";
  if (/iPhone|iPad/i.test(userAgent)) return "iPhone or iPad";
  if (/Android/i.test(userAgent)) return "Android device";
  if (/Macintosh/i.test(userAgent)) return "Mac browser";
  if (/Windows/i.test(userAgent)) return "Windows browser";
  return "Web browser";
}

export async function GET() {
  const user = await requireAdmin();
  if (!user) return NextResponse.json({ error: "Administrator account required." }, { status: 401 });

  const subscriptions = await prisma.pushSubscription.findMany({
    where: { userId: user.id, isActive: true },
    orderBy: { createdAt: "desc" },
    select: { id: true, endpoint: true, deviceName: true, userAgent: true, createdAt: true, lastUsedAt: true },
  });
  return NextResponse.json({ subscriptions });
}

export async function POST(request: Request) {
  const user = await requireAdmin();
  if (!user) return NextResponse.json({ error: "Administrator account required." }, { status: 401 });

  let body: unknown;
  try { body = await request.json(); } catch {
    return NextResponse.json({ error: "Invalid subscription data." }, { status: 400 });
  }

  const parsed = subscriptionSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid subscription data." }, { status: 400 });

  const userAgent = request.headers.get("user-agent");
  await prisma.pushSubscription.upsert({
    where: { endpoint: parsed.data.endpoint },
    create: {
      userId: user.id,
      endpoint: parsed.data.endpoint,
      p256dh: parsed.data.keys.p256dh,
      auth: parsed.data.keys.auth,
      deviceName: deviceName(userAgent),
      userAgent,
      isActive: true,
    },
    update: {
      userId: user.id,
      p256dh: parsed.data.keys.p256dh,
      auth: parsed.data.keys.auth,
      deviceName: deviceName(userAgent),
      userAgent,
      isActive: true,
      lastUsedAt: new Date(),
    },
  });

  return NextResponse.json({ success: true });
}

export async function DELETE(request: Request) {
  const user = await requireAdmin();
  if (!user) return NextResponse.json({ error: "Administrator account required." }, { status: 401 });

  let body: unknown;
  try { body = await request.json(); } catch {
    return NextResponse.json({ error: "Invalid subscription data." }, { status: 400 });
  }

  const parsed = endpointSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid subscription data." }, { status: 400 });

  await prisma.pushSubscription.updateMany({
    where: { userId: user.id, endpoint: parsed.data.endpoint },
    data: { isActive: false },
  });
  return NextResponse.json({ success: true });
}
