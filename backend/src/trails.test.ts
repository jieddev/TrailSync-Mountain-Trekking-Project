import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./lib/firebase-admin.js", () => ({ firebaseAuth: { verifyIdToken: vi.fn() } }));
vi.mock("./lib/prisma.js", () => ({
  prisma: { trail: { findMany: vi.fn(), findFirst: vi.fn() }, guide: { count: vi.fn() }, booking: { groupBy: vi.fn() }, trailRating: { groupBy: vi.fn(), findMany: vi.fn() } },
}));

import { app } from "./app.js";
import { prisma } from "./lib/prisma.js";

const sulfatara = { id: "trl_sulfatara", slug: "sulfatara", name: "Sulfatara", description: null, packagePrice: 550, guideCount: 1, garbageFee: 20, environmentalFee: 30, entranceFeePerPerson: 50 };
const unrated = { average: null, count: 0, byStars: null, rank: null, reviewCount: 0 };
// The catalog groups ratings twice: by stars, and by trail for written reviews.
const mockRatings = (stars: object[], reviews: object[] = []) =>
  vi.mocked(prisma.trailRating.groupBy).mockImplementation((({ by }: { by: string[] }) => Promise.resolve(by.includes("stars") ? stars : reviews)) as never);
const starGroup = (trailId: string, stars: number, count: number) => ({ trailId, stars, _count: { _all: count } });
const mtMalingatong = { id: "trl_mt_malingatong", slug: "mt-malingatong", name: "Mt. Malingatong", description: null, packagePrice: 680, guideCount: 1, garbageFee: 20, environmentalFee: 30, entranceFeePerPerson: 50 };

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(prisma.guide.count).mockResolvedValue(2 as never);
  vi.mocked(prisma.booking.groupBy).mockResolvedValue([] as never);
  mockRatings([]);
  // 2026-11-10 08:30 in Manila.
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-11-10T00:30:00Z"));
});

afterEach(() => vi.useRealTimers());

describe("Trail catalog", () => {
  it("lists active trails, each with its own package price and downpayment", async () => {
    vi.mocked(prisma.trail.findMany).mockResolvedValue([mtMalingatong, sulfatara] as never);
    const response = await request(app).get("/api/v1/trails");
    expect(response.status).toBe(200);
    expect(prisma.trail.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { isActive: true } }));
    expect(response.body).toEqual({ items: [{
      id: "trl_mt_malingatong", slug: "mt-malingatong", name: "Mt. Malingatong", description: null, guidesOnDuty: true, popularityRank: null, rating: unrated, earliestBookingDate: "2026-11-11",
      package: { price: { amount: 680, currency: "PHP" }, maximumParticipants: 5, guideCount: 1 },
      fees: { garbage: 20, environmental: 30, entrancePerPerson: 50 },
      paymentRequirement: { downpaymentPercent: 50, amount: 390, currency: "PHP", fullAmount: 780, method: { provider: "INSTAPAY", qrImagePath: "/payments/instapay-qr.png" } },
    }, {
      id: "trl_sulfatara", slug: "sulfatara", name: "Sulfatara", description: null, guidesOnDuty: true, popularityRank: null, rating: unrated, earliestBookingDate: "2026-11-11",
      package: { price: { amount: 550, currency: "PHP" }, maximumParticipants: 5, guideCount: 1 },
      fees: { garbage: 20, environmental: 30, entrancePerPerson: 50 },
      paymentRequirement: { downpaymentPercent: 50, amount: 325, currency: "PHP", fullAmount: 650, method: { provider: "INSTAPAY", qrImagePath: "/payments/instapay-qr.png" } },
    }] });
  });

  it("retrieves one active trail and hides unknown or inactive ones", async () => {
    vi.mocked(prisma.trail.findFirst).mockResolvedValueOnce(sulfatara as never);
    const found = await request(app).get("/api/v1/trails/trl_sulfatara");
    expect(found.status).toBe(200);
    expect(found.body).toMatchObject({ id: "trl_sulfatara", paymentRequirement: { amount: 325 } });
    expect(prisma.trail.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "trl_sulfatara", isActive: true } }));

    vi.mocked(prisma.trail.findFirst).mockResolvedValueOnce(null);
    const missing = await request(app).get("/api/v1/trails/unknown");
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe("TRAIL_NOT_FOUND");
  });

  it("gives each trail its own guide count", async () => {
    vi.mocked(prisma.trail.findMany).mockResolvedValue([{ ...sulfatara, guideCount: 2 }, mtMalingatong] as never);
    const response = await request(app).get("/api/v1/trails");
    expect(response.body.items.map((item: { package: { guideCount: number } }) => item.package.guideCount)).toEqual([2, 1]);
  });

  it("gives the earliest date a trail can be booked, tomorrow in Manila", async () => {
    vi.mocked(prisma.trail.findMany).mockResolvedValue([sulfatara] as never);
    vi.mocked(prisma.trail.findFirst).mockResolvedValue(sulfatara as never);
    expect((await request(app).get("/api/v1/trails")).body.items[0].earliestBookingDate).toBe("2026-11-11");
    expect((await request(app).get("/api/v1/trails/trl_sulfatara")).body.earliestBookingDate).toBe("2026-11-11");
  });

  it("ranks trails by bookings that were not cancelled, once they have enough", async () => {
    const lakeJanagdan = { ...sulfatara, id: "trl_lake_janagdan", slug: "lake-janagdan", name: "Lake Janagdan" };
    vi.mocked(prisma.trail.findMany).mockResolvedValue([lakeJanagdan, mtMalingatong, sulfatara] as never);
    vi.mocked(prisma.trail.findFirst).mockResolvedValue(sulfatara as never);
    vi.mocked(prisma.booking.groupBy).mockResolvedValue([
      { trailId: "trl_mt_malingatong", _count: { _all: 3 } },
      { trailId: "trl_lake_janagdan", _count: { _all: 2 } },
      { trailId: "trl_sulfatara", _count: { _all: 8 } },
    ] as never);
    const { items } = (await request(app).get("/api/v1/trails")).body;
    expect(items.map((item: { popularityRank: number | null }) => item.popularityRank)).toEqual([null, 2, 1]);
    expect(prisma.booking.groupBy).toHaveBeenCalledWith(expect.objectContaining({ where: { status: { not: "CANCELLED" }, trail: { isActive: true } } }));
    expect((await request(app).get("/api/v1/trails/trl_sulfatara")).body.popularityRank).toBe(1);
  });

  it("gives the average, star counts and rank only from three ratings, so no hiker's stars stand out", async () => {
    const lakeJanagdan = { ...sulfatara, id: "trl_lake_janagdan", slug: "lake-janagdan", name: "Lake Janagdan" };
    vi.mocked(prisma.trail.findMany).mockResolvedValue([lakeJanagdan, mtMalingatong, sulfatara] as never);
    vi.mocked(prisma.trail.findFirst).mockResolvedValue(sulfatara as never);
    mockRatings([
      // Two ratings: only the count is public.
      starGroup("trl_lake_janagdan", 5, 2),
      starGroup("trl_mt_malingatong", 4, 3),
      starGroup("trl_sulfatara", 5, 2),
      starGroup("trl_sulfatara", 3, 1),
    ]);
    const { items } = (await request(app).get("/api/v1/trails")).body;
    expect(items.map((item: { rating: object }) => item.rating)).toEqual([
      { average: null, count: 2, byStars: null, rank: null, reviewCount: 0 },
      { average: 4, count: 3, byStars: { 1: 0, 2: 0, 3: 0, 4: 3, 5: 0 }, rank: 2, reviewCount: 0 },
      { average: 4.3, count: 3, byStars: { 1: 0, 2: 0, 3: 1, 4: 0, 5: 2 }, rank: 1, reviewCount: 0 },
    ]);
    // Only trails hikers can see take a place in the ranking.
    expect(prisma.trailRating.groupBy).toHaveBeenCalledWith(expect.objectContaining({ where: { trail: { isActive: true } } }));
    expect((await request(app).get("/api/v1/trails/trl_sulfatara")).body.rating.rank).toBe(1);

    vi.mocked(prisma.trail.findFirst).mockResolvedValue(lakeJanagdan as never);
    expect((await request(app).get("/api/v1/trails/trl_lake_janagdan")).body.rating).toEqual({ average: null, count: 2, byStars: null, rank: null, reviewCount: 0 });
  });

  it("ranks by the exact average, then by the number of ratings, then by id", async () => {
    const ids = ["trl_a", "trl_b", "trl_c", "trl_d"];
    vi.mocked(prisma.trail.findMany).mockResolvedValue(ids.map((id) => ({ ...sulfatara, id })) as never);
    mockRatings([
      // trl_a is 4.48 and trl_d is 4.52: both show as 4.5.
      starGroup("trl_a", 5, 12), starGroup("trl_a", 4, 13),
      starGroup("trl_b", 4, 3),
      starGroup("trl_c", 4, 5),
      starGroup("trl_d", 5, 13), starGroup("trl_d", 4, 12),
    ]);
    const { items } = (await request(app).get("/api/v1/trails")).body;
    expect(items.map((item: { rating: { rank: number } }) => item.rating.rank)).toEqual([2, 4, 3, 1]);

    mockRatings([starGroup("trl_b", 4, 3), starGroup("trl_a", 4, 3)]);
    const tied = (await request(app).get("/api/v1/trails")).body.items;
    expect(tied.map((item: { rating: { rank: number | null } }) => item.rating.rank)).toEqual([1, 2, null, null]);
  });

  it("counts the written reviews the public can read, even before the average is public", async () => {
    vi.mocked(prisma.trail.findMany).mockResolvedValue([mtMalingatong, sulfatara] as never);
    mockRatings([starGroup("trl_sulfatara", 5, 1)], [{ trailId: "trl_sulfatara", _count: { _all: 1 } }]);
    const { items } = (await request(app).get("/api/v1/trails")).body;
    expect(items.map((item: { rating: object }) => item.rating)).toEqual([
      unrated,
      { average: null, count: 1, byStars: null, rank: null, reviewCount: 1 },
    ]);
    expect(prisma.trailRating.groupBy).toHaveBeenCalledWith(expect.objectContaining({
      by: ["trailId"], where: { comment: { not: null }, hiddenAt: null, trail: { isActive: true } },
    }));
  });

  it("tells hikers when no guide is on duty, so booking is closed", async () => {
    vi.mocked(prisma.guide.count).mockResolvedValue(0 as never);
    vi.mocked(prisma.trail.findMany).mockResolvedValue([sulfatara] as never);
    vi.mocked(prisma.trail.findFirst).mockResolvedValue(sulfatara as never);
    expect((await request(app).get("/api/v1/trails")).body.items[0].guidesOnDuty).toBe(false);
    expect((await request(app).get("/api/v1/trails/trl_sulfatara")).body.guidesOnDuty).toBe(false);
    expect(prisma.guide.count).toHaveBeenCalledWith({ where: { dutyStatus: { in: ["AVAILABLE", "ASSIGNED"] }, user: { deactivatedAt: null } } });
  });
});
