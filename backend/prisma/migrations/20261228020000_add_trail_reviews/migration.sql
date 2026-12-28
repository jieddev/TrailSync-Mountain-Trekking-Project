-- Hikers can write a review with their stars, and coordinators can hide it.
-- Existing ratings keep their stars and have no comment.
-- AlterTable
ALTER TABLE "trail_ratings" ADD COLUMN     "comment" TEXT,
ADD COLUMN     "commentedAt" TIMESTAMP(3),
ADD COLUMN     "hiddenAt" TIMESTAMP(3),
ADD COLUMN     "hiddenById" TEXT;

-- AddForeignKey
ALTER TABLE "trail_ratings" ADD CONSTRAINT "trail_ratings_hiddenById_fkey" FOREIGN KEY ("hiddenById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
