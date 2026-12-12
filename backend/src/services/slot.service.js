import prisma from "../models/prisma.js";
import { HttpError } from "../util/HttpError.js";
export const PAGE_SIZE = 30;
export const providerSelect = { id: true, name: true };
export const customerSelect = { id: true, name: true };
export const activeBookings = {
  where: { status: "CONFIRMED" },
  select: { id: true, customer: { select: customerSelect } },
};

// Centralizes the rule shared by create, book, withdraw and cancel operations.
export function assertFuture(startsAt) {
  if (startsAt <= new Date())
    throw new HttpError(
      409,
      "The slot has already started. Choose a future time.",
    );
}

// Locks a slot row inside the current transaction. Booking, cancellation and withdrawal
// all use this lock so two conflicting actions cannot both succeed.
export async function lockSlot(tx, id) {
  const [slot] =
    await tx.$queryRaw`SELECT "id", "providerId", "startsAt", "endsAt", "status" FROM "Slot" WHERE "id" = ${id}::uuid FOR UPDATE`;
  if (!slot) throw new HttpError(404, "Slot not found");
  return slot;
}

// Applies the same timeout and isolation settings to every scheduling transaction.
export const transaction = (fn) =>
  prisma.$transaction(fn, {
    maxWait: 10000,
    timeout: 15000,
    isolationLevel: "ReadCommitted",
  });

// Creates future availability while serializing changes for one provider. The application
// check gives a friendly error, while the database constraint remains the final safeguard.
export async function createSlot(providerId, { startsAt, endsAt }) {
  assertFuture(startsAt);
  return transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${providerId}::uuid FOR UPDATE`;
    assertFuture(startsAt);
    const overlap = await tx.slot.findFirst({
      where: {
        providerId,
        status: "OPEN",
        startsAt: { lt: endsAt },
        endsAt: { gt: startsAt },
      },
      select: { id: true },
    });
    if (overlap)
      throw new HttpError(409, "This time overlaps an existing slot");
    return tx.slot.create({ data: { providerId, startsAt, endsAt } });
  });
}

// Withdraws only the provider's own future, unbooked slot. It follows the same lock order
// as slot creation to avoid deadlocks between concurrent requests.
export async function withdrawSlot(providerId, id) {
  return transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${providerId}::uuid FOR UPDATE`;
    const slot = await lockSlot(tx, id);
    if (slot.providerId !== providerId)
      throw new HttpError(404, "Slot not found");
    if (slot.status === "WITHDRAWN")
      return tx.slot.findUniqueOrThrow({ where: { id } });
    assertFuture(slot.startsAt);
    const booked = await tx.booking.findFirst({
      where: { slotId: id, status: "CONFIRMED" },
      select: { id: true },
    });
    if (booked) throw new HttpError(409, "A booked slot cannot be withdrawn");
    return tx.slot.update({ where: { id }, data: { status: "WITHDRAWN" } });
  });
}

// Returns one bounded page of a provider's slots with only active booking details.
export async function listOwnSlots(providerId, page) {
  const rows = await prisma.slot.findMany({
    where: { providerId },
    orderBy: [{ startsAt: "desc" }, { id: "desc" }],
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE + 1,
    include: { bookings: activeBookings },
  });
  return { items: rows.slice(0, PAGE_SIZE), hasMore: rows.length > PAGE_SIZE };
}

// Lists future open slots that have no confirmed booking, optionally filtered by provider.
export async function browseSlots({ providerId, page }) {
  const rows = await prisma.slot.findMany({
    where: {
      status: "OPEN",
      startsAt: { gt: new Date() },
      ...(providerId ? { providerId } : {}),
      bookings: { none: { status: "CONFIRMED" } },
    },
    orderBy: [{ startsAt: "asc" }, { id: "asc" }],
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE + 1,
    include: { provider: { select: providerSelect } },
  });
  return { items: rows.slice(0, PAGE_SIZE), hasMore: rows.length > PAGE_SIZE };
}

// Supplies the small provider directory used by the customer filter.
export function listProviders() {
  return prisma.user.findMany({
    where: { role: "PROVIDER" },
    select: providerSelect,
    orderBy: [{ name: "asc" }, { id: "asc" }],
  });
}
