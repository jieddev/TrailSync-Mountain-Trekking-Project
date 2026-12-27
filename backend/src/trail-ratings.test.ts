import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./lib/firebase-admin.js", () => ({ firebaseAuth: { verifyIdToken: vi.fn() } }));
vi.mock("./lib/prisma.js", () => ({
  prisma: {
    user: { findUnique: vi.fn() },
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
const saved = { trailId: "trl_sulfatara", stars: 4, createdAt: "2026-12-01T00:00:00.000Z", updatedAt: "2026-12-01T00:00:00.000Z" };
const rate = (body: object) => request(app).put(`${path}/trl_sulfatara`).set("Authorization", "Bearer token").send(body);

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(firebaseAuth.verifyIdToken).mockResolvedValue({ uid: "verified-uid" } as never);
  userLookup.mockResolvedValue(hiker as never);
  completedTrek.mockResolvedValue({ id: "booking-1" } as never);
  existingRating.mockResolvedValue(null as never);
  upsert.mockResolvedValue(saved as never);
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
    ratings.mockResolvedValue([saved] as never);
    const response = await request(app).get(path).set("Authorization", "Bearer token");
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ items: [saved] });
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
    existingRating.mockResolvedValue({ ...saved, stars: 2 } as never);
    const response = await rate({ stars: 4 });
    expect(response.status).toBe(200);
    expect(response.body).toEqual(saved);
    expect(upsert).toHaveBeenCalledWith(expect.objectContaining({
      where: { userId_trailId: { userId: "hiker-1", trailId: "trl_sulfatara" } },
      create: { userId: "hiker-1", trailId: "trl_sulfatara", stars: 4 },
      update: { stars: 4 },
    }));
  });

  it("leaves the rating and its date alone when the stars are the same", async () => {
    existingRating.mockResolvedValue(saved as never);
    const response = await rate({ stars: 4 });
    expect(response.status).toBe(200);
    expect(response.body).toEqual(saved);
    expect(upsert).not.toHaveBeenCalled();
  });

  it("answers 500 when saving fails", async () => {
    upsert.mockRejectedValue(new Error("db down"));
    const response = await rate({ stars: 4 });
    expect(response.status).toBe(500);
    expect(response.body.error.code).toBe("INTERNAL_SERVER_ERROR");
  });
});
