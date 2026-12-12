import * as service from "../services/auth.service.js";

// Controllers translate validated HTTP input into service calls and shape API responses;
// authentication rules and database work remain in the service layer.
export const register = async (req, res) =>
  res
    .status(201)
    .json({ success: true, data: await service.register(req.validated.body) });
export const login = async (req, res) =>
  res.json({ success: true, data: await service.login(req.validated.body) });
export const me = async (req, res) =>
  res.json({ success: true, data: await service.me(req.user.id) });
