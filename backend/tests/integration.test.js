import { before, after, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import { createApp } from "../src/server.js";
import prisma from "../src/models/prisma.js";
import { signToken } from "../src/util/token.js";
let server, base, provider, otherProvider, customers, passwordHash;
const ids = [];
async function makeUser(role) {
  const user = await prisma.user.create({
    data: {
      role,
      name: `${role} test`,
      email: `${randomUUID()}@example.test`,
      passwordHash,
    },
  });
  ids.push(user.id);
  return { ...user, token: signToken(user) };
}
async function call(method, path, token, body) {
  const res = await fetch(`${base}/api/v1${path}`, {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  return { status: res.status, body: await res.json() };
}
function times(offsetHours = 0, duration = 30) {
  const start = new Date(Date.now() + (24 + offsetHours) * 3600000);
  return {
    startsAt: start.toISOString(),
    endsAt: new Date(+start + duration * 60000).toISOString(),
  };
}
async function createSlot(offset, owner = provider) {
  const r = await call("POST", "/slots", owner.token, times(offset));
  assert.equal(r.status, 201, JSON.stringify(r.body));
  return r.body.data;
}
before(async () => {
  // Tests must use the isolated database because cleanup deletes every fixture ID created here.
  assert.equal(process.env.NODE_ENV, "test");
  assert.match(process.env.DATABASE_URL || "", /slotwise_test(?:\?|$)/);
  passwordHash = await bcrypt.hash("TestPass123!", 4);
  provider = await makeUser("PROVIDER");
  otherProvider = await makeUser("PROVIDER");
  customers = await Promise.all(
    Array.from({ length: 20 }, () => makeUser("CUSTOMER")),
  );
  server = createApp().listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  try {
    if (ids.length) {
      await prisma.booking.deleteMany({
        where: {
          OR: [
            { customerId: { in: ids } },
            { slot: { providerId: { in: ids } } },
          ],
        },
      });
      await prisma.slot.deleteMany({ where: { providerId: { in: ids } } });
      await prisma.user.deleteMany({ where: { id: { in: ids } } });
    }
  } finally {
    await prisma.$disconnect();
  }
});
test("registration and role-specific login do not expose password hashes", async () => {
  const email = `${randomUUID()}@example.test`;
  const reg = await call("POST", "/auth/register", null, {
    name: "Test Customer",
    email,
    password: "TestPass123!",
    role: "CUSTOMER",
  });
  assert.equal(reg.status, 201);
  ids.push(reg.body.data.user.id);
  assert.equal(reg.body.data.user.passwordHash, undefined);
  assert.equal(
    (
      await call("POST", "/auth/login", null, {
        email,
        password: "TestPass123!",
        role: "PROVIDER",
      })
    ).status,
    401,
  );
  assert.equal(
    (
      await call("POST", "/auth/login", null, {
        email,
        password: "TestPass123!",
        role: "CUSTOMER",
      })
    ).status,
    200,
  );
  assert.equal(
    (await call("GET", "/auth/me", reg.body.data.token)).body.data.email,
    email,
  );
});
test("authorization and resource ownership", async () => {
  const slot = await createSlot(1);
  assert.equal((await call("GET", "/slots/mine")).status, 401);
  assert.equal(
    (await call("POST", "/slots", customers[0].token, times(2))).status,
    403,
  );
  assert.equal(
    (await call("POST", "/bookings", provider.token, { slotId: slot.id }))
      .status,
    403,
  );
  assert.equal(
    (await call("DELETE", `/slots/${slot.id}`, otherProvider.token)).status,
    404,
  );
});
test("request logs keep the full API endpoint after nested routers finish", async () => {
  const entries = [];
  const originalLog = console.log;
  console.log = (value) => {
    try {
      entries.push(JSON.parse(value));
    } catch {
      // Ignore unrelated console output; request logs are the JSON entries under test.
    }
  };

  try {
    assert.equal(
      (await call("GET", "/slots/providers", customers[0].token)).status,
      200,
    );
  } finally {
    console.log = originalLog;
  }

  const requestLog = entries.find((entry) => entry.method === "GET");
  assert.equal(requestLog?.endpoint, "/api/v1/slots/providers");
});
test("20 customers compete for one slot: exactly one booking persists", async () => {
  const slot = await createSlot(3);
  const responses = await Promise.all(
    customers.map((c) =>
      call("POST", "/bookings", c.token, { slotId: slot.id }),
    ),
  );
  assert.equal(
    responses.filter((r) => r.status === 201).length,
    1,
    JSON.stringify(responses),
  );
  assert.equal(responses.filter((r) => r.status === 409).length, 19);
  assert.equal(
    await prisma.booking.count({
      where: { slotId: slot.id, status: "CONFIRMED" },
    }),
    1,
  );
  const winner = responses.findIndex((r) => r.status === 201);
  const id = responses[winner].body.data.id;
  assert.equal(
    (
      await call("POST", "/bookings", customers[winner].token, {
        slotId: slot.id,
      })
    ).status,
    200,
  );
  const loser = customers[(winner + 1) % customers.length];
  assert.equal(
    (await call("PATCH", `/bookings/${id}/cancel`, loser.token)).status,
    404,
  );
  assert.equal(
    (await call("DELETE", `/slots/${slot.id}`, provider.token)).status,
    409,
  );
  const browse = await call(
    "GET",
    `/slots/available?providerId=${provider.id}`,
    loser.token,
  );
  assert.equal(
    browse.body.data.items.some((s) => s.id === slot.id),
    false,
  );
  assert.equal(
    (await call("PATCH", `/bookings/${id}/cancel`, customers[winner].token))
      .status,
    200,
  );
  assert.equal(
    (await call("PATCH", `/bookings/${id}/cancel`, customers[winner].token))
      .status,
    200,
  );
  assert.equal(
    (await call("POST", "/bookings", loser.token, { slotId: slot.id })).status,
    201,
  );
  assert.equal(
    await prisma.booking.count({
      where: { slotId: slot.id, status: "CONFIRMED" },
    }),
    1,
  );
  assert.equal(
    await prisma.booking.count({
      where: { slotId: slot.id, status: "CANCELLED" },
    }),
    1,
  );
});
test("concurrent overlapping creation is rejected; adjacent slots are allowed", async () => {
  const interval = times(6);
  const results = await Promise.all([
    call("POST", "/slots", provider.token, interval),
    call("POST", "/slots", provider.token, interval),
  ]);
  assert.deepEqual(results.map((r) => r.status).sort(), [201, 409]);
  const adjacent = {
    startsAt: interval.endsAt,
    endsAt: new Date(+new Date(interval.endsAt) + 1800000).toISOString(),
  };
  assert.equal(
    (await call("POST", "/slots", provider.token, adjacent)).status,
    201,
  );
  assert.equal(
    (await call("POST", "/slots", otherProvider.token, interval)).status,
    201,
  );
});
test("booking versus withdrawal cannot both win", async () => {
  const slot = await createSlot(10);
  const [booking, withdrawal] = await Promise.all([
    call("POST", "/bookings", customers[0].token, { slotId: slot.id }),
    call("DELETE", `/slots/${slot.id}`, provider.token),
  ]);
  assert.ok(
    (booking.status === 201 && withdrawal.status === 409) ||
      (booking.status === 409 && withdrawal.status === 200),
  );
  const saved = await prisma.slot.findUnique({ where: { id: slot.id } });
  assert.equal(
    await prisma.booking.count({
      where: { slotId: slot.id, status: "CONFIRMED" },
    }),
    saved.status === "WITHDRAWN" ? 0 : 1,
  );
});
test("database rejects direct duplicate booking and overlapping slot even outside API", async () => {
  const slot = await createSlot(12);
  await prisma.booking.create({
    data: { slotId: slot.id, customerId: customers[0].id },
  });
  await assert.rejects(
    prisma.booking.create({
      data: { slotId: slot.id, customerId: customers[1].id },
    }),
  );
  await assert.rejects(
    prisma.slot.create({
      data: {
        providerId: provider.id,
        startsAt: new Date(slot.startsAt),
        endsAt: new Date(slot.endsAt),
      },
    }),
  );
});
test("past slots cannot be created or booked; withdrawn slots stay unavailable", async () => {
  const old = {
    startsAt: new Date(Date.now() - 3600000).toISOString(),
    endsAt: new Date(Date.now() - 1800000).toISOString(),
  };
  assert.equal((await call("POST", "/slots", provider.token, old)).status, 409);
  const past = await prisma.slot.create({
    data: { providerId: provider.id, ...old },
  });
  assert.equal(
    (await call("POST", "/bookings", customers[0].token, { slotId: past.id }))
      .status,
    409,
  );
  const slot = await createSlot(14);
  assert.equal(
    (await call("DELETE", `/slots/${slot.id}`, provider.token)).status,
    200,
  );
  assert.equal(
    (await call("POST", "/bookings", customers[0].token, { slotId: slot.id }))
      .status,
    409,
  );
});
