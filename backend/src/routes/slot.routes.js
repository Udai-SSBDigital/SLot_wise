import { Router } from "express";
import * as controller from "../controllers/slot.controller.js";
import { asyncHandler } from "../util/asyncHandler.js";
import { validate } from "../middlewares/validate.js";
import { authenticate } from "../middlewares/auth.js";
import { requireRole } from "../policies/roles.js";
import {
  browseSchema,
  idSchema,
  pageSchema,
  slotSchema,
} from "../validators/slot.validators.js";

// Slot routes share authentication, then apply role and validation rules per workflow.
const router = Router();
router.use(authenticate);
router.get(
  "/available",
  requireRole("CUSTOMER"),
  validate(browseSchema, "query"),
  asyncHandler(controller.browse),
);
router.get(
  "/providers",
  requireRole("CUSTOMER"),
  asyncHandler(controller.providers),
);
router.get(
  "/mine",
  requireRole("PROVIDER"),
  validate(pageSchema, "query"),
  asyncHandler(controller.mine),
);
router.post(
  "/",
  requireRole("PROVIDER"),
  validate(slotSchema),
  asyncHandler(controller.create),
);
router.delete(
  "/:id",
  requireRole("PROVIDER"),
  validate(idSchema, "params"),
  asyncHandler(controller.withdraw),
);
export default router;
