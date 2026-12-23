import { Router } from "express";
import { fail } from "../lib/http-errors.js";
import { searchPlaces } from "../lib/places.js";
import { asObject } from "../lib/validation.js";

export const placesRouter = Router();

// Address suggestions. Public: the list is public data. The typed text is
// (part of) someone's address, so it comes in the body: URLs are logged.
placesRouter.post("/search", async (request, response) => {
  const { query } = asObject(request.body);
  if (typeof query !== "string") {
    return fail(response, 422, "VALIDATION_ERROR", "Enter a place to search for.", [
      { field: "query", code: "REQUIRED", message: "Enter a place to search for." },
    ]);
  }
  try {
    return response.status(200).json({ items: await searchPlaces(query) });
  } catch (error) {
    request.log?.error({ requestId: request.id, err: error }, "Place search failed");
    return fail(response, 500, "INTERNAL_SERVER_ERROR", "Could not search places.");
  }
});
