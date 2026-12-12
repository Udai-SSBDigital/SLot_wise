import { HttpError } from "../util/HttpError.js";

// Produces route middleware so role checks stay close to the route definitions instead of
// being repeated inside every controller.
export const requireRole = (role) => (req, res, next) => {
  if (req.user?.role !== role)
    return next(
      new HttpError(403, "You do not have permission to perform this action"),
    );
  next();
};
