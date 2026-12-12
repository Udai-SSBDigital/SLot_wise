import { Router } from "express";
import * as controller from "../controllers/booking.controller.js";
import { asyncHandler } from "../util/asyncHandler.js";
import { validate } from "../middlewares/validate.js";
import { authenticate } from "../middlewares/auth.js";
import { requireRole } from "../policies/roles.js";
import {
  bookSchema,
  idSchema,
  pageSchema,
} from "../validators/slot.validators.js";

// Every booking route belongs to customers, so authentication and role checks are applied
// once to the router before route-specific validation.
const router = Router();
router.use(authenticate, requireRole("CUSTOMER"));
router.get(
  "/mine",
  validate(pageSchema, "query"),
  asyncHandler(controller.mine),
);
router.post("/", validate(bookSchema), asyncHandler(controller.create));
router.patch(
  "/:id/cancel",
  validate(idSchema, "params"),
  asyncHandler(controller.cancel),
);
export default router;
