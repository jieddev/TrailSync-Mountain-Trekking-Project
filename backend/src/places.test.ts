import request from "supertest";
import { describe, expect, it, vi } from "vitest";

vi.mock("./lib/firebase-admin.js", () => ({ firebaseAuth: { verifyIdToken: vi.fn() } }));
vi.mock("./lib/prisma.js", () => ({ prisma: {} }));

import { app } from "./app.js";
import { searchPlaces } from "./lib/places.js";

const cabintan = { name: "Cabintan", within: "Ormoc City, Leyte" };

describe("searchPlaces", () => {
  it.each(["Cabintan", "cabin ormoc", "Brgy. Cabintan, Ormoc City"])("finds the barangay for %s", async (query) => {
    expect((await searchPlaces(query))[0]).toEqual(cabintan);
  });

  it.each([
    ["ormoc", { name: "Ormoc City", within: "Leyte" }],
    ["City of Tacloban", { name: "Tacloban City", within: "" }],
    ["quezon city", { name: "Quezon City", within: "Metro Manila" }],
    ["las pinas", { name: "Las Piñas City", within: "Metro Manila" }],
    ["pob kananga", { name: "Poblacion", within: "Kananga, Leyte" }],
  ])("puts the best match for %s first", async (query, place) => {
    expect((await searchPlaces(query))[0]).toEqual(place);
  });

  it("matches barangay numbers in full", async () => {
    const places = await searchPlaces("Barangay 100 Tacloban");
    expect(places.map((place) => place.name)).toEqual(["Barangay 100"]);
  });

  it("returns at most six places, and none for short or unknown text", async () => {
    expect(await searchPlaces("san")).toHaveLength(6);
    for (const query of ["or", "---", "zzzzzz"]) expect(await searchPlaces(query)).toEqual([]);
  });
});

describe("POST /api/v1/places/search", () => {
  it("returns places without signing in", async () => {
    const response = await request(app).post("/api/v1/places/search").send({ query: "cabintan" });
    expect(response.status).toBe(200);
    expect(response.body.items[0]).toEqual(cabintan);
  });

  it("rejects a query that is not text", async () => {
    const response = await request(app).post("/api/v1/places/search").send({ query: 5 });
    expect(response.status).toBe(422);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });
});
