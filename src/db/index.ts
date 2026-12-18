import { Pool } from "pg";

// One pool for the whole server. On Neon, DATABASE_URL must be the *pooled*
// connection string, so many short-lived serverless functions share a few
// real connections.
export const pool = new Pool({ connectionString: process.env.DATABASE_URL });
