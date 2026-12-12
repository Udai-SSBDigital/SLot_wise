import { verifyToken } from "../util/token.js";
import { HttpError } from "../util/HttpError.js";

// Verifies the bearer token once and attaches the small identity object used by policies
// and services later in the request.
export function authenticate(req, res, next) {
  const match = /^Bearer (\S+)$/i.exec(req.headers.authorization || "");
  if (!match) return next(new HttpError(401, "Authentication required"));
  try {
    const claims = verifyToken(match[1]);
    if (
      typeof claims.sub !== "string" ||
      !["PROVIDER", "CUSTOMER"].includes(claims.role)
    )
      throw new Error("Invalid claims");
    req.user = { id: claims.sub, role: claims.role };
    next();
  } catch {
    next(new HttpError(401, "Invalid or expired session"));
  }
}
