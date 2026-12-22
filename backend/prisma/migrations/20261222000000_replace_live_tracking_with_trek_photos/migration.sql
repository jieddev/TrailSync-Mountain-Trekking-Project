-- Live GPS tracking is retired: the coordinator no longer follows groups on a
-- map, so the recorded guide positions are deleted. Instead the guide takes
-- photos during the trek, each with when and where (its GPS fix) it was taken,
-- and uploads them once the trek is completed.
-- DropForeignKey
ALTER TABLE "guide_locations" DROP CONSTRAINT "guide_locations_bookingId_fkey";

-- DropForeignKey
ALTER TABLE "guide_locations" DROP CONSTRAINT "guide_locations_guideId_fkey";

-- DropTable
DROP TABLE "guide_locations";

-- CreateTable
CREATE TABLE "trek_photos" (
    "id" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "takenAt" TIMESTAMP(3) NOT NULL,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "accuracyM" DOUBLE PRECISION,
    "distanceFromStartM" DOUBLE PRECISION,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "trek_photos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "trek_photo_files" (
    "photoId" TEXT NOT NULL,
    "data" BYTEA NOT NULL,

    CONSTRAINT "trek_photo_files_pkey" PRIMARY KEY ("photoId")
);

-- CreateIndex
CREATE INDEX "trek_photos_bookingId_takenAt_idx" ON "trek_photos"("bookingId", "takenAt");

-- CreateIndex
CREATE UNIQUE INDEX "trek_photos_bookingId_clientId_key" ON "trek_photos"("bookingId", "clientId");

-- AddForeignKey
ALTER TABLE "trek_photos" ADD CONSTRAINT "trek_photos_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "bookings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trek_photo_files" ADD CONSTRAINT "trek_photo_files_photoId_fkey" FOREIGN KEY ("photoId") REFERENCES "trek_photos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

