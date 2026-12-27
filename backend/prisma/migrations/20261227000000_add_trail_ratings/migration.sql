-- Hikers rate the trails they completed: one rating per hiker and trail.
-- CreateTable
CREATE TABLE "trail_ratings" (
    "id" TEXT NOT NULL,
    "trailId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "stars" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "trail_ratings_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "trail_ratings_stars_check" CHECK ("stars" BETWEEN 1 AND 5)
);

-- CreateIndex
CREATE UNIQUE INDEX "trail_ratings_userId_trailId_key" ON "trail_ratings"("userId", "trailId");

-- CreateIndex
CREATE INDEX "trail_ratings_trailId_idx" ON "trail_ratings"("trailId");

-- CreateIndex
CREATE INDEX "trail_ratings_updatedAt_idx" ON "trail_ratings"("updatedAt");

-- AddForeignKey
ALTER TABLE "trail_ratings" ADD CONSTRAINT "trail_ratings_trailId_fkey" FOREIGN KEY ("trailId") REFERENCES "trails"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trail_ratings" ADD CONSTRAINT "trail_ratings_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
