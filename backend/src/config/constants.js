import dotenv from "dotenv";
const environment = process.env.NODE_ENV || "development";
dotenv.config({ path: `.env.${environment}` });
export const PORT = Number(process.env.PORT || 3000);
export const CORS_ORIGIN = process.env.CORS_ORIGIN || "http://localhost:5173";
export const JWT_SECRET = process.env.JWT_SECRET;
export const JWT_ISSUER = "slotwise-api";
export const JWT_AUDIENCE = "slotwise-web";
export const JWT_EXPIRY = "2h";

// Fail during startup rather than serving requests with incomplete security or database
// configuration.
if (!JWT_SECRET || JWT_SECRET.length < 32)
  throw new Error("JWT_SECRET must contain at least 32 characters");
if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required");
