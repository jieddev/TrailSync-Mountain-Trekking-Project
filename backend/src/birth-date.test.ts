import { describe, expect, it } from "vitest";

import { accountAge, ageOn, validBirthDate } from "./lib/birth-date.js";

describe("ageOn", () => {
  it.each([
    ["2008-12-28", "2026-12-28", 18],
    ["2008-12-29", "2026-12-28", 17],
    ["2008-02-29", "2026-02-28", 17],
    ["2008-02-29", "2026-03-01", 18],
  ])("counts whole years from %s to %s", (birthDate, date, age) => {
    expect(ageOn(birthDate, date)).toBe(age);
  });
});

describe("validBirthDate", () => {
  it.each(["2000-02-29", "2026-12-28", "1906-12-28"])("accepts %s", (value) => {
    expect(validBirthDate(value, "2026-12-28")).toBe(true);
  });

  it.each([undefined, null, 28, "", "2001-02-29", "2000-13-01", "28/12/2000", "2026-12-29", "1905-12-28"])("rejects %j", (value) => {
    expect(validBirthDate(value, "2026-12-28")).toBe(false);
  });
});

describe("accountAge", () => {
  it("uses the birthdate, or the saved age of an older account", () => {
    expect(accountAge({ birthDate: "1990-01-01", age: null })).toBe(ageOn("1990-01-01"));
    expect(accountAge({ birthDate: null, age: 28 })).toBe(28);
    expect(accountAge({ birthDate: null, age: null })).toBeNull();
  });
});
