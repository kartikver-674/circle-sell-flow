// Sellers. There is no login yet: one seeded demo seller owns every listing.

import { pool } from ".";

export async function insertSeller(name: string): Promise<number> {
  const { rows } = await pool.query<{ id: number }>(`INSERT INTO sellers (name) VALUES ($1) RETURNING id`, [name]);
  return rows[0].id;
}

// There is no login yet, so every listing belongs to the one seeded seller.
// The client never says who the seller is; the server decides.
export async function getDemoSellerId(): Promise<number | undefined> {
  const { rows } = await pool.query<{ id: number }>(`SELECT id FROM sellers ORDER BY id LIMIT 1`);
  return rows[0]?.id;
}
