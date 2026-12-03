-- Short public descriptions shown on the trail pages.
UPDATE "trails"
SET "description" = 'Explore lush mountain trails and enjoy breathtaking views of a misty green valley.', "updatedAt" = CURRENT_TIMESTAMP
WHERE "id" = 'trl_sulfatara' AND "description" IS NULL;

UPDATE "trails"
SET "description" = 'Experience a rewarding mountain trek with stunning sunrise views and a sea of clouds.', "updatedAt" = CURRENT_TIMESTAMP
WHERE "id" = 'trl_mt_malingatong' AND "description" IS NULL;
