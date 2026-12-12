CREATE EXTENSION IF NOT EXISTS btree_gist;
CREATE TYPE "Role" AS ENUM ('PROVIDER', 'CUSTOMER');
CREATE TYPE "SlotStatus" AS ENUM ('OPEN', 'WITHDRAWN');
CREATE TYPE "BookingStatus" AS ENUM ('CONFIRMED', 'CANCELLED');
CREATE TABLE "User" (
  "id" UUID NOT NULL PRIMARY KEY, "name" VARCHAR(100) NOT NULL,
  "email" VARCHAR(254) NOT NULL UNIQUE, "passwordHash" TEXT NOT NULL,
  "role" "Role" NOT NULL, "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE "Slot" (
  "id" UUID NOT NULL PRIMARY KEY, "providerId" UUID NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "startsAt" TIMESTAMPTZ(3) NOT NULL, "endsAt" TIMESTAMPTZ(3) NOT NULL,
  "status" "SlotStatus" NOT NULL DEFAULT 'OPEN', "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "slot_positive_duration" CHECK ("endsAt" > "startsAt"),
  CONSTRAINT "provider_no_overlapping_open_slots" EXCLUDE USING gist
    ("providerId" WITH =, tstzrange("startsAt", "endsAt", '[)') WITH &&) WHERE ("status" = 'OPEN')
);
CREATE TABLE "Booking" (
  "id" UUID NOT NULL PRIMARY KEY,
  "slotId" UUID NOT NULL REFERENCES "Slot"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "customerId" UUID NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "status" "BookingStatus" NOT NULL DEFAULT 'CONFIRMED', "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "cancelledAt" TIMESTAMPTZ(3),
  CONSTRAINT "booking_cancellation_consistency" CHECK (("status" = 'CANCELLED') = ("cancelledAt" IS NOT NULL))
);
CREATE UNIQUE INDEX "one_confirmed_booking_per_slot" ON "Booking" ("slotId") WHERE "status" = 'CONFIRMED';
CREATE INDEX "Slot_providerId_startsAt_idx" ON "Slot"("providerId", "startsAt");
CREATE INDEX "Slot_status_startsAt_idx" ON "Slot"("status", "startsAt");
CREATE INDEX "Booking_customerId_createdAt_idx" ON "Booking"("customerId", "createdAt");
CREATE INDEX "Booking_slotId_status_idx" ON "Booking"("slotId", "status");
