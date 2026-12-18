// Sellers. There is no login yet: one seeded demo seller owns every listing.

import { pool } from ".";

export async function insertSeller(name: string): Promise<number> {
  const { rows } = await pool.query<{ id: number }>(`INSERT INTO sellers (name) VALUES ($1) RETURNING id`, [name]);
  return rows[0].id;
}
