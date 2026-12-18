// The one error type services throw on purpose. Route handlers turn `code`
// into a status: NOT_FOUND 404, CONFLICT 409, VALIDATION_FAILED and
// DEFINITION_INVALID 422. Anything else is a bug and becomes a 500.

import type { z } from "zod";
import type { Problem } from "@/domain/definition";

export type ServiceErrorCode = "NOT_FOUND" | "CONFLICT" | "VALIDATION_FAILED" | "DEFINITION_INVALID";

export type ServiceErrorDetails = {
  fields?: Record<string, string>; // input path -> message, for the form
  problems?: Problem[]; // what blocks publishing a category
};

export class ServiceError extends Error {
  constructor(
    readonly code: ServiceErrorCode,
    message: string,
    readonly details: ServiceErrorDetails = {},
  ) {
    super(message);
    this.name = "ServiceError";
  }
}

export function invalid(fields: Record<string, string>): ServiceError {
  return new ServiceError("VALIDATION_FAILED", "Some fields need attention.", { fields });
}

// Parse input with a Zod schema, or throw VALIDATION_FAILED keyed by path.
export function parseInput<S extends z.ZodType>(schema: S, input: unknown): z.output<S> {
  const result = schema.safeParse(input);
  if (result.success) return result.data;
  const fields: Record<string, string> = {};
  for (const issue of result.error.issues) fields[issue.path.join(".") || "input"] ??= issue.message;
  throw invalid(fields);
}
