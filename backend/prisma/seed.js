import "../src/config/constants.js";
import bcrypt from "bcryptjs";
import prisma from "../src/models/prisma.js";

// Creates stable demo accounts and adds starter availability only when a provider has no
// slots, making repeated container starts safe.
async function seed() {
  const passwordHash = await bcrypt.hash("DemoPass123!", 12);
  const accounts = [
    {
      name: "Dr. Maya Shah",
      email: "provider@slotwise.test",
      role: "PROVIDER",
    },
    {
      name: "Dr. Arjun Mehta",
      email: "provider2@slotwise.test",
      role: "PROVIDER",
    },
    { name: "Alex Morgan", email: "customer@slotwise.test", role: "CUSTOMER" },
    { name: "Jamie Patel", email: "customer2@slotwise.test", role: "CUSTOMER" },
  ];
  for (const account of accounts) {
    const user = await prisma.user.upsert({
      where: { email: account.email },
      update: {},
      create: { ...account, passwordHash },
    });
    if (user.role !== "PROVIDER" || account.role !== "PROVIDER") continue;
    if (await prisma.slot.count({ where: { providerId: user.id } })) continue;
    const slots = [];
    for (let day = 1; day <= 3; day++) {
      for (const hour of [4, 5, 9]) {
        const startsAt = new Date();
        startsAt.setUTCDate(startsAt.getUTCDate() + day);
        startsAt.setUTCHours(hour, 30, 0, 0);
        slots.push({
          providerId: user.id,
          startsAt,
          endsAt: new Date(+startsAt + 30 * 60000),
        });
      }
    }
    await prisma.slot.createMany({ data: slots });
  }
  console.log("Demo accounts and initial availability ready.");
}
try {
  await seed();
} finally {
  await prisma.$disconnect();
}
