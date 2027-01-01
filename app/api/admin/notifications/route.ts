import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "../../../../lib/auth/session";
import { prisma } from "../../../../lib/prisma";

const updateSchema = z.object({
  id: z.string().optional(),
  markAllRead: z.boolean().optional(),
}).refine((value) => Boolean(value.id) !== Boolean(value.markAllRead), {
  message: "Choose one notification or mark all as read.",
});

async function getAdmin() {
  const user = await getCurrentUser();
  return user?.role === "ADMIN" ? user : null;
}

export async function GET(request: Request) {
  const user = await getAdmin();
  if (!user) return NextResponse.json({ error: "Administrator account required." }, { status: 401 });

  const requestedLimit = Number(new URL(request.url).searchParams.get("limit"));
  const limit = Number.isInteger(requestedLimit) && requestedLimit > 0 ? Math.min(requestedLimit, 100) : undefined;
  const [notifications, unreadCount] = await Promise.all([
    prisma.adminNotification.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      ...(limit ? { take: limit } : {}),
      select: { id: true, title: true, body: true, url: true, readAt: true, createdAt: true },
    }),
    prisma.adminNotification.count({ where: { userId: user.id, readAt: null } }),
  ]);

  return NextResponse.json({ notifications, unreadCount });
}

export async function PATCH(request: Request) {
  const user = await getAdmin();
  if (!user) return NextResponse.json({ error: "Administrator account required." }, { status: 401 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid notification update." }, { status: 400 });

  const where = parsed.data.id
    ? { userId: user.id, id: parsed.data.id, readAt: null }
    : { userId: user.id, readAt: null };
  await prisma.adminNotification.updateMany({ where, data: { readAt: new Date() } });
  const unreadCount = await prisma.adminNotification.count({ where: { userId: user.id, readAt: null } });
  return NextResponse.json({ success: true, unreadCount });
}