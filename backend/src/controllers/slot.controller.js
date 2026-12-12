import * as service from "../services/slot.service.js";

// Slot controllers only read validated request data and delegate scheduling rules to services.
export const create = async (req, res) =>
  res.status(201).json({
    success: true,
    data: await service.createSlot(req.user.id, req.validated.body),
  });
export const mine = async (req, res) =>
  res.json({
    success: true,
    data: await service.listOwnSlots(req.user.id, req.validated.query.page),
  });
export const browse = async (req, res) =>
  res.json({
    success: true,
    data: await service.browseSlots(req.validated.query),
  });
export const providers = async (req, res) =>
  res.json({ success: true, data: await service.listProviders() });
export const withdraw = async (req, res) =>
  res.json({
    success: true,
    data: await service.withdrawSlot(req.user.id, req.validated.params.id),
  });
