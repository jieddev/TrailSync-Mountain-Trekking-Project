import type { Prisma, PrismaClient } from "@prisma/client";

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
};

// What the public sees of each active trail's ratings. Below the minimum only the
// count is given. Rank 1 is the best
// rated, by the exact average; ties go to the trail with more ratings, then by id.
export async function trailRatings(db: RatingReader): Promise<(trailId: string) => TrailRatingSummary> {
  const rows = await starCounts(db, { trail: { isActive: true } });
  const byTrail = new Map<string, StarCountRow[]>();
  for (const row of rows) byTrail.set(row.trailId, [...(byTrail.get(row.trailId) ?? []), row]);

  const ranked = [...byTrail]
    .map(([trailId, own]) => ({ trailId, average: exactAverage(own) ?? 0, count: countRatings(own) }))
    .filter((trail) => trail.count >= MIN_PUBLIC_RATINGS)
    .sort((a, b) => b.average - a.average || b.count - a.count || a.trailId.localeCompare(b.trailId));
  const ranks = new Map(ranked.map((trail, index) => [trail.trailId, index + 1]));

  return (trailId) => {
    const summary = summarizeRatings(byTrail.get(trailId) ?? []);
    if (summary.count < MIN_PUBLIC_RATINGS) return { average: null, count: summary.count, byStars: null, rank: null };
    return { ...summary, rank: ranks.get(trailId) ?? null };
  };
}
