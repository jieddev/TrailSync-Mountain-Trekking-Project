import { Router } from "express";
import type { Prisma } from "@prisma/client";

import { fail } from "../lib/http-errors.js";
import { prisma } from "../lib/prisma.js";
import { requireFirebaseAuth } from "../middleware/require-firebase-auth.js";
import { requireRole } from "../middleware/require-role.js";

export const coordinatorLiveTreksRouter = Router();
coordinatorLiveTreksRouter.use(requireFirebaseAuth, requireRole("COORDINATOR"));

const trekSelect = {
  id: true,
  trekStartedAt: true,
  trail: { select: { id: true, slug: true, name: true } },
  guide: { select: { id: true, user: { select: { fullName: true } } } },
  _count: { select: { participants: true } },
} satisfies Prisma.BookingSelect;

type TrekRecord = Prisma.BookingGetPayload<{ select: typeof trekSelect }>;

export function trekOnTrailResponse(booking: TrekRecord) {
  return {
    bookingId: booking.id,
    trail: booking.trail,
    guide: booking.guide ? { id: booking.guide.id, fullName: booking.guide.user.fullName } : null,
    trekStartedAt: booking.trekStartedAt?.toISOString() ?? null,
    participantCount: booking._count.participants,
  };
}

// The groups on the trail now: every started trek, longest on the trail first
// (API_CONTRACT_V1.md §11). Guides' positions are not tracked.
coordinatorLiveTreksRouter.get("/", async (request, response) => {
  try {
    const bookings = await prisma.booking.findMany({
      where: { status: "IN_PROGRESS" },
      select: trekSelect,
      orderBy: { trekStartedAt: "asc" },
    });
    return response.status(200).json({ items: bookings.map(trekOnTrailResponse) });
  } catch (error) {
    request.log?.error({ requestId: request.id, err: error }, "Coordinator live trek list failed");
    return fail(response, 500, "INTERNAL_SERVER_ERROR", "Could not retrieve the treks on the trail.");
  }
});
