-- Sign-up asks for a birthdate (YYYY-MM-DD) instead of an age.
-- Existing accounts keep their saved "age"; new accounts have only "birthDate".
ALTER TABLE "users" ADD COLUMN "birthDate" TEXT;
