import { Router, type Request, type Response } from "express";

import { buildAnalytics, headCount, parseRange, rangeInstants, type DateRange } from "../lib/analytics.js";
import { fail } from "../lib/http-errors.js";
import { incidentResponse, incidentSelect } from "../lib/incidents.js";
import { prisma } from "../lib/prisma.js";
import { starCounts } from "../lib/trail-ratings.js";
import { requireFirebaseAuth } from "../middleware/require-firebase-auth.js";
import { requireRole } from "../middleware/require-role.js";

// Read-only tourism and operations analytics for a range of Manila dates
// (API_CONTRACT_V1.md §13).
export const coordinatorAnalyticsRouter = Router();
coordinatorAnalyticsRouter.use(requireFirebaseAuth, requireRole("COORDINATOR"));

// The requested range, or null once a 400 has been sent.
function readRange(request: Request, response: Response): DateRange | null {
  const range = parseRange(request.query);
  if (!("field" in range)) return range;
  fail(response, 400, "VALIDATION_ERROR", range.message, [{ field: range.field, code: "INVALID", message: range.message }]);
  return null;
}

coordinatorAnalyticsRouter.get("/", async (request, response) => {
  const range = readRange(request, response);
  if (!range) return;
  const scheduled = { scheduledDate: { gte: range.from, lte: range.to } };
  const { start, end } = rangeInstants(range);

  try {
    const [trails, guides, completedTreks, statusGroups, incidents, restrictions, ratings] = await Promise.all([
      prisma.trail.findMany({ select: { id: true, name: true, isActive: true }, orderBy: { name: "asc" } }),
      prisma.guide.findMany({
        where: { user: { role: "GUIDE" } },
        select: { id: true, user: { select: { fullName: true } } },
      }),
      prisma.booking.findMany({
        where: { status: "COMPLETED", ...scheduled },
        select: {
          scheduledDate: true,
          packagePrice: true,
          trailId: true,
          guideId: true,
          participants: { select: { kind: true, attendance: true } },
        },
      }),
      prisma.booking.groupBy({ by: ["status"], where: scheduled, _count: { _all: true } }),
      prisma.incident.findMany({
        where: { createdAt: { gte: start, lt: end } },
        select: { status: true, createdAt: true, acknowledgedAt: true, resolvedAt: true },
      }),
      prisma.trailRestriction.findMany({
        where: { startDate: { lte: range.to }, endDate: { gte: range.from } },
        select: { trailId: true, startDate: true, endDate: true, liftedAt: true },
      }),
      // Only current stars are stored, so a rating counts when it last changed.
      starCounts(prisma, { updatedAt: { gte: start, lt: end } }),
    ]);

    return response.status(200).json(
      buildAnalytics({
        range,
        trails,
        guides: guides.map((guide) => ({ id: guide.id, fullName: guide.user.fullName })),
        completedTreks,
        bookingsByStatus: statusGroups.map((group) => ({ status: group.status, count: group._count._all })),
        incidents,
        restrictions,
        ratings,
      }),
    );
  } catch (error) {
    request.log?.error({ requestId: request.id, err: error }, "Coordinator analytics failed");
    return fail(response, 500, "INTERNAL_SERVER_ERROR", "Could not retrieve analytics.");
  }
});

// The completed treks behind the visitor and trek totals, for the printable
// reports. Head counts only: printed reports carry no hiker details.
coordinatorAnalyticsRouter.get("/treks", async (request, response) => {
  const range = readRange(request, response);
  if (!range) return;
  try {
    const treks = await prisma.booking.findMany({
      where: { status: "COMPLETED", scheduledDate: { gte: range.from, lte: range.to } },
      select: {
        id: true,
        scheduledDate: true,
        scheduledTime: true,
        trekStartedAt: true,
        completedAt: true,
        trail: { select: { id: true, name: true } },
        guide: { select: { id: true, user: { select: { fullName: true } } } },
        participants: { select: { kind: true, attendance: true } },
      },
      orderBy: [{ scheduledDate: "asc" }, { scheduledTime: "asc" }],
    });
    return response.status(200).json({
      range,
      items: treks.map(({ guide, participants, ...trek }) => ({
        ...trek,
        guide: guide && { id: guide.id, fullName: guide.user.fullName },
        ...headCount(participants),
      })),
    });
  } catch (error) {
    request.log?.error({ requestId: request.id, err: error }, "Coordinator trek report failed");
    return fail(response, 500, "INTERNAL_SERVER_ERROR", "Could not retrieve the trek report.");
  }
});

// Every SOS raised in the range. The incidents page's list is capped and has no
// date filter, so a report cannot use it.
coordinatorAnalyticsRouter.get("/incidents", async (request, response) => {
  const range = readRange(request, response);
  if (!range) return;
  const { start, end } = rangeInstants(range);
  try {
    const incidents = await prisma.incident.findMany({
      where: { createdAt: { gte: start, lt: end } },
      select: incidentSelect,
      orderBy: { createdAt: "asc" },
    });
    return response.status(200).json({ range, items: incidents.map(incidentResponse) });
  } catch (error) {
    request.log?.error({ requestId: request.id, err: error }, "Coordinator incident report failed");
    return fail(response, 500, "INTERNAL_SERVER_ERROR", "Could not retrieve the incident report.");
  }
});
