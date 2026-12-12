import { test } from "node:test";
import assert from "node:assert/strict";
import { slotSchema, bookSchema } from "../src/validators/slot.validators.js";
import { registerSchema } from "../src/validators/auth.validators.js";
import { signToken, verifyToken } from "../src/util/token.js";
import { normalizeError } from "../src/middlewares/error.js";
import { loadSpec, mergeFragment } from "../src/docs/loadSpec.js";
import { requireRole } from "../src/policies/roles.js";
test("timestamps must specify an offset and duration must be valid", () => {
  assert.equal(
    slotSchema.safeParse({
      startsAt: "2030-01-01T10:00:00",
      endsAt: "2030-01-01T10:30:00",
    }).success,
    false,
  );
  assert.equal(
    slotSchema.safeParse({
      startsAt: "2030-01-01T10:00:00Z",
      endsAt: "2030-01-01T09:30:00Z",
    }).success,
    false,
  );
  assert.equal(
    slotSchema.safeParse({
      startsAt: "2030-01-01T10:00:00+05:30",
      endsAt: "2030-01-01T10:30:00+05:30",
    }).success,
    true,
  );
});
test("normalizes email, rejects unsupported role, oversized password and unexpected fields", () => {
  const user = {
    name: "Alex",
    email: " ALEX@example.com ",
    password: "Password123!",
    role: "CUSTOMER",
  };
  assert.equal(registerSchema.parse(user).email, "alex@example.com");
  assert.equal(
    registerSchema.safeParse({ ...user, role: "ADMIN" }).success,
    false,
  );
  assert.equal(
    registerSchema.safeParse({ ...user, password: "😀".repeat(20) }).success,
    false,
  );
  assert.equal(bookSchema.safeParse({ slotId: "invalid" }).success, false);
  assert.equal(
    registerSchema.safeParse({ ...user, admin: true }).success,
    false,
  );
});
test("JWT round trip and tampering rejection", () => {
  const token = signToken({ id: "test-user", role: "CUSTOMER" });
  const payload = verifyToken(token);
  assert.equal(payload.sub, "test-user");
  assert.equal(payload.role, "CUSTOMER");
  const parts = token.split(".");
  parts[2] = (parts[2][0] === "a" ? "b" : "a") + parts[2].slice(1);
  assert.throws(() => verifyToken(parts.join(".")));
});
test("role policy denies incorrect role", () => {
  requireRole("PROVIDER")({ user: { role: "CUSTOMER" } }, {}, (err) =>
    assert.equal(err.statusCode, 403),
  );
  requireRole("PROVIDER")({ user: { role: "PROVIDER" } }, {}, (err) =>
    assert.equal(err, undefined),
  );
});
test("errors do not expose internal details", () => {
  assert.equal(
    normalizeError(new Error("database password")).message,
    "Internal server error",
  );
  assert.equal(normalizeError(null).message, "Internal server error");
  assert.equal(normalizeError({ code: "P2002" }).statusCode, 409);
  assert.equal(normalizeError({ code: "P2034" }).statusCode, 503);
});
test("Swagger fragments retain methods, security and all operation paths", () => {
  const spec = loadSpec();
  assert.equal(Object.keys(spec.paths).length, 12);
  assert.ok(spec.components.securitySchemes.bearerAuth);
  const merged = mergeFragment(
    { paths: { "/x": { get: {} } } },
    { paths: { "/x": { post: {} } } },
  );
  assert.deepEqual(Object.keys(merged.paths["/x"]), ["get", "post"]);
});
