import bcrypt from "bcryptjs";
import prisma from "../models/prisma.js";
import { HttpError } from "../util/HttpError.js";
import { signToken } from "../util/token.js";
export const publicUser = { id: true, name: true, email: true, role: true };
const session = (user) => ({ user, token: signToken(user) });

// Comparing against a real hash even when the email is unknown reduces the timing
// difference between "unknown user" and "wrong password" login attempts.
const dummyHash =
  "$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6Ttxu.E7JQ6V3N5BrVtZErvN.C3WO";

// Creates an account and returns the same session shape used by login.
export async function register({ name, email, password, role }) {
  const passwordHash = await bcrypt.hash(password, 12);
  try {
    return session(
      await prisma.user.create({
        data: { name, email, passwordHash, role },
        select: publicUser,
      }),
    );
  } catch (error) {
    if (error.code === "P2002")
      throw new HttpError(409, "An account already exists for this email");
    throw error;
  }
}

// Validates password and selected account type before issuing a signed session token.
export async function login({ email, password, role }) {
  const user = await prisma.user.findUnique({ where: { email } });
  const valid = await bcrypt.compare(password, user?.passwordHash || dummyHash);
  if (!user || !valid || user.role !== role)
    throw new HttpError(401, "Invalid credentials for this account type");
  const { id, name } = user;
  return session({ id, name, email: user.email, role: user.role });
}

// Reloads the current public profile so the frontend can validate a saved session.
export async function me(id) {
  const user = await prisma.user.findUnique({
    where: { id },
    select: publicUser,
  });
  if (!user) throw new HttpError(401, "Account no longer exists");
  return user;
}
