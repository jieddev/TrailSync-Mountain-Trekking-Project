import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./lib/firebase-admin.js", () => ({ firebaseAuth: { verifyIdToken: vi.fn() } }));
vi.mock("./lib/prisma.js", () => ({
  prisma: {
    $transaction: vi.fn(),
    user: { findUnique: vi.fn() },
    guide: { findUnique: vi.fn() },
    booking: { findUnique: vi.fn(), findMany: vi.fn() },
    trekPhoto: { findUnique: vi.fn(), findFirst: vi.fn() },
  },
}));

import { app } from "./app.js";
import { firebaseAuth } from "./lib/firebase-admin.js";
import { prisma } from "./lib/prisma.js";

const verify = vi.mocked(firebaseAuth.verifyIdToken);
const userLookup = vi.mocked(prisma.user.findUnique);
const findGuide = vi.mocked(prisma.guide.findUnique);
const findBooking = vi.mocked(prisma.booking.findUnique);
const listBookings = vi.mocked(prisma.booking.findMany);
const transaction = vi.mocked(prisma.$transaction);
const findPhoto = vi.mocked(prisma.trekPhoto.findUnique);
const findPhotoFile = vi.mocked(prisma.trekPhoto.findFirst);

const tx = {
  $queryRaw: vi.fn(),
  trekPhoto: { findUnique: vi.fn(), count: vi.fn(), create: vi.fn() },
};

const now = new Date("2026-11-01T06:00:00Z");
const guideUser = { id: "user-juan", fullName: "Juan", role: "GUIDE" };
const coordinator = { id: "coordinator-1", fullName: "Office Coordinator", role: "COORDINATOR" };
const uploadPath = "/api/v1/guides/me/hike-requests/booking-1/photos";
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
const clientId = "5b0e1f2a-9c3d-4e5f-8a7b-6c5d4e3f2a1b";
const storedPhoto = (overrides: Record<string, unknown> = {}) => ({
  id: "photo-1", takenAt: new Date("2026-11-01T02:15:30Z"), latitude: 11.0812, longitude: 124.7301, accuracyM: 8, distanceFromStartM: 1840,
  sizeBytes: JPEG.length, createdAt: now, ...overrides,
});

const upload = (fields: Record<string, string | undefined> = {}, file: Buffer | null = JPEG) => {
  const req = request(app).post(uploadPath).set("Authorization", "Bearer token");
  const all = { clientId, takenAt: "2026-11-01T02:15:30Z", latitude: "11.0812", longitude: "124.7301", accuracyM: "8", distanceFromStartM: "1840", ...fields };
  for (const [name, value] of Object.entries(all)) if (value !== undefined) req.field(name, value);
  return file ? req.attach("photo", file, "photo.jpg") : req;
};
const get = (path: string) => request(app).get(path).set("Authorization", "Bearer token");

beforeEach(() => {
  vi.resetAllMocks();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(now);
  verify.mockResolvedValue({ uid: "verified-uid" } as never);
  userLookup.mockResolvedValue(guideUser as never);
  findGuide.mockResolvedValue({ id: "g-juan", dutyStatus: "AVAILABLE", availableSince: now, user: { fullName: "Juan", email: "juan@example.com" }, bookings: [] } as never);
  transaction.mockImplementation(((fn: (client: typeof tx) => unknown) => fn(tx)) as never);
  tx.$queryRaw.mockResolvedValue([{ guideId: "g-juan", status: "COMPLETED" }]);
  tx.trekPhoto.findUnique.mockResolvedValue(null);
  tx.trekPhoto.count.mockResolvedValue(0);
  tx.trekPhoto.create.mockResolvedValue(storedPhoto());
});

afterEach(() => {
  vi.useRealTimers();
});

describe("Guide uploads a trek photo", () => {
  it("stores the photo with when and where it was taken", async () => {
    const response = await upload();
    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      id: "photo-1",
      takenAt: "2026-11-01T02:15:30.000Z",
      location: { latitude: 11.0812, longitude: 124.7301, accuracyM: 8, distanceFromStartM: 1840 },
      sizeBytes: JPEG.length,
      createdAt: now.toISOString(),
    });
    expect(tx.trekPhoto.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        bookingId: "booking-1", clientId, takenAt: new Date("2026-11-01T02:15:30Z"),
        latitude: 11.0812, longitude: 124.7301, accuracyM: 8, distanceFromStartM: 1840, mimeType: "image/jpeg", sizeBytes: JPEG.length,
        file: { create: { data: new Uint8Array(JPEG) } },
      }),
    }));
  });

  it("is only for guides", async () => {
    userLookup.mockResolvedValueOnce({ ...coordinator } as never);
    expect((await upload()).status).toBe(403);
    expect(transaction).not.toHaveBeenCalled();
  });

  it("refuses a missing photo, a non-image, a bad id or a bad date", async () => {
    const missing = await upload({}, null);
    expect(missing.status).toBe(422);
    expect(missing.body.error.details).toEqual([expect.objectContaining({ field: "photo", code: "PHOTO_REQUIRED" })]);

    const text = await upload({}, Buffer.from("not an image"));
    expect(text.body.error.details).toEqual([expect.objectContaining({ code: "UNSUPPORTED_FILE_TYPE" })]);

    const bad = await upload({ clientId: "x", takenAt: "yesterday" });
    expect(bad.body.error.details.map((detail: { code: string }) => detail.code)).toEqual(["INVALID_CLIENT_ID", "INVALID_DATE"]);
    expect(transaction).not.toHaveBeenCalled();
  });

  it("stores a photo taken without a GPS fix, with no location", async () => {
    tx.trekPhoto.create.mockResolvedValueOnce(storedPhoto({ latitude: null, longitude: null, accuracyM: null, distanceFromStartM: null }));
    const response = await upload({ latitude: undefined, longitude: undefined, accuracyM: "", distanceFromStartM: undefined });
    expect(response.status).toBe(201);
    expect(response.body.location).toBeNull();
    expect(tx.trekPhoto.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ latitude: null, longitude: null, accuracyM: null, distanceFromStartM: null }),
    }));
  });

  it("stores a location without a distance when the trail has no route", async () => {
    await upload({ distanceFromStartM: undefined, accuracyM: undefined });
    expect(tx.trekPhoto.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ latitude: 11.0812, longitude: 124.7301, accuracyM: null, distanceFromStartM: null }),
    }));
  });

  it("refuses a location that isn't a real position", async () => {
    for (const fields of [
      { latitude: "91" },
      { longitude: "abc" },
      { longitude: undefined },
      { accuracyM: "-1" },
      { distanceFromStartM: "-5" },
      { distanceFromStartM: "far" },
      { latitude: undefined, longitude: undefined, accuracyM: undefined },
      { latitude: undefined, longitude: undefined, distanceFromStartM: undefined },
    ]) {
      const response = await upload(fields);
      expect(response.status, JSON.stringify(fields)).toBe(422);
      expect(response.body.error.details[0].code).toBe("INVALID_LOCATION");
    }
    expect(transaction).not.toHaveBeenCalled();
  });

  it("uses the server time for a photo dated in the future", async () => {
    await upload({ takenAt: "2026-11-02T00:00:00Z" });
    expect(tx.trekPhoto.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ takenAt: now }) }));
  });

  it("only takes photos once the trek is completed", async () => {
    tx.$queryRaw.mockResolvedValueOnce([{ guideId: "g-juan", status: "IN_PROGRESS" }]);
    const response = await upload();
    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("TREK_NOT_COMPLETED");
    expect(tx.trekPhoto.create).not.toHaveBeenCalled();
  });

  it("hides another guide's booking", async () => {
    tx.$queryRaw.mockResolvedValueOnce([{ guideId: "g-pedro", status: "COMPLETED" }]);
    expect((await upload()).status).toBe(404);
    tx.$queryRaw.mockResolvedValueOnce([]);
    expect((await upload()).body.error.code).toBe("BOOKING_NOT_FOUND");
  });

  it("stops at 10 photos a trek", async () => {
    tx.trekPhoto.count.mockResolvedValueOnce(10);
    const response = await upload();
    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("PHOTO_LIMIT_REACHED");
    expect(tx.trekPhoto.create).not.toHaveBeenCalled();
  });

  it("returns the stored photo when the app retries the same upload", async () => {
    tx.trekPhoto.findUnique.mockResolvedValueOnce(storedPhoto());
    // Even at the limit, a retry of a stored photo succeeds.
    tx.trekPhoto.count.mockResolvedValueOnce(10);
    const response = await upload();
    expect(response.status).toBe(200);
    expect(response.body.id).toBe("photo-1");
    expect(tx.trekPhoto.create).not.toHaveBeenCalled();
  });

  it("returns the stored photo when a retry raced the first upload", async () => {
    tx.trekPhoto.create.mockRejectedValueOnce(Object.assign(new Error("Unique constraint"), { code: "P2002" }));
    findPhoto.mockResolvedValueOnce(storedPhoto() as never);
    const response = await upload();
    expect(response.status).toBe(200);
    expect(findPhoto).toHaveBeenCalledWith(expect.objectContaining({ where: { bookingId_clientId: { bookingId: "booking-1", clientId } } }));
  });
});

describe("Guide views their own trek photos", () => {
  it("lists the trek's photos with the app's id for each", async () => {
    findBooking.mockResolvedValueOnce({ guideId: "g-juan", photos: [storedPhoto({ clientId })] } as never);
    const response = await get(uploadPath);
    expect(response.status).toBe(200);
    expect(response.body.items).toEqual([{
      id: "photo-1",
      clientId,
      takenAt: "2026-11-01T02:15:30.000Z",
      location: { latitude: 11.0812, longitude: 124.7301, accuracyM: 8, distanceFromStartM: 1840 },
      sizeBytes: JPEG.length,
      createdAt: now.toISOString(),
    }]);
  });

  it("hides another guide's booking and an unknown one", async () => {
    findBooking.mockResolvedValueOnce({ guideId: "g-pedro", photos: [storedPhoto({ clientId })] } as never);
    const other = await get(uploadPath);
    expect(other.status).toBe(404);
    expect(other.body.error.code).toBe("BOOKING_NOT_FOUND");
    findBooking.mockResolvedValueOnce(null);
    expect((await get(uploadPath)).status).toBe(404);
  });

  it("sends the image only from the guide's own booking", async () => {
    findPhotoFile.mockResolvedValueOnce({ mimeType: "image/jpeg", file: { data: new Uint8Array(JPEG) } } as never);
    const response = await get(`${uploadPath}/photo-1/file`);
    expect(response.status).toBe(200);
    expect(response.headers["content-type"]).toBe("image/jpeg");
    expect(response.headers["cache-control"]).toBe("private, no-store");
    expect(findPhotoFile).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: "photo-1", bookingId: "booking-1", booking: { guideId: "g-juan" } },
    }));

    findPhotoFile.mockResolvedValueOnce(null);
    expect((await get(`${uploadPath}/photo-1/file`)).body.error.code).toBe("PHOTO_NOT_FOUND");
  });

  it("is only for guides", async () => {
    userLookup.mockResolvedValue(coordinator as never);
    expect((await get(uploadPath)).status).toBe(403);
    expect((await get(`${uploadPath}/photo-1/file`)).status).toBe(403);
    expect(findBooking).not.toHaveBeenCalled();
    expect(findPhotoFile).not.toHaveBeenCalled();
  });
});

describe("Coordinator views trek photos", () => {
  beforeEach(() => {
    userLookup.mockResolvedValue(coordinator as never);
  });

  it("lists a booking's photos in the order they were taken", async () => {
    findBooking.mockResolvedValueOnce({ photos: [storedPhoto(), storedPhoto({ id: "photo-2", takenAt: new Date("2026-11-01T03:00:00Z") })] } as never);
    const response = await get("/api/v1/coordinator/bookings/booking-1/photos");
    expect(response.status).toBe(200);
    expect(response.body.items.map((photo: { id: string; takenAt: string; location: unknown }) => [photo.id, photo.takenAt, photo.location])).toEqual([
      ["photo-1", "2026-11-01T02:15:30.000Z", { latitude: 11.0812, longitude: 124.7301, accuracyM: 8, distanceFromStartM: 1840 }],
      ["photo-2", "2026-11-01T03:00:00.000Z", { latitude: 11.0812, longitude: 124.7301, accuracyM: 8, distanceFromStartM: 1840 }],
    ]);
    expect(findBooking).toHaveBeenCalledWith(expect.objectContaining({
      select: { photos: expect.objectContaining({ orderBy: [{ takenAt: "asc" }, { id: "asc" }] }) },
    }));
  });

  it("answers 404 for an unknown booking", async () => {
    findBooking.mockResolvedValueOnce(null);
    expect((await get("/api/v1/coordinator/bookings/nope/photos")).status).toBe(404);
  });

  it("sends the image without caching it", async () => {
    findPhotoFile.mockResolvedValueOnce({ mimeType: "image/jpeg", file: { data: new Uint8Array(JPEG) } } as never);
    const response = await get("/api/v1/coordinator/bookings/booking-1/photos/photo-1/file");
    expect(response.status).toBe(200);
    expect(response.headers["content-type"]).toBe("image/jpeg");
    expect(response.headers["cache-control"]).toBe("private, no-store");
    expect(findPhotoFile).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "photo-1", bookingId: "booking-1" } }));

    findPhotoFile.mockResolvedValueOnce(null);
    expect((await get("/api/v1/coordinator/bookings/booking-1/photos/nope/file")).status).toBe(404);
  });

  it("is hidden from guides and hikers", async () => {
    userLookup.mockResolvedValueOnce(guideUser as never);
    expect((await get("/api/v1/coordinator/bookings/booking-1/photos")).status).toBe(403);
    userLookup.mockResolvedValueOnce({ ...guideUser, role: "HIKER" } as never);
    expect((await get("/api/v1/coordinator/bookings/booking-1/photos/photo-1/file")).status).toBe(403);
    expect(findBooking).not.toHaveBeenCalled();
    expect(findPhotoFile).not.toHaveBeenCalled();
  });
});

describe("Coordinator sees the groups on the trail", () => {
  it("lists started treks with when they started, without positions", async () => {
    userLookup.mockResolvedValue(coordinator as never);
    listBookings.mockResolvedValueOnce([{
      id: "booking-1",
      trekStartedAt: new Date("2026-11-01T01:00:00Z"),
      trail: { id: "trail-1", slug: "sulfatara", name: "Sulfatara" },
      guide: { id: "g-juan", user: { fullName: "Juan" } },
      _count: { participants: 3 },
    }] as never);
    const response = await get("/api/v1/coordinator/live-treks");
    expect(response.status).toBe(200);
    expect(response.body.items).toEqual([{
      bookingId: "booking-1",
      trail: { id: "trail-1", slug: "sulfatara", name: "Sulfatara" },
      guide: { id: "g-juan", fullName: "Juan" },
      trekStartedAt: "2026-11-01T01:00:00.000Z",
      participantCount: 3,
    }]);
    expect(listBookings).toHaveBeenCalledWith(expect.objectContaining({ where: { status: "IN_PROGRESS" }, orderBy: { trekStartedAt: "asc" } }));
  });

  it("is only for coordinators", async () => {
    userLookup.mockResolvedValue(guideUser as never);
    expect((await get("/api/v1/coordinator/live-treks")).status).toBe(403);
  });
});
