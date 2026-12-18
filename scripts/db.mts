// Database setup and reset. Run through npm:
//   npm run db:setup   create the tables on an empty database
//   npm run db:reset   drop the tables, create them again, then seed
// Both read DATABASE_URL (from .env.local when present).
import { readFileSync } from "node:fs";
import pg from "pg";

// Children before parents, so foreign keys never block a drop.
const TABLES = [
  "listing_images",
  "listings",
  "category_versions",
  "category_fields",
  "fields",
  "categories",
  "sellers",
];

const command = process.argv[2];
const url = process.env.DATABASE_URL;

if (command !== "setup" && command !== "reset") {
  console.error("Usage: node scripts/db.mts setup|reset");
  process.exit(1);
}
if (!url) {
  console.error("DATABASE_URL is not set. Put it in .env.local.");
  process.exit(1);
}

// Show where we are about to write, without the password.
const { hostname, pathname } = new URL(url);
console.log(`${command}: ${hostname}${pathname}`);

const client = new pg.Client({ connectionString: url });
await client.connect();
try {
  if (command === "reset") {
    await client.query(`DROP TABLE IF EXISTS ${TABLES.join(", ")} CASCADE`);
    console.log("dropped tables");
  }
  await client.query(readFileSync(new URL("../src/db/schema.sql", import.meta.url), "utf8"));
  console.log("created tables");
} finally {
  await client.end();
}
