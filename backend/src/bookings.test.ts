import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./lib/firebase-admin.js", () => ({ firebaseAuth: { verifyIdToken: vi.fn() } }));
vi.mock("./lib/prisma.js", () => ({
  prisma: {
    trailRestriction: { findFirst: vi.fn(), findMany: vi.fn() },
    user: { findUnique: vi.fn() },
    trail: { findFirst: vi.fn() },
    guide: { count: vi.fn() },
    booking: { create: vi.fn(), findMany: vi.fn(), findFirst: vi.fn(), findUnique: vi.fn(), findUniqueOrThrow: vi.fn(), updateMany: vi.fn() },
    paymentReceipt: { create: vi.fn(), findFirst: vi.fn(), updateMany: vi.fn() },
    $transaction: vi.fn(),
  },
}));

import { app } from "./app.js";
import { CURRENT_WAIVER_VERSION } from "./lib/agreements.js";
import { firebaseAuth } from "./lib/firebase-admin.js";
import { prisma } from "./lib/prisma.js";

const verify = vi.mocked(firebaseAuth.verifyIdToken);
const userLookup = vi.mocked(prisma.user.findUnique);
const trailLookup = vi.mocked(prisma.trail.findFirst);
const tx = {
  guide: { count: vi.mocked(prisma.guide.count) },
  trailRestriction: { findFirst: vi.mocked(prisma.trailRestriction.findFirst) },
  booking: {
    create: vi.mocked(prisma.booking.create),
    findFirst: vi.mocked(prisma.booking.findFirst),
    findUnique: vi.mocked(prisma.booking.findUnique),
    findUniqueOrThrow: vi.mocked(prisma.booking.findUniqueOrThrow),
    updateMany: vi.mocked(prisma.booking.updateMany),
  },
  paymentReceipt: {
    create: vi.mocked(prisma.paymentReceipt.create),
    findFirst: vi.mocked(prisma.paymentReceipt.findFirst),
    updateMany: vi.mocked(prisma.paymentReceipt.updateMany),
  },
};
// Smallest file with a PNG signature; content is not otherwise checked.
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
type Upload = { receipt?: Buffer | null; filename?: string; referenceNumber?: string };
// Sends the booking the way the web app does: JSON in "booking" plus the screenshot.
const postBooking = (body: Record<string, unknown>, { receipt = PNG, filename = "receipt.png", referenceNumber }: Upload = {}) => {
  let req = request(app).post("/api/v1/bookings").set("Authorization", "Bearer token").field("booking", JSON.stringify(body));
  if (referenceNumber !== undefined) req = req.field("referenceNumber", referenceNumber);
  return receipt ? req.attach("receipt", receipt, filename) : req;
};
const transaction = vi.mocked(prisma.$transaction);
const owner = { id: "owner-1", fullName: "Hiker One", email: "hiker@example.com", age: 28, role: "HIKER" };
const booking = (overrides: Record<string, unknown> = {}) => ({
  id: "booking-1", trailId: "trl_sulfatara", trail: { id: "trl_sulfatara", name: "Sulfatara", guideCount: 1 }, scheduledDate: "2026-11-20", scheduledTime: "08:00",
  packagePrice: 550, downpaymentAmount: 275, status: "PENDING_CONFIRMATION", downpaymentStatus: "PENDING_VERIFICATION",
  createdAt: new Date("2026-10-07T00:00:00Z"), updatedAt: new Date("2026-10-07T00:00:00Z"),
  participants: [{ id: "participant-owner", kind: "BOOKING_OWNER", name: "Hiker One", age: 28, address: "Ormoc" }], ...overrides,
});
const createBody = (additionalParticipants: unknown[] = []) => ({ trailId: "trl_sulfatara", scheduledDate: "2026-11-20", scheduledTime: "08:00", ownerDetails: { address: "Ormoc City" }, additionalParticipants, paymentOption: "DOWNPAYMENT", acceptedWaiverVersion: CURRENT_WAIVER_VERSION });

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(prisma.trailRestriction.findMany).mockResolvedValue([] as never);
  verify.mockResolvedValue({ uid: "verified-uid" } as never);
  userLookup.mockResolvedValue(owner as never);
  trailLookup.mockResolvedValue({ id: "trl_sulfatara", packagePrice: 550, garbageFee: 0, environmentalFee: 0, entranceFeePerPerson: 0 } as never);
  transaction.mockImplementation(async (callback: any) => callback(tx) as never);
  tx.guide.count.mockResolvedValue(1 as never);
  // 2026-11-10 08:30 in Manila, so the 2026-11-20 bookings below are in the future.
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-11-10T00:30:00Z"));
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe("Booking Foundation", () => {
  it("creates a booking with authenticated ownership and authoritative values", async () => {
    tx.booking.create.mockResolvedValue(booking() as never);
    const response = await postBooking({
      ...createBody(), ownerId: "attacker", userId: "attacker", firebaseUid: "attacker", role: "COORDINATOR", price: 1,
      status: "CONFIRMED", downpaymentStatus: "VERIFIED", guideId: "guide-1", trail: "other trail", participantCount: 99,
    });
    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({ status: "PENDING_CONFIRMATION", downpaymentStatus: "PENDING_VERIFICATION", trail: { id: "trl_sulfatara", name: "Sulfatara" }, participantCount: 1,
      package: { price: { amount: 550, currency: "PHP" } }, paymentRequirement: { downpaymentPercent: 50, amount: 275, currency: "PHP" },
      participants: [{ kind: "BOOKING_OWNER", name: "Hiker One" }] });
    expect(tx.booking.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ ownerId: "owner-1", trailId: "trl_sulfatara", packagePrice: 550, downpaymentAmount: 275, status: "PENDING_CONFIRMATION", downpaymentStatus: "PENDING_VERIFICATION" }) }));
  });

  it("accepts four additional participants and rejects a fifth", async () => {
    const people = Array.from({ length: 4 }, (_, index) => ({ name: `Person ${index}`, age: 20, address: "Ormoc" }));
    tx.booking.create.mockResolvedValue(booking({ participants: [...booking().participants, ...people.map((person, i) => ({ id: `p${i}`, kind: "ADDITIONAL_PARTICIPANT", ...person }))] }) as never);
    expect((await postBooking(createBody(people))).status).toBe(201);
    const response = await postBooking(createBody([...people, people[0]]));
    expect(response.status).toBe(422);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
    expect(tx.booking.create).toHaveBeenCalledTimes(1);
  });

  it("stores participant emails for certificates, with the owner's from their profile", async () => {
    tx.booking.create.mockResolvedValue(booking() as never);
    const response = await postBooking(createBody([{ name: "Two", age: 20, address: "Ormoc", email: " Two@Example.com " }, { name: "Three", age: 21, address: "Ormoc", email: "" }]));
    expect(response.status).toBe(201);
    expect((tx.booking.create.mock.calls[0]![0] as any).data.participants.create).toEqual([
      expect.objectContaining({ kind: "BOOKING_OWNER", email: "hiker@example.com" }),
      expect.objectContaining({ name: "Two", email: "two@example.com" }),
      expect.objectContaining({ name: "Three", email: null }),
    ]);
  });

  it("stores participants' name parts and builds their full name", async () => {
    tx.booking.create.mockResolvedValue(booking() as never);
    const response = await postBooking(createBody([
      { firstName: " Maria ", middleName: "Santos", lastName: "Dela  Cruz", suffix: "Jr.", age: 20, address: "Ormoc" },
      { firstName: "Ben", middleName: " ", lastName: "Reyes", age: 21, address: "Ormoc" },
    ]));
    expect(response.status).toBe(201);
    const [, maria, ben] = (tx.booking.create.mock.calls[0]![0] as any).data.participants.create;
    expect(maria).toMatchObject({ name: "Maria Santos Dela Cruz Jr.", firstName: "Maria", middleName: "Santos", lastName: "Dela Cruz", suffix: "Jr." });
    expect(ben).toMatchObject({ name: "Ben Reyes", firstName: "Ben", middleName: null, lastName: "Reyes", suffix: null });
  });

  it("reports each bad participant name part", async () => {
    const response = await postBooking(createBody([{ firstName: " ", middleName: "M".repeat(51), suffix: 3, age: 20, address: "Ormoc" }]));
    expect(response.status).toBe(422);
    expect(response.body.error.details).toEqual([
      { field: "additionalParticipants.0.firstName", code: "REQUIRED", message: "First name is required." },
      { field: "additionalParticipants.0.middleName", code: "TOO_LONG", message: "Middle name must be at most 50 characters." },
      { field: "additionalParticipants.0.lastName", code: "REQUIRED", message: "Last name is required." },
      { field: "additionalParticipants.0.suffix", code: "INVALID_TYPE", message: "Suffix must be text." },
    ]);
    expect(tx.booking.create).not.toHaveBeenCalled();
  });

  it("rejects an invalid participant email", async () => {
    const response = await postBooking(createBody([{ name: "Two", age: 20, address: "Ormoc", email: "two@" }]));
    expect(response.status).toBe(422);
    expect(response.body.error.details).toContainEqual(expect.objectContaining({ field: "additionalParticipants.0.email", code: "INVALID_EMAIL" }));
    expect(tx.booking.create).not.toHaveBeenCalled();
  });

  it("validates schedule and all owner/participant fields", async () => {
    const response = await postBooking({
      scheduledDate: "2026-02-30", scheduledTime: "25:90", ownerDetails: { age: 0, address: " " }, additionalParticipants: [{ name: " ", age: "4", address: "" }],
    });
    expect(response.status).toBe(422);
    expect(response.body.error.details.length).toBeGreaterThanOrEqual(7);
    expect(tx.booking.create).not.toHaveBeenCalled();
  });

  it("requires a trail selection", async () => {
    const { trailId: _omitted, ...body } = createBody();
    const response = await postBooking(body);
    expect(response.status).toBe(422);
    expect(response.body.error.details).toContainEqual(expect.objectContaining({ field: "trailId", code: "REQUIRED" }));
    expect(tx.booking.create).not.toHaveBeenCalled();
  });

  it("takes the owner's age from their profile and ignores a client-sent age", async () => {
    tx.booking.create.mockResolvedValue(booking() as never);
    const response = await postBooking({ ...createBody(), ownerDetails: { age: 5, address: "Ormoc City" } });
    expect(response.status).toBe(201);
    expect((tx.booking.create.mock.calls[0]![0] as any).data.participants.create[0]).toMatchObject({ kind: "BOOKING_OWNER", age: 28 });
  });

  it("works out the owner's age from their birthdate", async () => {
    tx.booking.create.mockResolvedValue(booking() as never);
    const birthYear = new Date().getUTCFullYear() - 40;
    userLookup.mockResolvedValue({ ...owner, birthDate: `${birthYear}-01-01`, age: null } as never);
    expect((await postBooking(createBody())).status).toBe(201);
    expect((tx.booking.create.mock.calls[0]![0] as any).data.participants.create[0]).toMatchObject({ kind: "BOOKING_OWNER", age: 40 });
  });

  it("refuses an account with no birthdate or saved age", async () => {
    userLookup.mockResolvedValue({ ...owner, age: null } as never);
    const response = await postBooking({ ...createBody(), ownerDetails: { age: 30, address: "Ormoc City" } });
    expect(response.status).toBe(422);
    expect(response.body.error.details).toContainEqual(expect.objectContaining({ field: "ownerAge", code: "PROFILE_AGE_MISSING" }));
    expect(tx.booking.create).not.toHaveBeenCalled();
  });

  it("requires the booking owner to be 18 or older", async () => {
    userLookup.mockResolvedValue({ ...owner, age: 17 } as never);
    const minor = await postBooking(createBody());
    expect(minor.status).toBe(422);
    expect(minor.body.error.details).toContainEqual(expect.objectContaining({ field: "ownerAge", code: "OWNER_UNDERAGE" }));
    expect(tx.booking.create).not.toHaveBeenCalled();

    userLookup.mockResolvedValue({ ...owner, age: 18 } as never);
    tx.booking.create.mockResolvedValue(booking() as never);
    const adult = await postBooking(createBody());
    expect(adult.status).toBe(201);
  });

  it("requires every additional participant to be 18 or older", async () => {
    const minor = await postBooking(createBody([{ name: "Adult", age: 18, address: "Ormoc" }, { name: "Teen", age: 17, address: "Ormoc" }]));
    expect(minor.status).toBe(422);
    expect(minor.body.error.details).toEqual([expect.objectContaining({ field: "additionalParticipants.1.age", code: "PARTICIPANT_UNDERAGE" })]);
    expect(tx.booking.create).not.toHaveBeenCalled();

    tx.booking.create.mockResolvedValue(booking() as never);
    const adults = await postBooking(createBody([{ name: "Adult", age: 18, address: "Ormoc" }]));
    expect(adults.status).toBe(201);
  });

  it("records the trek waiver the owner accepted for the group", async () => {
    tx.booking.create.mockResolvedValue(booking() as never);
    const response = await postBooking(createBody());
    expect(response.status).toBe(201);
    expect(tx.booking.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ waiverAcceptedAt: expect.any(Date), waiverVersion: CURRENT_WAIVER_VERSION }) }));
  });

  it.each([["missing", undefined], ["outdated", "2000-01-01"]])("requires the current trek waiver, rejecting one that is %s", async (_label, acceptedWaiverVersion) => {
    const response = await postBooking({ ...createBody(), acceptedWaiverVersion });
    expect(response.status).toBe(422);
    expect(response.body.error.details).toContainEqual(expect.objectContaining({ field: "acceptedWaiverVersion", code: "WAIVER_NOT_ACCEPTED" }));
    expect(tx.booking.create).not.toHaveBeenCalled();
  });

  it("rejects trails outside the active catalog", async () => {
    trailLookup.mockResolvedValue(null);
    const response = await postBooking({ ...createBody(), trailId: "unknown-trail" });
    expect(response.status).toBe(422);
    expect(response.body.error.details).toContainEqual(expect.objectContaining({ field: "trailId", code: "UNSUPPORTED_TRAIL" }));
    expect(trailLookup).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "unknown-trail", isActive: true } }));
    expect(tx.booking.create).not.toHaveBeenCalled();
  });

  it("adds the flat fees and a per-person entrance fee for a five-person group", async () => {
    trailLookup.mockResolvedValue({ id: "trl_mt_malingatong", packagePrice: 680, garbageFee: 20, environmentalFee: 30, entranceFeePerPerson: 50 } as never);
    tx.booking.create.mockResolvedValue(booking({ packagePrice: 680, garbageFee: 20, environmentalFee: 30, entranceFee: 250, downpaymentAmount: 490, paymentOption: "FULL" }) as never);
    const others = [1, 2, 3, 4].map((n) => ({ name: `Hiker ${n}`, age: 30, address: "Ormoc City" }));
    const response = await postBooking({ ...createBody(others), trailId: "trl_mt_malingatong", paymentOption: "FULL" });
    expect(response.status).toBe(201);
    expect(tx.booking.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({
      packagePrice: 680, garbageFee: 20, environmentalFee: 30, entranceFee: 250, downpaymentAmount: 490,
      paymentReceipts: { create: [expect.objectContaining({ amount: 980 })] },
    }) }));
    expect(response.body.payment).toMatchObject({ fees: { garbage: 20, environmental: 30, entrance: 250 }, totalAmount: 980, amountDueOnline: 980, balanceDueOnSite: 0 });
  });

  it("snapshots the selected trail's price and downpayment", async () => {
    trailLookup.mockResolvedValue({ id: "trl_other", packagePrice: 1200, garbageFee: 0, environmentalFee: 0, entranceFeePerPerson: 0 } as never);
    tx.booking.create.mockResolvedValue(booking({ trailId: "trl_other", trail: { id: "trl_other", name: "Other Trail", guideCount: 2 }, packagePrice: 1200, downpaymentAmount: 600 }) as never);
    const response = await postBooking({ ...createBody(), trailId: "trl_other", price: 1 });
    expect(response.status).toBe(201);
    expect(tx.booking.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ trailId: "trl_other", packagePrice: 1200, downpaymentAmount: 600 }) }));
    expect(response.body).toMatchObject({ trail: { id: "trl_other", name: "Other Trail" }, package: { price: { amount: 1200 }, guideCount: 2 }, paymentRequirement: { amount: 600 } });
  });

  it("lists and retrieves only bookings owned by the verified profile", async () => {
    vi.mocked(prisma.booking.findMany).mockResolvedValue([booking()] as never);
    const list = await request(app).get("/api/v1/bookings?ownerId=other").set("Authorization", "Bearer token");
    expect(list.status).toBe(200);
    expect(prisma.booking.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { ownerId: "owner-1" } }));
    vi.mocked(prisma.booking.findFirst).mockResolvedValue(null);
    const detail = await request(app).get("/api/v1/bookings/other-booking").set("Authorization", "Bearer token");
    expect(detail.status).toBe(404);
    expect(detail.body.error.code).toBe("BOOKING_NOT_FOUND");
    expect(prisma.booking.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "other-booking", ownerId: "owner-1" } }));
    vi.mocked(prisma.booking.findFirst).mockResolvedValue(booking() as never);
    const owned = await request(app).get("/api/v1/bookings/booking-1").set("Authorization", "Bearer token");
    expect(owned.status).toBe(200);
    expect(owned.body.id).toBe("booking-1");
  });

  it("reschedules an owned confirmed booking in place, retaining verified credit", async () => {
    tx.booking.updateMany.mockResolvedValue({ count: 1 } as never);
    tx.booking.findFirst.mockResolvedValue(booking({ status: "PENDING_CONFIRMATION", downpaymentStatus: "VERIFIED", scheduledDate: "2026-11-21" }) as never);
    const response = await request(app).post("/api/v1/bookings/booking-1/reschedule").set("Authorization", "Bearer token").send({ scheduledDate: "2026-11-21", scheduledTime: "09:00", trailId: "trl_other", packagePrice: 1 });
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ id: "booking-1", status: "PENDING_CONFIRMATION", downpaymentStatus: "VERIFIED", trail: { id: "trl_sulfatara" }, paymentRequirement: { amount: 275 } });
    expect(tx.booking.updateMany).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "booking-1", ownerId: "owner-1", status: "CONFIRMED" },
      data: { scheduledDate: "2026-11-21", scheduledTime: "09:00", status: "PENDING_CONFIRMATION" } }));
  });

  it("does not allow rescheduling another owner's booking", async () => {
    tx.booking.updateMany.mockResolvedValue({ count: 0 } as never);
    tx.booking.findFirst.mockResolvedValue(null);
    const response = await request(app).post("/api/v1/bookings/other/reschedule").set("Authorization", "Bearer token").send({ scheduledDate: "2026-11-21", scheduledTime: "09:00" });
    expect(response.status).toBe(404);
  });

  it("requires coordinator role regardless of client role fields and accepts the submitted receipt", async () => {
    const hikerAttempt = await request(app).post("/api/v1/bookings/booking-1/confirm").set("Authorization", "Bearer token").send({ role: "COORDINATOR" });
    expect(hikerAttempt.status).toBe(403);
    expect(tx.booking.updateMany).not.toHaveBeenCalled();
    userLookup.mockResolvedValueOnce({ ...owner, id: "coordinator-1", role: "COORDINATOR" } as never);
    tx.booking.findUnique.mockResolvedValue({ status: "PENDING_CONFIRMATION", downpaymentStatus: "PENDING_VERIFICATION", paymentReceipts: [{ id: "receipt-1", status: "SUBMITTED" }] } as never);
    tx.booking.updateMany.mockResolvedValue({ count: 1 } as never);
    tx.paymentReceipt.updateMany.mockResolvedValue({ count: 1 } as never);
    tx.booking.findUniqueOrThrow.mockResolvedValue(booking({ status: "CONFIRMED", downpaymentStatus: "VERIFIED" }) as never);
    const response = await request(app).post("/api/v1/bookings/booking-1/confirm").set("Authorization", "Bearer token").send({ role: "HIKER", amount: 1, verified: false });
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ status: "CONFIRMED", downpaymentStatus: "VERIFIED" });
    expect(tx.booking.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: "booking-1", status: "PENDING_CONFIRMATION", downpaymentStatus: "PENDING_VERIFICATION" },
      data: { status: "CONFIRMED", downpaymentStatus: "VERIFIED" },
    }));
    expect(tx.paymentReceipt.updateMany).toHaveBeenCalledWith({
      where: { id: "receipt-1", status: "SUBMITTED" },
      data: { status: "ACCEPTED", reviewedAt: expect.any(Date), reviewedById: "coordinator-1" },
    });
  });

  it("reconfirms a rescheduled booking on its kept payment without a new receipt", async () => {
    userLookup.mockResolvedValueOnce({ ...owner, role: "COORDINATOR" } as never);
    tx.booking.findUnique.mockResolvedValue({ status: "PENDING_CONFIRMATION", downpaymentStatus: "VERIFIED", paymentReceipts: [{ id: "receipt-1", status: "ACCEPTED" }] } as never);
    tx.booking.updateMany.mockResolvedValue({ count: 1 } as never);
    tx.booking.findUniqueOrThrow.mockResolvedValue(booking({ status: "CONFIRMED", downpaymentStatus: "VERIFIED" }) as never);
    const response = await request(app).post("/api/v1/bookings/booking-1/confirm").set("Authorization", "Bearer token");
    expect(response.status).toBe(200);
    expect(tx.paymentReceipt.updateMany).not.toHaveBeenCalled();
  });

  it.each([
    ["no receipt", { downpaymentStatus: "PENDING_VERIFICATION", paymentReceipts: [] }],
    ["a rejected receipt", { downpaymentStatus: "REJECTED", paymentReceipts: [{ id: "receipt-1", status: "REJECTED" }] }],
  ])("refuses to confirm a booking with %s", async (_label, payment) => {
    userLookup.mockResolvedValueOnce({ ...owner, role: "COORDINATOR" } as never);
    tx.booking.findUnique.mockResolvedValue({ status: "PENDING_CONFIRMATION", ...payment } as never);
    const response = await request(app).post("/api/v1/bookings/booking-1/confirm").set("Authorization", "Bearer token");
    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("BOOKING_NOT_CONFIRMABLE");
    expect(tx.booking.updateMany).not.toHaveBeenCalled();
  });

  it("reports missing profiles, missing tokens, and nonconfirmable bookings safely", async () => {
    const missingAuth = await request(app).get("/api/v1/bookings");
    expect(missingAuth.status).toBe(401);
    verify.mockRejectedValueOnce(new Error("invalid Firebase token"));
    const invalidAuth = await request(app).get("/api/v1/bookings").set("Authorization", "Bearer invalid");
    expect(invalidAuth.status).toBe(401);
    userLookup.mockResolvedValueOnce(null);
    const missingProfile = await request(app).get("/api/v1/bookings").set("Authorization", "Bearer token");
    expect(missingProfile.status).toBe(404);
    expect(missingProfile.body.error.code).toBe("PROFILE_NOT_FOUND");
    userLookup.mockResolvedValueOnce({ ...owner, role: "COORDINATOR" } as never);
    tx.booking.updateMany.mockResolvedValue({ count: 0 } as never);
    tx.booking.findUnique.mockResolvedValue({ id: "booking-1" } as never);
    const response = await request(app).post("/api/v1/bookings/booking-1/confirm").set("Authorization", "Bearer token");
    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("BOOKING_NOT_CONFIRMABLE");
  });
});

describe("Trail restrictions on hiker bookings", () => {
  const closure = { startDate: "2026-11-20", endDate: "2026-11-21", type: "MAINTENANCE", reason: "Heavy rain advisory" };

  it("refuses a booking on a trail closed that date", async () => {
    tx.trailRestriction.findFirst.mockResolvedValue(closure as never);
    const response = await postBooking(createBody());
    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("TRAIL_RESTRICTED");
    expect(tx.trailRestriction.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: { trailId: "trl_sulfatara", liftedAt: null, startDate: { lte: "2026-11-20" }, endDate: { gte: "2026-11-20" } },
    }));
    expect(tx.booking.create).not.toHaveBeenCalled();
  });

  it("refuses rescheduling onto a closed date and leaves the booking unchanged", async () => {
    tx.booking.findFirst.mockResolvedValue({ trailId: "trl_sulfatara" } as never);
    tx.trailRestriction.findFirst.mockResolvedValue(closure as never);
    const response = await request(app).post("/api/v1/bookings/booking-1/reschedule").set("Authorization", "Bearer token").send({ scheduledDate: "2026-11-21", scheduledTime: "09:00" });
    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("TRAIL_RESTRICTED");
    expect(tx.booking.updateMany).not.toHaveBeenCalled();
  });

  it("shows the restriction on an existing booking for that date, and null otherwise", async () => {
    vi.mocked(prisma.booking.findMany).mockResolvedValue([booking(), booking({ id: "booking-2", scheduledDate: "2026-12-01" })] as never);
    vi.mocked(prisma.trailRestriction.findMany).mockResolvedValue([{ trailId: "trl_sulfatara", ...closure }] as never);
    const response = await request(app).get("/api/v1/bookings").set("Authorization", "Bearer token");
    expect(response.status).toBe(200);
    expect(response.body.items[0].trailRestriction).toEqual(closure);
    expect(response.body.items[1].trailRestriction).toBeNull();
  });
});

describe("Booking at least a day ahead", () => {
  it("refuses a booking for today", async () => {
    const response = await postBooking({ ...createBody(), scheduledDate: "2026-11-10" });
    expect(response.status).toBe(422);
    expect(response.body.error.details).toContainEqual(expect.objectContaining({ field: "scheduledDate", code: "DATE_TOO_SOON" }));
    expect(tx.booking.create).not.toHaveBeenCalled();
  });

  it("refuses a past date", async () => {
    const response = await postBooking({ ...createBody(), scheduledDate: "2026-11-01" });
    expect(response.status).toBe(422);
    expect(response.body.error.details).toContainEqual(expect.objectContaining({ field: "scheduledDate", code: "DATE_TOO_SOON" }));
  });

  it("accepts tomorrow", async () => {
    tx.booking.create.mockResolvedValue(booking({ scheduledDate: "2026-11-11" }) as never);
    expect((await postBooking({ ...createBody(), scheduledDate: "2026-11-11" })).status).toBe(201);
  });

  it("accepts today when same-day booking is turned on for development", async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("ALLOW_SAME_DAY_BOOKING", "true");
    tx.booking.create.mockResolvedValue(booking({ scheduledDate: "2026-11-10" }) as never);
    expect((await postBooking({ ...createBody(), scheduledDate: "2026-11-10" })).status).toBe(201);
  });

  it("refuses rescheduling onto today", async () => {
    const response = await request(app).post("/api/v1/bookings/booking-1/reschedule").set("Authorization", "Bearer token").send({ scheduledDate: "2026-11-10", scheduledTime: "09:00" });
    expect(response.status).toBe(422);
    expect(response.body.error.details).toContainEqual(expect.objectContaining({ field: "scheduledDate", code: "DATE_TOO_SOON" }));
    expect(tx.booking.updateMany).not.toHaveBeenCalled();
  });

  it("tells the hiker the earliest date a booking can be moved to", async () => {
    tx.booking.findFirst.mockResolvedValue(booking() as never);
    const response = await request(app).get("/api/v1/bookings/booking-1").set("Authorization", "Bearer token");
    expect(response.body.earliestBookingDate).toBe("2026-11-11");
  });
});

describe("Trek start hours", () => {
  const reschedule = (scheduledTime: string) => request(app).post("/api/v1/bookings/booking-1/reschedule").set("Authorization", "Bearer token").send({ scheduledDate: "2026-11-21", scheduledTime });
  const outsideHours = expect.objectContaining({ field: "scheduledTime", code: "TIME_OUTSIDE_HOURS" });

  it.each(["08:00", "10:30", "13:00"])("accepts a booking that starts at %s", async (scheduledTime) => {
    tx.booking.create.mockResolvedValue(booking({ scheduledTime }) as never);
    expect((await postBooking({ ...createBody(), scheduledTime })).status).toBe(201);
  });

  it.each(["00:00", "07:59", "13:01", "14:00", "19:00"])("refuses a booking that starts at %s", async (scheduledTime) => {
    const response = await postBooking({ ...createBody(), scheduledTime });
    expect(response.status).toBe(422);
    expect(response.body.error.details).toEqual([outsideHours]);
    expect(tx.booking.create).not.toHaveBeenCalled();
  });

  it("refuses rescheduling to the afternoon and leaves the booking unchanged", async () => {
    const response = await reschedule("14:00");
    expect(response.status).toBe(422);
    expect(response.body.error.details).toEqual([outsideHours]);
    expect(tx.booking.updateMany).not.toHaveBeenCalled();
  });
});

describe("Cancelling a booking", () => {
  const cancel = (id = "booking-1") => request(app).post(`/api/v1/bookings/${id}/cancel`).set("Authorization", "Bearer token");
  const current = (state: Record<string, unknown>) => tx.booking.findFirst.mockResolvedValueOnce(state as never);

  it("cancels a confirmed downpayment booking without a refund", async () => {
    current({ status: "CONFIRMED", paymentOption: "DOWNPAYMENT" });
    tx.booking.updateMany.mockResolvedValue({ count: 1 } as never);
    tx.booking.findFirst.mockResolvedValueOnce(booking({ status: "CANCELLED", downpaymentStatus: "VERIFIED", cancelledAt: new Date("2026-11-10T00:30:00Z") }) as never);
    const response = await cancel();
    expect(response.status).toBe(200);
    expect(response.body.status).toBe("CANCELLED");
    expect(response.body.cancelledAt).toBe("2026-11-10T00:30:00.000Z");
    expect(tx.booking.updateMany).toHaveBeenCalledWith({
      where: { id: "booking-1", ownerId: "owner-1", paymentOption: "DOWNPAYMENT", status: { in: ["PENDING_CONFIRMATION", "CONFIRMED"] } },
      data: { status: "CANCELLED", cancelledAt: new Date("2026-11-10T00:30:00Z") },
    });
    expect(tx.paymentReceipt.updateMany).not.toHaveBeenCalled();
  });

  it("cancels a downpayment booking whose receipt is still under review", async () => {
    current({ status: "PENDING_CONFIRMATION", paymentOption: "DOWNPAYMENT" });
    tx.booking.updateMany.mockResolvedValue({ count: 1 } as never);
    tx.booking.findFirst.mockResolvedValueOnce(booking({ status: "CANCELLED" }) as never);
    const response = await cancel();
    expect(response.status).toBe(200);
    expect(response.body.status).toBe("CANCELLED");
  });

  it("refuses to cancel a booking paid in full", async () => {
    current({ status: "CONFIRMED", paymentOption: "FULL" });
    const response = await cancel();
    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("CANCEL_NOT_ALLOWED");
    expect(response.body.error.message).toBe("Bookings paid in full can't be cancelled. You can reschedule instead.");
    expect(tx.booking.updateMany).not.toHaveBeenCalled();
  });

  it.each(["CHECKED_IN", "GUIDE_ASSIGNED", "IN_PROGRESS", "COMPLETED", "CANCELLED"])("refuses to cancel a %s booking", async (status) => {
    current({ status, paymentOption: "DOWNPAYMENT" });
    const response = await cancel();
    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("CANCEL_NOT_ALLOWED");
    expect(tx.booking.updateMany).not.toHaveBeenCalled();
  });

  it("refuses when the booking changes state before it is cancelled", async () => {
    current({ status: "CONFIRMED", paymentOption: "DOWNPAYMENT" });
    tx.booking.updateMany.mockResolvedValue({ count: 0 } as never);
    const response = await cancel();
    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("CANCEL_NOT_ALLOWED");
  });

  it("does not reveal another hiker's booking", async () => {
    tx.booking.findFirst.mockResolvedValueOnce(null as never);
    const response = await cancel("other");
    expect(response.status).toBe(404);
    expect(tx.booking.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "other", ownerId: "owner-1" } }));
    expect(tx.booking.updateMany).not.toHaveBeenCalled();
  });

  it("lets only hikers cancel", async () => {
    userLookup.mockResolvedValue({ ...owner, role: "COORDINATOR" } as never);
    const response = await cancel();
    expect(response.status).toBe(403);
    expect(tx.booking.updateMany).not.toHaveBeenCalled();
  });
});

describe("Guides on duty", () => {
  it("refuses a new booking while no guide is on duty", async () => {
    tx.guide.count.mockResolvedValue(0 as never);
    const response = await postBooking(createBody());
    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("NO_GUIDES_ON_DUTY");
    expect(tx.guide.count).toHaveBeenCalledWith({ where: { dutyStatus: { in: ["AVAILABLE", "ASSIGNED"] }, user: { deactivatedAt: null } } });
    expect(tx.booking.create).not.toHaveBeenCalled();
  });
});

describe("InstaPay payment receipts", () => {
  const coordinatorUser = { ...owner, id: "coordinator-1", role: "COORDINATOR" };

  it("stores the screenshot with the booking, for the amount of the chosen option", async () => {
    tx.booking.create.mockResolvedValue(booking({ paymentOption: "FULL" }) as never);
    const response = await postBooking({ ...createBody(), paymentOption: "FULL" }, { referenceNumber: "1234 567 890123" });
    expect(response.status).toBe(201);
    const data = (tx.booking.create.mock.calls[0]![0] as any).data;
    expect(data).toMatchObject({ paymentOption: "FULL", downpaymentAmount: 275, downpaymentStatus: "PENDING_VERIFICATION" });
    const [receipt] = data.paymentReceipts.create;
    expect(receipt).toMatchObject({ amount: 550, referenceNumber: "1234567890123", mimeType: "image/png", sizeBytes: PNG.length });
    expect(receipt.storedFileName).toMatch(/^[0-9a-f-]{36}\.png$/);
    expect(Buffer.from(receipt.file.create.data)).toEqual(PNG);
    expect(response.body.payment).toMatchObject({ option: "FULL", amountDueOnline: 550, balanceDueOnSite: 0, method: { provider: "INSTAPAY", qrImagePath: "/payments/instapay-qr.png" } });
  });

  it("charges the downpayment online and leaves the balance for check-in", async () => {
    tx.booking.create.mockResolvedValue(booking({ paymentOption: "DOWNPAYMENT", paymentReceipts: [{ id: "r1", amount: 275, status: "SUBMITTED", storedFileName: "secret.png", createdAt: new Date() }] }) as never);
    const response = await postBooking(createBody());
    expect(response.status).toBe(201);
    expect((tx.booking.create.mock.calls[0]![0] as any).data.paymentReceipts.create[0].amount).toBe(275);
    expect(response.body.payment).toMatchObject({ option: "DOWNPAYMENT", amountDueOnline: 275, balanceDueOnSite: 275, receipts: [{ id: "r1", amount: 275, status: "SUBMITTED" }] });
    expect(JSON.stringify(response.body)).not.toContain("secret.png");
  });

  it.each([
    ["missing", { receipt: null }, "RECEIPT_REQUIRED"],
    ["not an image", { receipt: Buffer.from("%PDF-1.7 not an image"), filename: "receipt.png" }, "UNSUPPORTED_FILE_TYPE"],
    ["too large", { receipt: Buffer.concat([PNG, Buffer.alloc(5 * 1024 * 1024)]) }, "RECEIPT_TOO_LARGE"],
  ])("refuses a booking whose receipt is %s", async (_label, upload, code) => {
    const response = await postBooking(createBody(), upload as Upload);
    expect(response.status).toBe(422);
    expect(response.body.error.details).toContainEqual(expect.objectContaining({ field: "receipt", code }));
    expect(tx.booking.create).not.toHaveBeenCalled();
  });

  it("requires a payment option and a well-formed optional reference number", async () => {
    const response = await postBooking({ ...createBody(), paymentOption: "HALF" }, { referenceNumber: "12345" });
    expect(response.status).toBe(422);
    expect(response.body.error.details).toEqual(expect.arrayContaining([
      expect.objectContaining({ field: "paymentOption", code: "INVALID_PAYMENT_OPTION" }),
      expect.objectContaining({ field: "referenceNumber", code: "INVALID_REFERENCE_NUMBER" }),
    ]));
  });

  it("answers 500 when the booking cannot be stored", async () => {
    tx.booking.create.mockRejectedValue(new Error("database down"));
    expect((await postBooking(createBody())).status).toBe(500);
  });

  it("lets the owner upload a new receipt only after a rejection", async () => {
    const reupload = () => request(app).post("/api/v1/bookings/booking-1/payment-receipt").set("Authorization", "Bearer token").attach("receipt", PNG, "again.png");
    tx.booking.findFirst.mockResolvedValue({ status: "PENDING_CONFIRMATION", downpaymentStatus: "PENDING_VERIFICATION", packagePrice: 550, downpaymentAmount: 275, paymentOption: "DOWNPAYMENT" } as never);
    const early = await reupload();
    expect(early.status).toBe(409);
    expect(early.body.error.code).toBe("RECEIPT_UPLOAD_NOT_ALLOWED");

    tx.booking.findFirst.mockResolvedValue({ status: "PENDING_CONFIRMATION", downpaymentStatus: "REJECTED", packagePrice: 550, downpaymentAmount: 275, paymentOption: "DOWNPAYMENT" } as never);
    tx.booking.updateMany.mockResolvedValue({ count: 1 } as never);
    tx.booking.findUniqueOrThrow.mockResolvedValue(booking() as never);
    const response = await reupload();
    expect(response.status).toBe(201);
    expect(tx.booking.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: "booking-1", ownerId: "owner-1", status: "PENDING_CONFIRMATION", downpaymentStatus: "REJECTED" },
      data: { downpaymentStatus: "PENDING_VERIFICATION" },
    }));
    expect(tx.paymentReceipt.create).toHaveBeenCalledWith({ data: expect.objectContaining({ bookingId: "booking-1", amount: 275, mimeType: "image/png" }) });
  });

  it("hides another hiker's booking when re-uploading", async () => {
    tx.booking.findFirst.mockResolvedValue(null);
    const response = await request(app).post("/api/v1/bookings/other/payment-receipt").set("Authorization", "Bearer token").attach("receipt", PNG, "r.png");
    expect(response.status).toBe(404);
    expect(tx.booking.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "other", ownerId: "owner-1" } }));
  });

  it("serves a receipt image only to the booking owner", async () => {
    tx.booking.create.mockResolvedValue(booking() as never);
    await postBooking(createBody());
    const { storedFileName, file } = (tx.booking.create.mock.calls[0]![0] as any).data.paymentReceipts.create[0];
    tx.paymentReceipt.findFirst.mockResolvedValue({ storedFileName, mimeType: "image/png", file: file.create } as never);
    const own = await request(app).get("/api/v1/bookings/booking-1/payment-receipts/r1/file").set("Authorization", "Bearer token").buffer(true).parse((res, done) => {
      const chunks: Buffer[] = [];
      res.on("data", (chunk: Buffer) => chunks.push(chunk));
      res.on("end", () => done(null, Buffer.concat(chunks)));
    });
    expect(own.status).toBe(200);
    expect(own.body).toEqual(PNG);
    expect(own.headers["content-type"]).toBe("image/png");
    expect(own.headers["cache-control"]).toBe("private, no-store");
    expect(tx.paymentReceipt.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "r1", bookingId: "booking-1", booking: { ownerId: "owner-1" } } }));

    tx.paymentReceipt.findFirst.mockResolvedValue(null);
    expect((await request(app).get("/api/v1/bookings/booking-1/payment-receipts/r1/file").set("Authorization", "Bearer token")).status).toBe(404);
    userLookup.mockResolvedValueOnce(coordinatorUser as never);
    expect((await request(app).get("/api/v1/bookings/booking-1/payment-receipts/r1/file").set("Authorization", "Bearer token")).status).toBe(403);
  });
});
