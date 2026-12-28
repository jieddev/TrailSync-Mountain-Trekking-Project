import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./lib/firebase-admin.js", () => ({ firebaseAuth: { verifyIdToken: vi.fn() } }));
vi.mock("./lib/prisma.js", () => ({
  prisma: {
    user: { findUnique: vi.fn(), findUniqueOrThrow: vi.fn() },
    booking: { findFirst: vi.fn() },
    trailRating: { findMany: vi.fn(), findUnique: vi.fn(), upsert: vi.fn() },
  },
}));

import { app } from "./app.js";
import { firebaseAuth } from "./lib/firebase-admin.js";
import { prisma } from "./lib/prisma.js";

const userLookup = vi.mocked(prisma.user.findUnique);
const completedTrek = vi.mocked(prisma.booking.findFirst);
const ratings = vi.mocked(prisma.trailRating.findMany);
const existingRating = vi.mocked(prisma.trailRating.findUnique);
const upsert = vi.mocked(prisma.trailRating.upsert);

const hiker = { id: "hiker-1", fullName: "Ana Santos", role: "HIKER" };
const path = "/api/v1/trail-ratings/me";
const stored = { trailId: "trl_sulfatara", stars: 4, comment: null, hiddenAt: null, createdAt: "2026-12-01T00:00:00.000Z", updatedAt: "2026-12-01T00:00:00.000Z" };
// As sent to the hiker.
const saved = { trailId: "trl_sulfatara", stars: 4, comment: null, commentHidden: false, createdAt: "2026-12-01T00:00:00.000Z", updatedAt: "2026-12-01T00:00:00.000Z" };
const rate = (body: object) => request(app).put(`${path}/trl_sulfatara`).set("Authorization", "Bearer token").send(body);

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(firebaseAuth.verifyIdToken).mockResolvedValue({ uid: "verified-uid" } as never);
  userLookup.mockResolvedValue(hiker as never);
  completedTrek.mockResolvedValue({ id: "booking-1" } as never);
  existingRating.mockResolvedValue(null as never);
  upsert.mockResolvedValue(stored as never);
  vi.mocked(prisma.user.findUniqueOrThrow).mockResolvedValue({ fullName: "Ana Santos", firstName: null, lastName: null } as never);
});

describe("Hiker trail ratings", () => {
  it("is only for signed-in hikers", async () => {
    expect((await request(app).get(path)).status).toBe(401);
    expect((await request(app).put(`${path}/trl_sulfatara`).send({ stars: 4 })).status).toBe(401);
    for (const role of ["COORDINATOR", "GUIDE"]) {
      userLookup.mockResolvedValue({ ...hiker, role } as never);
      expect((await rate({ stars: 4 })).status).toBe(403);
    }
    expect(upsert).not.toHaveBeenCalled();
  });

  it("lists only the hiker's own ratings", async () => {
    ratings.mockResolvedValue([stored] as never);
    const response = await request(app).get(path).set("Authorization", "Bearer token");
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ reviewerName: "Ana S.", items: [saved] });
    expect(ratings).toHaveBeenCalledWith(expect.objectContaining({ where: { userId: "hiker-1" } }));
  });

  it.each([0, 6, 4.5, "5", null, undefined])("rejects %s stars", async (stars) => {
    const response = await rate({ stars });
    expect(response.status).toBe(422);
    expect(response.body.error).toMatchObject({ code: "VALIDATION_ERROR", details: [{ field: "stars" }] });
    expect(upsert).not.toHaveBeenCalled();
  });

  it("refuses a trail the hiker has not completed", async () => {
    completedTrek.mockResolvedValue(null as never);
    const response = await rate({ stars: 5 });
    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("TREK_NOT_COMPLETED");
    expect(upsert).not.toHaveBeenCalled();
  });

  it("counts only the hiker's own completed treks they were not absent from", async () => {
    await rate({ stars: 5 });
    expect(completedTrek).toHaveBeenCalledWith(expect.objectContaining({
      where: {
        ownerId: "hiker-1",
        trailId: "trl_sulfatara",
        status: "COMPLETED",
        participants: { none: { kind: "BOOKING_OWNER", attendance: "ABSENT" } },
      },
    }));
  });

  it("saves one rating per hiker and trail, replacing the stars of an earlier one", async () => {
    existingRating.mockResolvedValue({ ...stored, stars: 2 } as never);
    const response = await rate({ stars: 4 });
    expect(response.status).toBe(200);
    expect(response.body).toEqual(saved);
    expect(upsert).toHaveBeenCalledWith(expect.objectContaining({
      where: { userId_trailId: { userId: "hiker-1", trailId: "trl_sulfatara" } },
      create: { userId: "hiker-1", trailId: "trl_sulfatara", stars: 4, updatedAt: expect.any(Date) },
      update: { stars: 4, updatedAt: expect.any(Date) },
    }));
  });

  it("leaves the rating and its date alone when the stars are the same", async () => {
    existingRating.mockResolvedValue(stored as never);
    const response = await rate({ stars: 4 });
    expect(response.status).toBe(200);
    expect(response.body).toEqual(saved);
    expect(upsert).not.toHaveBeenCalled();
  });

  it("saves a trimmed review with a first rating", async () => {
    upsert.mockResolvedValue({ ...stored, comment: "Great view" } as never);
    const response = await rate({ stars: 4, comment: "  Great view \n" });
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ ...saved, comment: "Great view" });
    expect(upsert).toHaveBeenCalledWith(expect.objectContaining({
      create: expect.objectContaining({ stars: 4, comment: "Great view", commentedAt: expect.any(Date) }),
    }));
  });

  it("changes only the review, so the stars keep their date in analytics", async () => {
    existingRating.mockResolvedValue({ ...stored, comment: "Old" } as never);
    await rate({ stars: 4, comment: "New" });
    expect(upsert.mock.calls[0][0].update).toEqual({ comment: "New", commentedAt: expect.any(Date) });
  });

  it.each([null, "", "   "])("removes the review when the comment is %j", async (comment) => {
    existingRating.mockResolvedValue({ ...stored, comment: "Old" } as never);
    await rate({ stars: 4, comment });
    expect(upsert.mock.calls[0][0].update).toEqual({ comment: null, commentedAt: null });
  });

  it("keeps the review when only stars are sent, as an older web app does", async () => {
    existingRating.mockResolvedValue({ ...stored, comment: "Old" } as never);
    await rate({ stars: 2 });
    expect(upsert.mock.calls[0][0].update).toEqual({ stars: 2, updatedAt: expect.any(Date) });
  });

  it("keeps a hidden review hidden when it is rewritten, and tells the hiker", async () => {
    const hidden = { ...stored, comment: "Old", hiddenAt: "2026-12-02T00:00:00.000Z" };
    existingRating.mockResolvedValue(hidden as never);
    upsert.mockResolvedValue({ ...hidden, comment: "New" } as never);
    const response = await rate({ stars: 4, comment: "New" });
    expect(upsert.mock.calls[0][0].update).not.toHaveProperty("hiddenAt");
    expect(response.body).toEqual({ ...saved, comment: "New", commentHidden: true });
  });

  it("accepts 500 characters and rejects longer or non-text reviews", async () => {
    expect((await rate({ stars: 4, comment: "a".repeat(500) })).status).toBe(200);
    upsert.mockClear();
    for (const [comment, code] of [["a".repeat(501), "TOO_LONG"], [5, "INVALID_TYPE"]]) {
      const response = await rate({ stars: 4, comment });
      expect(response.status).toBe(422);
      expect(response.body.error.details).toEqual([expect.objectContaining({ field: "comment", code })]);
    }
    expect(upsert).not.toHaveBeenCalled();
  });

  it("answers 500 when saving fails", async () => {
    upsert.mockRejectedValue(new Error("db down"));
    const response = await rate({ stars: 4 });
    expect(response.status).toBe(500);
    expect(response.body.error.code).toBe("INTERNAL_SERVER_ERROR");
  });
});
