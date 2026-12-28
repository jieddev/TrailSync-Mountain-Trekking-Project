import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./lib/firebase-admin.js", () => ({ firebaseAuth: { verifyIdToken: vi.fn() } }));
vi.mock("./lib/prisma.js", () => ({
  prisma: {
    user: { findUnique: vi.fn() },
    trail: { findFirst: vi.fn() },
    trailRating: { findMany: vi.fn(), findFirst: vi.fn(), updateMany: vi.fn() },
  },
}));

import { app } from "./app.js";
import { firebaseAuth } from "./lib/firebase-admin.js";
import { prisma } from "./lib/prisma.js";
import { reviewerName } from "./lib/trail-reviews.js";

const userLookup = vi.mocked(prisma.user.findUnique);
const findReviews = vi.mocked(prisma.trailRating.findMany);
const findReview = vi.mocked(prisma.trailRating.findFirst);
const updateReviews = vi.mocked(prisma.trailRating.updateMany);

const coordinator = { id: "coordinator-1", fullName: "Office Coordinator", role: "COORDINATOR" };
const base = "/api/v1/coordinator/trail-reviews";
const review = {
  id: "rating-1", stars: 5, comment: "Sea of clouds!", commentedAt: "2026-12-20T00:00:00.000Z",
  user: { fullName: "Ana Reyes Santos", firstName: "Ana", lastName: "Santos" },
  trail: { id: "trl_alto_peak", slug: "alto-peak", name: "Alto Peak" },
  hiddenAt: null, hiddenBy: null,
};
const published = { id: "rating-1", reviewer: "Ana S.", stars: 5, comment: "Sea of clouds!", commentedAt: "2026-12-20T00:00:00.000Z" };
const post = (path: string) => request(app).post(path).set("Authorization", "Bearer token");

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(firebaseAuth.verifyIdToken).mockResolvedValue({ uid: "verified-uid" } as never);
  userLookup.mockResolvedValue(coordinator as never);
  vi.mocked(prisma.trail.findFirst).mockResolvedValue({ id: "trl_alto_peak" } as never);
  findReviews.mockResolvedValue([review] as never);
  findReview.mockResolvedValue(review as never);
  updateReviews.mockResolvedValue({ count: 1 } as never);
});

describe("reviewerName", () => {
  it.each([
    ["Maria Clara D.", { fullName: "Maria Clara Dela Cruz", firstName: "Maria Clara", lastName: "Dela Cruz" }],
    ["Ana S.", { fullName: "Ana Reyes Santos", firstName: null, lastName: null }],
    ["Juan C.", { fullName: "Juan Cruz Jr.", firstName: null, lastName: null }],
    ["Pedro Ñ.", { fullName: "Pedro ñunez", firstName: null, lastName: null }],
    ["Ana", { fullName: " Ana ", firstName: null, lastName: null }],
  ])("shortens a name to %s", (expected, user) => {
    expect(reviewerName(user)).toBe(expected);
  });
});

describe("Public trail reviews", () => {
  it("lists a trail's reviews newest first, without hidden ones or full names", async () => {
    const response = await request(app).get("/api/v1/trails/trl_alto_peak/reviews");
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ items: [published] });
    expect(findReviews).toHaveBeenCalledWith(expect.objectContaining({
      where: { trailId: "trl_alto_peak", comment: { not: null }, hiddenAt: null },
      orderBy: [{ commentedAt: "desc" }, { id: "asc" }],
    }));
  });

  it("answers 404 for an unknown or inactive trail", async () => {
    vi.mocked(prisma.trail.findFirst).mockResolvedValue(null);
    const response = await request(app).get("/api/v1/trails/unknown/reviews");
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("TRAIL_NOT_FOUND");
  });

  it("gives the two latest reviews of active trails, with their trail", async () => {
    const response = await request(app).get("/api/v1/trail-reviews/latest");
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ items: [{ ...published, trail: review.trail }] });
    expect(findReviews).toHaveBeenCalledWith(expect.objectContaining({
      where: { comment: { not: null }, hiddenAt: null, trail: { isActive: true } },
      take: 2,
    }));
  });
});

describe("Coordinator trail reviews", () => {
  it("requires the coordinator role", async () => {
    expect((await request(app).get(base)).status).toBe(401);
    for (const role of ["HIKER", "GUIDE"]) {
      userLookup.mockResolvedValue({ ...coordinator, role } as never);
      expect((await request(app).get(base).set("Authorization", "Bearer token")).status).toBe(403);
      expect((await post(`${base}/rating-1/hide`)).status).toBe(403);
      expect((await post(`${base}/rating-1/restore`)).status).toBe(403);
    }
    expect(updateReviews).not.toHaveBeenCalled();
  });

  it("lists every written review, hidden ones included", async () => {
    const response = await request(app).get(base).set("Authorization", "Bearer token");
    expect(response.status).toBe(200);
    expect(response.body.items[0]).toMatchObject({ ...published, hiddenAt: null, hiddenBy: null });
    expect(response.body.items[0]).not.toHaveProperty("user");
    expect(findReviews).toHaveBeenCalledWith(expect.objectContaining({ where: { comment: { not: null } } }));
  });

  it("hides a review on record, leaving the stars and their date alone", async () => {
    const hiddenBy = { id: "coordinator-1", fullName: "Office Coordinator" };
    findReview.mockResolvedValue({ ...review, hiddenAt: "2026-12-21T00:00:00.000Z", hiddenBy } as never);
    const response = await post(`${base}/rating-1/hide`);
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ hiddenAt: "2026-12-21T00:00:00.000Z", hiddenBy });
    expect(updateReviews).toHaveBeenCalledWith({
      // Only a visible one, so hiding twice keeps the first coordinator.
      where: { id: "rating-1", comment: { not: null }, hiddenAt: null },
      data: { hiddenAt: expect.any(Date), hiddenById: "coordinator-1" },
    });
  });

  it("restores a hidden review", async () => {
    expect((await post(`${base}/rating-1/restore`)).status).toBe(200);
    expect(updateReviews).toHaveBeenCalledWith({
      where: { id: "rating-1", comment: { not: null }, hiddenAt: { not: null } },
      data: { hiddenAt: null, hiddenById: null },
    });
  });

  it("answers 404 for a review that does not exist", async () => {
    updateReviews.mockResolvedValue({ count: 0 } as never);
    findReview.mockResolvedValue(null as never);
    const response = await post(`${base}/unknown/hide`);
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("REVIEW_NOT_FOUND");
  });
});
