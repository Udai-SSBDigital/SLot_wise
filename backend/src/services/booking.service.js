import prisma from "../models/prisma.js";
import { HttpError } from "../util/HttpError.js";
import {
  assertFuture,
  lockSlot,
  transaction,
  PAGE_SIZE,
  providerSelect,
} from "./slot.service.js";
const include = { slot: { include: { provider: { select: providerSelect } } } };

// Books under a slot-row lock so concurrent customers are serialized. Retrying the same
// successful request is idempotent and returns the existing booking.
export async function bookSlot(customerId, slotId) {
  try {
    return await transaction(async (tx) => {
      const slot = await lockSlot(tx, slotId);
      if (slot.status !== "OPEN")
        throw new HttpError(409, "This slot is no longer available");
      assertFuture(slot.startsAt);
      const existing = await tx.booking.findFirst({
        where: { slotId, status: "CONFIRMED" },
      });
      if (existing) {
        if (existing.customerId === customerId)
          return {
            booking: await tx.booking.findUniqueOrThrow({
              where: { id: existing.id },
              include,
            }),
            created: false,
          };
        throw new HttpError(409, "This slot has already been booked");
      }
      const booking = await tx.booking.create({
        data: { slotId, customerId },
        include,
      });
      return { booking, created: true };
    });
  } catch (error) {
    if (error.code === "P2002")
      throw new HttpError(409, "This slot has already been booked");
    throw error;
  }
}

// Cancels only the caller's future booking and keeps the row as history. Repeated
// cancellation requests return the already-cancelled record.
export async function cancelBooking(customerId, id) {
  return transaction(async (tx) => {
    const target = await tx.booking.findFirst({
      where: { id, customerId },
      select: { slotId: true },
    });
    if (!target) throw new HttpError(404, "Booking not found");
    const slot = await lockSlot(tx, target.slotId);
    const current = await tx.booking.findUniqueOrThrow({
      where: { id },
      include,
    });
    if (current.status === "CANCELLED") return current;
    assertFuture(slot.startsAt);
    return tx.booking.update({
      where: { id },
      data: { status: "CANCELLED", cancelledAt: new Date() },
      include,
    });
  });
}

// Returns booking history newest first without exposing another customer's records.
export async function listBookings(customerId, page) {
  const rows = await prisma.booking.findMany({
    where: { customerId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE + 1,
    include,
  });
  return { items: rows.slice(0, PAGE_SIZE), hasMore: rows.length > PAGE_SIZE };
}
