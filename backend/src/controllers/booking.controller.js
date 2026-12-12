import * as service from "../services/booking.service.js";

// Booking controllers keep HTTP status decisions separate from transactional business logic.
export const create = async (req, res) => {
  const { booking, created } = await service.bookSlot(
    req.user.id,
    req.validated.body.slotId,
  );
  res.status(created ? 201 : 200).json({ success: true, data: booking });
};
export const mine = async (req, res) =>
  res.json({
    success: true,
    data: await service.listBookings(req.user.id, req.validated.query.page),
  });
export const cancel = async (req, res) =>
  res.json({
    success: true,
    data: await service.cancelBooking(req.user.id, req.validated.params.id),
  });
