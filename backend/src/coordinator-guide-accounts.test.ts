import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./lib/firebase-admin.js", () => ({
  firebaseAuth: { verifyIdToken: vi.fn(), updateUser: vi.fn(), revokeRefreshTokens: vi.fn(), deleteUser: vi.fn() },
}));
vi.mock("./lib/prisma.js", () => ({
  prisma: {
    user: { findUnique: vi.fn(), update: vi.fn(), delete: vi.fn() },
    guide: { findMany: vi.fn(), findUnique: vi.fn(), findFirst: vi.fn(), update: vi.fn() },
    booking: { count: vi.fn(), groupBy: vi.fn() },
    guideApplication: { deleteMany: vi.fn() },
    $executeRaw: vi.fn(),
    $transaction: vi.fn(),
  },
}));

import { app } from "./app.js";
import { firebaseAuth } from "./lib/firebase-admin.js";
import { prisma } from "./lib/prisma.js";

const verify = vi.mocked(firebaseAuth.verifyIdToken);
const updateFirebaseUser = vi.mocked(firebaseAuth.updateUser);
const revokeTokens = vi.mocked(firebaseAuth.revokeRefreshTokens);
const deleteFirebaseUser = vi.mocked(firebaseAuth.deleteUser);
const userLookup = vi.mocked(prisma.user.findUnique);
const userUpdate = vi.mocked(prisma.user.update);
const userDelete = vi.mocked(prisma.user.delete);
const findGuides = vi.mocked(prisma.guide.findMany);
const findAccount = vi.mocked(prisma.guide.findUnique);
const findGuide = vi.mocked(prisma.guide.findFirst);
const updateGuide = vi.mocked(prisma.guide.update);
const countBookings = vi.mocked(prisma.booking.count);
const groupBookings = vi.mocked(prisma.booking.groupBy);
const deleteApplications = vi.mocked(prisma.guideApplication.deleteMany);
const transaction = vi.mocked(prisma.$transaction);

const coordinator = { id: "coordinator-1", fullName: "Office Coordinator", role: "COORDINATOR", deactivatedAt: null };
const counts = (bookings = 0, incidents = 0, locations = 0, owned = 0) => ({ bookings, incidents, locations, owned });
const account = (id: string, fullName: string, history = counts(), extra: Record<string, unknown> = {}) => ({
  id, dutyStatus: "OFF_DUTY", createdAt: new Date("2026-10-20T00:00:00Z"),
  user: {
    id: `user-${id}`, firebaseUid: `uid-${id}`, fullName, email: `${fullName.toLowerCase()}@example.com`,
    deactivatedAt: null, deactivatedBy: null, _count: { bookings: history.owned },
  },
  _count: { bookings: history.bookings, incidents: history.incidents, locations: history.locations },
  ...extra,
});
const lookup = (id: string, dutyStatus = "OFF_DUTY", deactivatedAt: Date | null = null) => ({
  id, dutyStatus, user: { id: `user-${id}`, firebaseUid: `uid-${id}`, deactivatedAt },
});

const base = "/api/v1/coordinator/guide-accounts";
const auth = (test: request.Test) => test.set("Authorization", "Bearer token");

beforeEach(() => {
  vi.resetAllMocks();
  verify.mockResolvedValue({ uid: "verified-uid" } as never);
  userLookup.mockResolvedValue(coordinator as never);
  transaction.mockImplementation(async (callback: any) => callback(prisma) as never);
  countBookings.mockResolvedValue(0 as never);
});

describe("Coordinator guide accounts", () => {
  it("requires the coordinator role and refuses a deactivated caller", async () => {
    expect((await request(app).get(base)).status).toBe(401);
    for (const role of ["HIKER", "GUIDE"]) {
      userLookup.mockResolvedValueOnce({ ...coordinator, role } as never);
      expect((await auth(request(app).get(base))).body.error.code).toBe("FORBIDDEN");
    }
    userLookup.mockResolvedValueOnce({ ...coordinator, deactivatedAt: new Date() } as never);
    const deactivated = await auth(request(app).get(base));
    expect(deactivated.status).toBe(403);
    expect(deactivated.body.error.code).toBe("ACCOUNT_DEACTIVATED");
    expect(findGuides).not.toHaveBeenCalled();
  });

  it("lists every guide by name with completed treks and whether they can be deleted", async () => {
    findGuides.mockResolvedValue([account("g-pedro", "Pedro", counts(3, 1, 20)), account("g-ana", "Ana")] as never);
    groupBookings.mockResolvedValue([{ guideId: "g-pedro", _count: { _all: 2 } }] as never);
    const response = await auth(request(app).get(base));
    expect(response.status).toBe(200);
    expect(response.body.items.map((item: any) => [item.fullName, item.completedTreks, item.canDelete])).toEqual([
      ["Ana", 0, true],
      ["Pedro", 2, false],
    ]);
    expect(response.body.items[0]).not.toHaveProperty("firebaseUid");
  });

  it("renames a guide and validates the name", async () => {
    expect((await auth(request(app).patch(`${base}/g-ana`)).send({ fullName: "   " })).body.error.details[0].code).toBe("REQUIRED");
    expect((await auth(request(app).patch(`${base}/g-ana`)).send({ fullName: "x".repeat(151) })).body.error.details[0].code).toBe("TOO_LONG");

    findGuide.mockResolvedValue(lookup("g-ana") as never);
    findAccount.mockResolvedValue(account("g-ana", "Ana Reyes") as never);
    const response = await auth(request(app).patch(`${base}/g-ana`)).send({ fullName: "  Ana   Reyes " });
    expect(response.status).toBe(200);
    expect(response.body.fullName).toBe("Ana Reyes");
    expect(userUpdate).toHaveBeenCalledWith({ where: { id: "user-g-ana" }, data: { fullName: "Ana Reyes" } });

    findGuide.mockResolvedValue(null);
    expect((await auth(request(app).patch(`${base}/missing`)).send({ fullName: "Ana" })).status).toBe(404);
  });

  it("deactivates a guide: off duty, blocked, and Firebase login disabled", async () => {
    findGuide.mockResolvedValue(lookup("g-ana", "AVAILABLE") as never);
    findAccount.mockResolvedValue(account("g-ana", "Ana") as never);
    const response = await auth(request(app).post(`${base}/g-ana/deactivate`));
    expect(response.status).toBe(200);
    expect(response.body.loginDisabled).toBe(true);
    expect(updateGuide).toHaveBeenCalledWith({ where: { id: "g-ana" }, data: { dutyStatus: "OFF_DUTY", availableSince: null } });
    expect(userUpdate).toHaveBeenCalledWith({ where: { id: "user-g-ana" }, data: { deactivatedAt: expect.any(Date), deactivatedById: "coordinator-1" } });
    expect(updateFirebaseUser).toHaveBeenCalledWith("uid-g-ana", { disabled: true });
    expect(revokeTokens).toHaveBeenCalledWith("uid-g-ana");
  });

  it("still deactivates when Firebase fails, and reports it", async () => {
    findGuide.mockResolvedValue(lookup("g-ana") as never);
    findAccount.mockResolvedValue(account("g-ana", "Ana") as never);
    updateFirebaseUser.mockRejectedValue(new Error("network"));
    const response = await auth(request(app).post(`${base}/g-ana/deactivate`));
    expect(response.status).toBe(200);
    expect(response.body.loginDisabled).toBe(false);
  });

  it("refuses to deactivate a guide on a trek or one already deactivated", async () => {
    findGuide.mockResolvedValueOnce(lookup("g-ana", "ASSIGNED") as never);
    expect((await auth(request(app).post(`${base}/g-ana/deactivate`))).body.error.code).toBe("GUIDE_ON_TREK");
    findGuide.mockResolvedValueOnce(lookup("g-ana", "OFF_DUTY", new Date()) as never);
    expect((await auth(request(app).post(`${base}/g-ana/deactivate`))).body.error.code).toBe("ALREADY_DEACTIVATED");
    expect(userUpdate).not.toHaveBeenCalled();
    expect(updateFirebaseUser).not.toHaveBeenCalled();
  });

  it("reactivates a deactivated guide and re-enables their login", async () => {
    findGuide.mockResolvedValueOnce(lookup("g-ana") as never);
    expect((await auth(request(app).post(`${base}/g-ana/reactivate`))).body.error.code).toBe("NOT_DEACTIVATED");

    findGuide.mockResolvedValue(lookup("g-ana", "OFF_DUTY", new Date()) as never);
    findAccount.mockResolvedValue(account("g-ana", "Ana") as never);
    const response = await auth(request(app).post(`${base}/g-ana/reactivate`));
    expect(response.status).toBe(200);
    expect(response.body.loginEnabled).toBe(true);
    expect(userUpdate).toHaveBeenCalledWith({ where: { id: "user-g-ana" }, data: { deactivatedAt: null, deactivatedById: null } });
    expect(updateFirebaseUser).toHaveBeenCalledWith("uid-g-ana", { disabled: false });
    expect(updateGuide).not.toHaveBeenCalled();
  });

  it("refuses to delete a guide with any history", async () => {
    for (const history of [counts(1), counts(0, 1), counts(0, 0, 1), counts(0, 0, 0, 1)]) {
      findGuide.mockResolvedValueOnce(account("g-pedro", "Pedro", history) as never);
      const response = await auth(request(app).delete(`${base}/g-pedro`));
      expect(response.status).toBe(409);
      expect(response.body.error.code).toBe("GUIDE_HAS_HISTORY");
    }
    expect(userDelete).not.toHaveBeenCalled();
    expect(deleteFirebaseUser).not.toHaveBeenCalled();
  });

  it("deletes a guide without history, with their request and Firebase login", async () => {
    findGuide.mockResolvedValue(account("g-ana", "Ana") as never);
    deleteFirebaseUser.mockRejectedValue(Object.assign(new Error("gone"), { code: "auth/user-not-found" }));
    const response = await auth(request(app).delete(`${base}/g-ana`));
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ id: "g-ana", loginDeleted: true });
    expect(deleteApplications).toHaveBeenCalledWith({ where: { firebaseUid: "uid-g-ana" } });
    expect(userDelete).toHaveBeenCalledWith({ where: { id: "user-g-ana" } });
    expect(deleteFirebaseUser).toHaveBeenCalledWith("uid-g-ana");

    findGuide.mockResolvedValue(null);
    expect((await auth(request(app).delete(`${base}/missing`))).status).toBe(404);
  });

  it("treats a foreign key failure during delete as history", async () => {
    findGuide.mockResolvedValue(account("g-ana", "Ana") as never);
    userDelete.mockRejectedValue(Object.assign(new Error("fk"), { code: "P2003" }));
    expect((await auth(request(app).delete(`${base}/g-ana`))).body.error.code).toBe("GUIDE_HAS_HISTORY");
    expect(deleteFirebaseUser).not.toHaveBeenCalled();
  });
});
