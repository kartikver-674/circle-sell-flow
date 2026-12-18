// Turns service results into HTTP responses, so every route handler stays a
// few lines: read the input, call one service, return.

import { ServiceError, type ServiceErrorCode } from "./errors";

const STATUS: Record<ServiceErrorCode, number> = {
  BAD_REQUEST: 400,
  NOT_FOUND: 404,
  CONFLICT: 409,
  DEFINITION_CHANGED: 409,
  VALIDATION_FAILED: 422,
  DEFINITION_INVALID: 422,
  UNAVAILABLE: 503,
};

// Every error has the same body: { error: { code, message, fields?, problems? } }
function errorResponse(status: number, code: string, message: string, extra: object = {}): Response {
  return Response.json({ error: { code, message, ...extra } }, { status });
}

export async function respond(work: () => Promise<Response>): Promise<Response> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof ServiceError) {
      return errorResponse(STATUS[error.code], error.code, error.message, error.details);
    }
    console.error(error); // a bug: log it, but do not show its details to the client
    return errorResponse(500, "INTERNAL", "Something went wrong. Please try again.");
  }
}

export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new ServiceError("BAD_REQUEST", "The request body must be JSON.");
  }
}

// Ids in the URL are positive whole numbers; anything else cannot exist.
export function readId(value: string): number {
  if (!/^[1-9]\d{0,15}$/.test(value)) throw new ServiceError("NOT_FOUND", "Not found.");
  return Number(value);
}

export const noContent = () => new Response(null, { status: 204 });
