import { Router, type Request } from "express";

import { fail } from "../lib/http-errors.js";
import { prisma } from "../lib/prisma.js";
import { asObject } from "../lib/validation.js";
import { requireFirebaseAuth } from "../middleware/require-firebase-auth.js";
import { requireRole, type RoleRequest } from "../middleware/require-role.js";

// A hiker's own 1–5 star ratings of trails they completed (API_CONTRACT_V1.md §15).
export const trailRatingsRouter = Router();
trailRatingsRouter.use(requireFirebaseAuth, requireRole("HIKER"));

const ratingSelect = { trailId: true, stars: true, createdAt: true, updatedAt: true } as const;

const hikerId = (request: Request) => (request as RoleRequest).profile!.id;

function validStars(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 5;
}

trailRatingsRouter.get("/me", async (request, response) => {
  try {
    const items = await prisma.trailRating.findMany({
      where: { userId: hikerId(request) },
      select: ratingSelect,
      orderBy: { updatedAt: "desc" },
    });
    return response.status(200).json({ items });
  } catch (error) {
    request.log?.error({ requestId: request.id, err: error }, "Trail rating list failed");
    return fail(response, 500, "INTERNAL_SERVER_ERROR", "Could not retrieve your trail ratings.");
  }
});

// Rates a trail, or changes the hiker's earlier rating of it.
trailRatingsRouter.put("/me/:trailId", async (request, response) => {
  const { stars } = asObject(request.body);
  if (!validStars(stars)) {
    return fail(response, 422, "VALIDATION_ERROR", "Review the rating and try again.", [
      { field: "stars", code: "INVALID", message: "Choose from 1 to 5 stars." },
    ]);
  }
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
    // Saving the same stars is not a change, so the rating keeps its date.
    const current = await prisma.trailRating.findUnique({ where, select: ratingSelect });
    if (current?.stars === stars) return response.status(200).json(current);

    const rating = await prisma.trailRating.upsert({
      where,
      create: { userId, trailId, stars },
      update: { stars },
      select: ratingSelect,
    });
    return response.status(200).json(rating);
  } catch (error) {
    request.log?.error({ requestId: request.id, err: error }, "Trail rating failed");
    return fail(response, 500, "INTERNAL_SERVER_ERROR", "Could not save your rating.");
  }
});
