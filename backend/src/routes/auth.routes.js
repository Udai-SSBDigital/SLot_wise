import { Router } from "express";
import * as controller from "../controllers/auth.controller.js";
import { asyncHandler } from "../util/asyncHandler.js";
import { validate } from "../middlewares/validate.js";
import { authenticate } from "../middlewares/auth.js";
import { loginSchema, registerSchema } from "../validators/auth.validators.js";

// Public auth routes validate input first; only the profile route requires a valid session.
const router = Router();
router.post(
  "/register",
  validate(registerSchema),
  asyncHandler(controller.register),
);
router.post("/login", validate(loginSchema), asyncHandler(controller.login));
router.get("/me", authenticate, asyncHandler(controller.me));
export default router;
