import type { Prisma, PrismaClient } from "@prisma/client";

import { publicReview } from "./trail-reviews.js";

// The public sees a trail's stars and rank only from this many ratings, so one
// or two don't decide the top trail or show what a particular hiker gave.
export const MIN_PUBLIC_RATINGS = 3;

// How many hikers gave a trail this many stars.
export type StarCountRow = { trailId: string; stars: number; count: number };

type RatingReader = Pick<PrismaClient, "trailRating">;

export async function starCounts(db: RatingReader, where: Prisma.TrailRatingWhereInput): Promise<StarCountRow[]> {
  const groups = await db.trailRating.groupBy({ by: ["trailId", "stars"], where, _count: { _all: true } });
  return groups.map((group) => ({ trailId: group.trailId, stars: group.stars, count: group._count._all }));
}

// The exact average, or null without ratings.
function exactAverage(rows: StarCountRow[]) {
  const count = countRatings(rows);
  return count ? rows.reduce((sum, row) => sum + row.stars * row.count, 0) / count : null;
}

function countRatings(rows: StarCountRow[]) {
  return rows.reduce((sum, row) => sum + row.count, 0);
}

// The number of ratings and how they spread; the average is rounded to one decimal.
export function summarizeRatings(rows: StarCountRow[]) {
  const byStars: Record<string, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  for (const row of rows) byStars[row.stars] += row.count;
  const average = exactAverage(rows);
  return { average: average === null ? null : Math.round(average * 10) / 10, count: countRatings(rows), byStars };
}

export type TrailRatingSummary = {
  average: number | null;
  count: number;
  byStars: Record<string, number> | null;
  rank: number | null;
  // Written reviews the public can read.
  reviewCount: number;
};

// What the public sees of each active trail's ratings. Below the minimum only the
// counts are given. Rank 1 is the best rated, by the exact average; ties go to
// the trail with more ratings, then by id.
export async function trailRatings(db: RatingReader): Promise<(trailId: string) => TrailRatingSummary> {
  const [rows, reviews] = await Promise.all([
    starCounts(db, { trail: { isActive: true } }),
    db.trailRating.groupBy({ by: ["trailId"], where: { ...publicReview, trail: { isActive: true } }, _count: { _all: true } }),
  ]);
  const reviewCounts = new Map(reviews.map((group) => [group.trailId, group._count._all]));
  const byTrail = new Map<string, StarCountRow[]>();
  for (const row of rows) byTrail.set(row.trailId, [...(byTrail.get(row.trailId) ?? []), row]);

  const ranked = [...byTrail]
    .map(([trailId, own]) => ({ trailId, average: exactAverage(own) ?? 0, count: countRatings(own) }))
    .filter((trail) => trail.count >= MIN_PUBLIC_RATINGS)
    .sort((a, b) => b.average - a.average || b.count - a.count || a.trailId.localeCompare(b.trailId));
  const ranks = new Map(ranked.map((trail, index) => [trail.trailId, index + 1]));

  return (trailId) => {
    const summary = summarizeRatings(byTrail.get(trailId) ?? []);
    const reviewCount = reviewCounts.get(trailId) ?? 0;
    if (summary.count < MIN_PUBLIC_RATINGS) return { average: null, count: summary.count, byStars: null, rank: null, reviewCount };
    return { ...summary, rank: ranks.get(trailId) ?? null, reviewCount };
  };
}
