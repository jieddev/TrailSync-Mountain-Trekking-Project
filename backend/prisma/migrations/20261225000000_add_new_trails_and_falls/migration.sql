-- How many guides a trail's package includes. Every existing trail has one.
ALTER TABLE "trails" ADD COLUMN "guideCount" INTEGER NOT NULL DEFAULT 1;

-- The ₱680 package ends at the view deck; the summit is its own trail below.
-- The slug and id stay the same, so links and bookings keep working.
UPDATE "trails"
SET "name" = 'Mt. Malingatong View Deck', "updatedAt" = CURRENT_TIMESTAMP
WHERE "id" = 'trl_mt_malingatong';

-- New trails and falls. Fees are the same as the other trails.
INSERT INTO "trails" ("id", "slug", "name", "description", "packagePrice", "guideCount", "garbageFee", "environmentalFee", "entranceFeePerPerson", "isActive", "updatedAt")
VALUES
  ('trl_malingatong_summit', 'malingatong-summit', 'Malingatong Summit', 'Go past the view deck to the upper summit, with open ridgelines and highland views.', 800, 1, 20, 30, 50, true, CURRENT_TIMESTAMP),
  ('trl_mt_aslum', 'mt-aslum', 'Mt. Aslum', 'A neighboring peak with breezy ridges and wide views across the Ormoc highlands.', 800, 1, 20, 30, 50, true, CURRENT_TIMESTAMP),
  ('trl_mag_aso_falls', 'mag-aso-falls', 'Mag-aso Falls', 'A shaded ravine trek to plunging falls framed by lush greenery and volcanic rock walls.', 1000, 2, 20, 30, 50, true, CURRENT_TIMESTAMP),
  ('trl_alindahaw_falls', 'alindahaw-falls', 'Alindahaw Falls', 'A tall, slender waterfall set against forested slopes and a rocky basin.', 800, 1, 20, 30, 50, true, CURRENT_TIMESTAMP),
  ('trl_kwaknit_falls', 'kwaknit-falls', 'Kwaknit Falls', 'A quiet, secluded waterfall with mossy boulders under a dense highland canopy.', 800, 1, 20, 30, 50, true, CURRENT_TIMESTAMP);
