import type { Prisma } from "@prisma/client";
import { Router, type Request, type Response } from "express";

import { fail } from "../lib/http-errors.js";
import { prisma } from "../lib/prisma.js";
import { newestReviewFirst, publicReviewResponse, publicReviewSelect, writtenReview } from "../lib/trail-reviews.js";
import { requireFirebaseAuth } from "../middleware/require-firebase-auth.js";
import { requireRole, type RoleRequest } from "../middleware/require-role.js";

const reviewSelect = {
  ...publicReviewSelect,
  trail: { select: { id: true, name: true } },
  hiddenAt: true,
  hiddenBy: { select: { id: true, fullName: true } },
} satisfies Prisma.TrailRatingSelect;

function reviewResponse(review: Prisma.TrailRatingGetPayload<{ select: typeof reviewSelect }>) {
  return { ...publicReviewResponse(review), trail: review.trail, hiddenAt: review.hiddenAt, hiddenBy: review.hiddenBy };
}

export const coordinatorTrailReviewsRouter = Router();
coordinatorTrailReviewsRouter.use(requireFirebaseAuth, requireRole("COORDINATOR"));

// Newest first, hidden ones included. Reviewers appear as the public sees them.
coordinatorTrailReviewsRouter.get("/", async (request, response) => {
  try {
    const reviews = await prisma.trailRating.findMany({ where: writtenReview, select: reviewSelect, orderBy: newestReviewFirst });
    return response.status(200).json({ items: reviews.map(reviewResponse) });
  } catch (error) {
    request.log?.error({ requestId: request.id, err: error }, "Coordinator trail review list failed");
    return fail(response, 500, "INTERNAL_SERVER_ERROR", "Could not retrieve trail reviews.");
  }
});

// Hides or restores a comment; its stars always count. Repeating it changes
// nothing, so the first coordinator to hide a review stays on record.
async function setHidden(request: Request<{ reviewId: string }>, response: Response, hide: boolean) {
  const { reviewId } = request.params;
  try {
    const { count } = await prisma.trailRating.updateMany({
      where: { ...writtenReview, id: reviewId, hiddenAt: hide ? null : { not: null } },
      data: hide ? { hiddenAt: new Date(), hiddenById: (request as RoleRequest).profile!.id } : { hiddenAt: null, hiddenById: null },
    });
    const review = await prisma.trailRating.findFirst({ where: { ...writtenReview, id: reviewId }, select: reviewSelect });
    if (!review) return fail(response, 404, "REVIEW_NOT_FOUND", "Trail review was not found.");
    if (count) request.log?.info({ requestId: request.id, reviewId }, hide ? "Trail review hidden" : "Trail review restored");
    return response.status(200).json(reviewResponse(review));
  } catch (error) {
    request.log?.error({ requestId: request.id, err: error }, "Trail review change failed");
    return fail(response, 500, "INTERNAL_SERVER_ERROR", "Could not change the trail review.");
  }
}

coordinatorTrailReviewsRouter.post("/:reviewId/hide", (request, response) => setHidden(request, response, true));
coordinatorTrailReviewsRouter.post("/:reviewId/restore", (request, response) => setHidden(request, response, false));
