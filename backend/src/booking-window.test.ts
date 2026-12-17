import { afterEach, describe, expect, it, vi } from "vitest";

import { earliestBookingDate } from "./lib/booking-window.js";

afterEach(() => vi.unstubAllEnvs());

// 2026-12-17 20:00 UTC is already 2026-12-18 04:00 in Manila.
const lateEvening = new Date("2026-12-17T20:00:00Z");

describe("earliest booking date", () => {
  it("is tomorrow on the Manila calendar by default", () => {
    vi.stubEnv("ALLOW_SAME_DAY_BOOKING", "");
    expect(earliestBookingDate(lateEvening)).toBe("2026-12-19");
  });

  it("rolls over the end of the year", () => {
    expect(earliestBookingDate(new Date("2026-12-31T02:00:00Z"))).toBe("2027-01-01");
  });

  it("is today when same-day booking is turned on for development", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("ALLOW_SAME_DAY_BOOKING", "true");
    expect(earliestBookingDate(lateEvening)).toBe("2026-12-18");
  });

  it("ignores the same-day switch in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("ALLOW_SAME_DAY_BOOKING", "true");
    expect(earliestBookingDate(lateEvening)).toBe("2026-12-19");
  });
});
