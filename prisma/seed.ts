import "dotenv/config";
import { PrismaClient, UserRole } from "@prisma/client";
import { normalizePhoneNumber } from "../features/auth/schemas";
import { hashPassword } from "../lib/password-hashing";

const prisma = new PrismaClient();


// const deliveryNeighborhoods = [
//   "Maarif", "Gauthier", "Racine", "Bourgogne", "Palmier", "Anfa", "Oasis",
//   "CIL", "Ain Diab", "Hay Hassani", "Sidi Maarouf", "Californie", "Ain Sebaa",
//   "Hay Mohammadi", "Sidi Bernoussi", "Bouskoura", "Dar Bouazza",
// ];

function slugify(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

async function main() {
  const name = process.env.ADMIN_NAME?.trim();
  const phone = process.env.ADMIN_PHONE?.trim();
  const password = process.env.ADMIN_PASSWORD;
  const email = process.env.ADMIN_EMAIL?.trim() || null;

  if (password) {
    if (!name || !phone) throw new Error("Set ADMIN_NAME and ADMIN_PHONE before seeding the administrator.");
    if (password.length < 8) throw new Error("ADMIN_PASSWORD must contain at least 8 characters.");

    const normalizedPhone = normalizePhoneNumber(phone);
    const passwordHash = await hashPassword(password);

    await prisma.user.upsert({
      where: { normalizedPhone },
      create: {
        name,
        phone,
        normalizedPhone,
        email,
        passwordHash,
        role: UserRole.ADMIN,
      },
      update: {
        name,
        email,
        passwordHash,
        role: UserRole.ADMIN,
        status: "ACTIVE",
      },
    });
  } else {
    console.warn("Skipping administrator seed. Set a strong ADMIN_PASSWORD to create the initial admin account.");
  }

}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });