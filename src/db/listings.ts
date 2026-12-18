// SQL for listings. Every value is a parameter; no string building.

import type { Attributes, CommonFields } from "@/domain/listing";
import { jsonb, pool } from ".";

export type NewListing = {
  sellerId: number;
  categoryId: number;
  categoryVersionId: number;
  common: CommonFields;
  attributes: Attributes;
};
export type NewImage = { url: string; publicId: string };

// The listing and its images are saved together or not at all.
export async function insertListing(listing: NewListing, images: NewImage[]): Promise<string> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { common } = listing;
    const { rows } = await client.query<{ id: string }>(
      `INSERT INTO listings
         (seller_id, category_id, category_version_id, title, description, price_inr, condition, city, pincode, attributes)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING id`,
      [
        listing.sellerId,
        listing.categoryId,
        listing.categoryVersionId,
        common.title,
        common.description,
        common.priceInr,
        common.condition,
        common.city,
        common.pincode,
        jsonb(listing.attributes),
      ],
    );
    const id = rows[0].id;
    for (const [position, image] of images.entries()) {
      await client.query(
        `INSERT INTO listing_images (listing_id, url, public_id, position) VALUES ($1, $2, $3, $4)`,
        [id, image.url, image.publicId, position],
      );
    }
    await client.query("COMMIT");
    return id;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
