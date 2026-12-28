import { Router } from "express";
import { earliestBookingDate } from "../lib/booking-window.js";
import { guidesOnDuty } from "../lib/guide-queue.js";
import { fail } from "../lib/http-errors.js";
import { manilaToday } from "../lib/manila-date.js";
import { CURRENCY, DOWNPAYMENT_PERCENT, MAX_PARTICIPANTS, pricingFor } from "../lib/package-policy.js";
import { paymentMethod } from "../lib/payment-config.js";
import { prisma } from "../lib/prisma.js";
import { popularityRanks } from "../lib/trail-popularity.js";
import { trailRatings, type TrailRatingSummary } from "../lib/trail-ratings.js";
import { publicRestrictionResponse } from "../lib/trail-restrictions.js";
import { newestReviewFirst, publicReview, publicReviewResponse, publicReviewSelect } from "../lib/trail-reviews.js";

type TrailRecord = {
  id: string; slug: string; name: string; description: string | null;
  packagePrice: number; guideCount: number; garbageFee: number; environmentalFee: number; entranceFeePerPerson: number;
};

const trailSelect = { id: true, slug: true, name: true, description: true, packagePrice: true, guideCount: true, garbageFee: true, environmentalFee: true, entranceFeePerPerson: true } as const;

// guidesOnDuty is false while no guide is on duty; new bookings are refused then.
// popularityRank is null until the trail has enough bookings to be ranked.
// rating is separate from popularity: the stars of hikers who completed the trail.
// earliestBookingDate is tomorrow in Manila (today with ALLOW_SAME_DAY_BOOKING in development).
function trailResponse(trail: TrailRecord, onDuty: boolean, ranks: Map<string, number>, rating: TrailRatingSummary) {
  // The entrance fee depends on group size, so catalog amounts quote one hiker.
  const quote = pricingFor(trail, 1);
  return {
    id: trail.id,
    slug: trail.slug,
    name: trail.name,
    description: trail.description,
    guidesOnDuty: onDuty,
    popularityRank: ranks.get(trail.id) ?? null,
    rating,
    earliestBookingDate: earliestBookingDate(),
    package: { price: { amount: trail.packagePrice, currency: CURRENCY }, maximumParticipants: MAX_PARTICIPANTS, guideCount: trail.guideCount },
    fees: { garbage: trail.garbageFee, environmental: trail.environmentalFee, entrancePerPerson: trail.entranceFeePerPerson },
    paymentRequirement: {
      downpaymentPercent: DOWNPAYMENT_PERCENT, amount: quote.downpaymentAmount, currency: CURRENCY,
      fullAmount: quote.totalAmount, method: paymentMethod(),
    },
  };
}

export const trailsRouter = Router();

trailsRouter.get("/", async (request, response) => {
  try {
    const [trails, onDuty, ranks, ratingOf] = await Promise.all([
      prisma.trail.findMany({ where: { isActive: true }, select: trailSelect, orderBy: { name: "asc" } }),
      guidesOnDuty(prisma),
      popularityRanks(prisma),
      trailRatings(prisma),
    ]);
    return response.status(200).json({ items: trails.map((trail) => trailResponse(trail, onDuty, ranks, ratingOf(trail.id))) });
  } catch (error) {
    request.log?.error({ requestId: request.id, err: error }, "Trail list failed");
    return fail(response, 500, "INTERNAL_SERVER_ERROR", "Could not retrieve trails.");
  }
});

trailsRouter.get("/:trailId", async (request, response) => {
  try {
    const trail = await prisma.trail.findFirst({ where: { id: request.params.trailId, isActive: true }, select: trailSelect });
    if (!trail) return fail(response, 404, "TRAIL_NOT_FOUND", "Trail was not found.");
    const [onDuty, ranks, ratingOf] = await Promise.all([guidesOnDuty(prisma), popularityRanks(prisma), trailRatings(prisma)]);
    return response.status(200).json(trailResponse(trail, onDuty, ranks, ratingOf(trail.id)));
  } catch (error) {
    request.log?.error({ requestId: request.id, err: error }, "Trail lookup failed");
    return fail(response, 500, "INTERNAL_SERVER_ERROR", "Could not retrieve trail.");
  }
});

// Closures that apply today or later, soonest first, so hikers can avoid them.
trailsRouter.get("/:trailId/restrictions", async (request, response) => {
  const today = manilaToday();
  try {
    const trail = await prisma.trail.findFirst({ where: { id: request.params.trailId, isActive: true }, select: { id: true } });
    if (!trail) return fail(response, 404, "TRAIL_NOT_FOUND", "Trail was not found.");
    const restrictions = await prisma.trailRestriction.findMany({
      where: { trailId: trail.id, liftedAt: null, endDate: { gte: today } },
      orderBy: [{ startDate: "asc" }, { createdAt: "asc" }],
    });
    return response.status(200).json({ items: restrictions.map((restriction) => publicRestrictionResponse(restriction, today)) });
  } catch (error) {
    request.log?.error({ requestId: request.id, err: error }, "Trail restriction list failed");
    return fail(response, 500, "INTERNAL_SERVER_ERROR", "Could not retrieve trail restrictions.");
  }
});

// Written reviews of a trail, newest first.
trailsRouter.get("/:trailId/reviews", async (request, response) => {
  try {
    const trail = await prisma.trail.findFirst({ where: { id: request.params.trailId, isActive: true }, select: { id: true } });
    if (!trail) return fail(response, 404, "TRAIL_NOT_FOUND", "Trail was not found.");
    const reviews = await prisma.trailRating.findMany({
      where: { ...publicReview, trailId: trail.id },
      select: publicReviewSelect,
      orderBy: newestReviewFirst,
    });
    return response.status(200).json({ items: reviews.map(publicReviewResponse) });
  } catch (error) {
    request.log?.error({ requestId: request.id, err: error }, "Trail review list failed");
    return fail(response, 500, "INTERNAL_SERVER_ERROR", "Could not retrieve trail reviews.");
  }
});
