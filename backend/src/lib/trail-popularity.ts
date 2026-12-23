import type { PrismaClient } from "@prisma/client";

// A trail needs this many bookings before it is called popular, so one or two
// early bookings don't decide it.
export const MIN_POPULAR_BOOKINGS = 3;

type BookingReader = Pick<PrismaClient, "booking">;

// Rank per trail id (1 = most booked) of the active trails, by bookings that were
// not cancelled. Trails below the minimum have no rank. Ties are ordered by id.
export async function popularityRanks(db: BookingReader): Promise<Map<string, number>> {
  const groups = await db.booking.groupBy({
    by: ["trailId"],
    where: { status: { not: "CANCELLED" }, trail: { isActive: true } },
    _count: { _all: true },
  });
  const ranked = groups
    .filter((group) => group._count._all >= MIN_POPULAR_BOOKINGS)
    .sort((a, b) => b._count._all - a._count._all || a.trailId.localeCompare(b.trailId));
  return new Map(ranked.map((group, index) => [group.trailId, index + 1]));
}
