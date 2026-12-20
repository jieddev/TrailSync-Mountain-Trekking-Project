-- Alto Peak is a new approved trail. Fees are the same as the other trails.
INSERT INTO "trails" ("id", "slug", "name", "description", "packagePrice", "garbageFee", "environmentalFee", "entranceFeePerPerson", "isActive", "updatedAt")
VALUES ('trl_alto_peak', 'alto-peak', 'Alto Peak', 'The highest peak in Eastern Visayas, offering scenic mountain views and an exciting hiking experience.', 1000, 20, 30, 50, true, CURRENT_TIMESTAMP);

-- Lake Janagdan was retired on 2026-10-17 and is approved again. The same row is
-- reopened, so its earlier bookings stay linked and keep the price they were made at.
UPDATE "trails"
SET "description" = 'A peaceful crater lake surrounded by lush greenery, perfect for nature lovers and adventure seekers.',
    "packagePrice" = 800, "garbageFee" = 20, "environmentalFee" = 30, "entranceFeePerPerson" = 50,
    "isActive" = true, "updatedAt" = CURRENT_TIMESTAMP
WHERE "id" = 'trl_lake_janagdan';
