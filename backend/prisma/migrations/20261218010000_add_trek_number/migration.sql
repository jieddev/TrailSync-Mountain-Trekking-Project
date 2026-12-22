-- Every completed trek gets a unique, readable number such as TRK-2026-0001.
-- AlterTable
ALTER TABLE "bookings" ADD COLUMN     "trekNumber" TEXT;

-- CreateTable
CREATE TABLE "trek_number_counters" (
    "year" INTEGER NOT NULL,
    "lastNumber" INTEGER NOT NULL,

    CONSTRAINT "trek_number_counters_pkey" PRIMARY KEY ("year")
);

-- Number the treks already completed, in the order they were completed. The
-- year is the Asia/Manila one; timestamps are stored in UTC.
WITH "completed" AS (
    SELECT "id",
           COALESCE("completedAt", "updatedAt") AS "at",
           EXTRACT(YEAR FROM COALESCE("completedAt", "updatedAt") AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Manila')::INTEGER AS "year"
    FROM "bookings"
    WHERE "status" = 'COMPLETED'
), "numbered" AS (
    SELECT "id", "year", ROW_NUMBER() OVER (PARTITION BY "year" ORDER BY "at", "id") AS "n"
    FROM "completed"
)
UPDATE "bookings"
SET "trekNumber" = 'TRK-' || "numbered"."year" || '-' || LPAD("numbered"."n"::TEXT, GREATEST(4, LENGTH("numbered"."n"::TEXT)), '0')
FROM "numbered"
WHERE "bookings"."id" = "numbered"."id";

-- New treks continue after the numbers given above.
INSERT INTO "trek_number_counters" ("year", "lastNumber")
SELECT SPLIT_PART("trekNumber", '-', 2)::INTEGER, MAX(SPLIT_PART("trekNumber", '-', 3)::INTEGER)
FROM "bookings"
WHERE "trekNumber" IS NOT NULL
GROUP BY 1;

-- CreateIndex
CREATE UNIQUE INDEX "bookings_trekNumber_key" ON "bookings"("trekNumber");
