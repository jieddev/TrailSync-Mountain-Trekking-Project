import type { Prisma } from "@prisma/client";
import { Router, type Request } from "express";

import { fail, type ErrorDetail } from "../lib/http-errors.js";
import { prisma } from "../lib/prisma.js";
import { MAX_COMMENT_LENGTH, reviewerName, reviewerSelect } from "../lib/trail-reviews.js";
import { asObject } from "../lib/validation.js";
import { requireFirebaseAuth } from "../middleware/require-firebase-auth.js";
import { requireRole, type RoleRequest } from "../middleware/require-role.js";

// A hiker's own stars and reviews of trails they completed (API_CONTRACT_V1.md §15).
export const trailRatingsRouter = Router();
trailRatingsRouter.use(requireFirebaseAuth, requireRole("HIKER"));

const ratingSelect = { trailId: true, stars: true, comment: true, hiddenAt: true, createdAt: true, updatedAt: true } as const;

type OwnRating = Prisma.TrailRatingGetPayload<{ select: typeof ratingSelect }>;

// The hiker is told when a coordinator hid their comment.
function ratingResponse({ hiddenAt, ...rating }: OwnRating) {
  return { ...rating, commentHidden: rating.comment !== null && hiddenAt !== null };
}

const hikerId = (request: Request) => (request as RoleRequest).profile!.id;

function validStars(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 5;
}

// reviewerName is how the public would see the hiker on a written review.
trailRatingsRouter.get("/me", async (request, response) => {
  try {
    const [items, reviewer] = await Promise.all([
      prisma.trailRating.findMany({
        where: { userId: hikerId(request) },
        select: ratingSelect,
        orderBy: { updatedAt: "desc" },
      }),
      prisma.user.findUniqueOrThrow({ where: { id: hikerId(request) }, select: reviewerSelect }),
    ]);
    return response.status(200).json({ reviewerName: reviewerName(reviewer), items: items.map(ratingResponse) });
  } catch (error) {
    request.log?.error({ requestId: request.id, err: error }, "Trail rating list failed");
    return fail(response, 500, "INTERNAL_SERVER_ERROR", "Could not retrieve your trail ratings.");
  }
});

function ratingErrors({ stars, comment }: Record<string, unknown>) {
  const details: ErrorDetail[] = [];
  if (!validStars(stars)) details.push({ field: "stars", code: "INVALID", message: "Choose from 1 to 5 stars." });
  if (comment !== undefined && comment !== null && typeof comment !== "string") {
    details.push({ field: "comment", code: "INVALID_TYPE", message: "The review must be text." });
  } else if (typeof comment === "string" && comment.trim().length > MAX_COMMENT_LENGTH) {
    details.push({ field: "comment", code: "TOO_LONG", message: `Use at most ${MAX_COMMENT_LENGTH} characters.` });
  }
  return details;
}

// Rates a trail, or changes the hiker's earlier rating of it. Leaving comment
// out keeps the current one; null or blank removes it.
trailRatingsRouter.put("/me/:trailId", async (request, response) => {
  const body = asObject(request.body);
  const details = ratingErrors(body);
  if (details.length) return fail(response, 422, "VALIDATION_ERROR", "Review the rating and try again.", details);
  const stars = body.stars as number;
  const sentComment = body.comment as string | null | undefined;
  const userId = hikerId(request);
  const { trailId } = request.params;
  try {
    // An owner marked absent did not go, the same rule used for certificates.
    const trek = await prisma.booking.findFirst({
      where: {
        ownerId: userId,
        trailId,
        status: "COMPLETED",
        participants: { none: { kind: "BOOKING_OWNER", attendance: "ABSENT" } },
      },
      select: { id: true },
    });
    if (!trek) return fail(response, 409, "TREK_NOT_COMPLETED", "You can rate a trail after completing a trek on it.");

    const where = { userId_trailId: { userId, trailId } };
    const current = await prisma.trailRating.findUnique({ where, select: ratingSelect });
    const currentComment = current?.comment ?? null;
    const comment = sentComment === undefined ? currentComment : sentComment?.trim() || null;

    // The stars and the comment each keep their date until they change.
    const now = new Date();
    const starsChange = current?.stars === stars ? {} : { stars, updatedAt: now };
    const commentChange = comment === currentComment ? {} : { comment, commentedAt: comment && now };
    const update = { ...starsChange, ...commentChange };
    if (current && !Object.keys(update).length) return response.status(200).json(ratingResponse(current));

    const rating = await prisma.trailRating.upsert({
      where,
      create: { userId, trailId, stars, updatedAt: now, ...commentChange },
      update,
      select: ratingSelect,
    });
    return response.status(200).json(ratingResponse(rating));
  } catch (error) {
    request.log?.error({ requestId: request.id, err: error }, "Trail rating failed");
    return fail(response, 500, "INTERNAL_SERVER_ERROR", "Could not save your rating.");
  }
});
