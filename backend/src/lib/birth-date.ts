import { manilaToday } from "./manila-date.js";

const MAX_AGE = 120;

// Whole years from a YYYY-MM-DD birthdate to a YYYY-MM-DD date. Someone born on
// February 29 turns a year older on March 1 in other years.
export function ageOn(birthDate: string, date = manilaToday()) {
  const years = Number(date.slice(0, 4)) - Number(birthDate.slice(0, 4));
  return date.slice(5) < birthDate.slice(5) ? years - 1 : years;
}

// A real calendar date, not in the future and not over 120 years ago.
export function validBirthDate(value: unknown, today = manilaToday()): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.valueOf()) || date.toISOString().slice(0, 10) !== value) return false;
  return value <= today && ageOn(value, today) <= MAX_AGE;
}

// An account's age today. Accounts made before sign-up asked for a birthdate have only a saved age.
export function accountAge(user: { birthDate?: string | null; age: number | null }) {
  return user.birthDate ? ageOn(user.birthDate) : user.age;
}
