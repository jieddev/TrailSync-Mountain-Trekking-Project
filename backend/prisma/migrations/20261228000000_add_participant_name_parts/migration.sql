-- Name parts of booked participants, as at sign-up. "name" stays the full name shown everywhere.
-- Existing participants and walk-ins keep only "name".
ALTER TABLE "booking_participants"
  ADD COLUMN "firstName" TEXT,
  ADD COLUMN "middleName" TEXT,
  ADD COLUMN "lastName" TEXT,
  ADD COLUMN "suffix" TEXT;
