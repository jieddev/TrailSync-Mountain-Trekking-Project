import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./lib/firebase-admin.js", () => ({ firebaseAuth: { verifyIdToken: vi.fn() } }));
vi.mock("./lib/prisma.js", () => ({
  prisma: { trail: { findMany: vi.fn(), findFirst: vi.fn() }, guide: { count: vi.fn() }, booking: { groupBy: vi.fn() } },
}));

import { app } from "./app.js";
import { prisma } from "./lib/prisma.js";

const sulfatara = { id: "trl_sulfatara", slug: "sulfatara", name: "Sulfatara", description: null, packagePrice: 550, guideCount: 1, garbageFee: 20, environmentalFee: 30, entranceFeePerPerson: 50 };
const mtMalingatong = { id: "trl_mt_malingatong", slug: "mt-malingatong", name: "Mt. Malingatong", description: null, packagePrice: 680, guideCount: 1, garbageFee: 20, environmentalFee: 30, entranceFeePerPerson: 50 };

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(prisma.guide.count).mockResolvedValue(2 as never);
  vi.mocked(prisma.booking.groupBy).mockResolvedValue([] as never);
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
      id: "trl_mt_malingatong", slug: "mt-malingatong", name: "Mt. Malingatong", description: null, guidesOnDuty: true, popularityRank: null, earliestBookingDate: "2026-11-11",
      package: { price: { amount: 680, currency: "PHP" }, maximumParticipants: 5, guideCount: 1 },
      fees: { garbage: 20, environmental: 30, entrancePerPerson: 50 },
      paymentRequirement: { downpaymentPercent: 50, amount: 390, currency: "PHP", fullAmount: 780, method: { provider: "INSTAPAY", qrImagePath: "/payments/instapay-qr.png" } },
    }, {
      id: "trl_sulfatara", slug: "sulfatara", name: "Sulfatara", description: null, guidesOnDuty: true, popularityRank: null, earliestBookingDate: "2026-11-11",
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

  it("tells hikers when no guide is on duty, so booking is closed", async () => {
    vi.mocked(prisma.guide.count).mockResolvedValue(0 as never);
    vi.mocked(prisma.trail.findMany).mockResolvedValue([sulfatara] as never);
    vi.mocked(prisma.trail.findFirst).mockResolvedValue(sulfatara as never);
    expect((await request(app).get("/api/v1/trails")).body.items[0].guidesOnDuty).toBe(false);
    expect((await request(app).get("/api/v1/trails/trl_sulfatara")).body.guidesOnDuty).toBe(false);
    expect(prisma.guide.count).toHaveBeenCalledWith({ where: { dutyStatus: { in: ["AVAILABLE", "ASSIGNED"] }, user: { deactivatedAt: null } } });
  });
});
