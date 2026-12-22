-- Closures can be for maintenance or another reason, not only weather. Existing
-- closures become OTHER: their cause is only in the free-text reason.
-- CreateEnum
CREATE TYPE "TrailRestrictionType" AS ENUM ('WEATHER', 'MAINTENANCE', 'OTHER');

-- AlterTable
ALTER TABLE "trail_restrictions" ADD COLUMN     "type" "TrailRestrictionType" NOT NULL DEFAULT 'OTHER';

