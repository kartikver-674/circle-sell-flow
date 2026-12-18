import { Pool, types } from "pg";

// Postgres bigint ids and count(*) arrive as strings by default, because a
// bigint can exceed JavaScript's safe integers. Nothing in this app comes close,
// so read them as numbers.
types.setTypeParser(types.builtins.INT8, Number);

// One pool for the whole server. On Neon, DATABASE_URL must be the *pooled*
// connection string, so many short-lived serverless functions share a few
// real connections.
export const pool = new Pool({ connectionString: process.env.DATABASE_URL });

export const UNIQUE_VIOLATION = "23505";
export const FOREIGN_KEY_VIOLATION = "23503";

export function isPgError(error: unknown, code: string): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === code;
}

// pg sends a JS array as a Postgres array, not JSON, so jsonb values are always
// stringified. null stays SQL NULL rather than the JSON value null.
export function jsonb(value: unknown): string | null {
  return value === null || value === undefined ? null : JSON.stringify(value);
}
