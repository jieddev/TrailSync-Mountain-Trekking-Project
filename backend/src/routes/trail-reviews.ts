import { Router } from "express";

import { fail } from "../lib/http-errors.js";
import { prisma } from "../lib/prisma.js";
import { newestReviewFirst, publicReview, publicReviewResponse, publicReviewSelect } from "../lib/trail-reviews.js";

// How many reviews the home page shows.
const LATEST_COUNT = 2;

export const trailReviewsRouter = Router();

// The newest written reviews of any active trail.
trailReviewsRouter.get("/latest", async (request, response) => {
  try {
    const reviews = await prisma.trailRating.findMany({
      where: { ...publicReview, trail: { isActive: true } },
      select: { ...publicReviewSelect, trail: { select: { id: true, slug: true, name: true } } },
      orderBy: newestReviewFirst,
      take: LATEST_COUNT,
    });
    return response.status(200).json({ items: reviews.map((review) => ({ ...publicReviewResponse(review), trail: review.trail })) });
  } catch (error) {
    request.log?.error({ requestId: request.id, err: error }, "Latest trail review list failed");
    return fail(response, 500, "INTERNAL_SERVER_ERROR", "Could not retrieve trail reviews.");
  }
});
