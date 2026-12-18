import { describe, expect, it, vi } from "vitest";

import { formatTrekNumber, nextTrekNumber } from "./lib/trek-number.js";

describe("Trek numbers", () => {
  it("pads to four digits and grows past 9999", () => {
    expect(formatTrekNumber(2026, 1)).toBe("TRK-2026-0001");
    expect(formatTrekNumber(2026, 9999)).toBe("TRK-2026-9999");
    expect(formatTrekNumber(2026, 10000)).toBe("TRK-2026-10000");
  });

  it("increments the counter of the Manila year, not the UTC one", async () => {
    const upsert = vi.fn().mockResolvedValue({ year: 2027, lastNumber: 1 });
    // 00:30 on January 1, 2027 in Manila.
    const number = await nextTrekNumber({ trekNumberCounter: { upsert } } as never, new Date("2026-12-31T16:30:00Z"));
    expect(number).toBe("TRK-2027-0001");
    expect(upsert).toHaveBeenCalledWith({
      where: { year: 2027 },
      create: { year: 2027, lastNumber: 1 },
      update: { lastNumber: { increment: 1 } },
    });
  });
});
