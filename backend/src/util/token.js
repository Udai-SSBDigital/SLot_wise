import jwt from "jsonwebtoken";
import * as Config from "../config/constants.js";

// Issues a short-lived token containing only the identity data needed for authorization.
export function signToken(user) {
  return jwt.sign({ role: user.role }, Config.JWT_SECRET, {
    algorithm: "HS256",
    subject: user.id,
    issuer: Config.JWT_ISSUER,
    audience: Config.JWT_AUDIENCE,
    expiresIn: Config.JWT_EXPIRY,
  });
}

// Pins the expected algorithm, issuer and audience instead of trusting token defaults.
export function verifyToken(token) {
  return jwt.verify(token, Config.JWT_SECRET, {
    algorithms: ["HS256"],
    issuer: Config.JWT_ISSUER,
    audience: Config.JWT_AUDIENCE,
  });
}
