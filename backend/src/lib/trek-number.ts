import type { Prisma } from "@prisma/client";

import { manilaToday } from "./manila-date.js";

// "TRK-2026-0001". Past 9999 treks in a year the number just gets longer.
export function formatTrekNumber(year: number, sequence: number) {
  return `TRK-${year}-${String(sequence).padStart(4, "0")}`;
}

// The next trek number for the Asia/Manila year of [now]. The count restarts
// each year. Incrementing the counter row is atomic and rolls back with the
// caller's transaction, so numbers are never shared or skipped.
export async function nextTrekNumber(tx: Prisma.TransactionClient, now: Date) {
  const year = Number(manilaToday(now).slice(0, 4));
  const { lastNumber } = await tx.trekNumberCounter.upsert({
    where: { year },
    create: { year, lastNumber: 1 },
    update: { lastNumber: { increment: 1 } },
  });
  return formatTrekNumber(year, lastNumber);
}
