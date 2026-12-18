// SQL for listings. Every value is a parameter; no string building.

import type { Attributes, CommonFields, Condition } from "@/domain/listing";
import type { CategoryDefinition } from "@/domain/types";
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

export type ListingRow = {
  id: string;
  title: string;
  description: string;
  priceInr: number;
  condition: Condition;
  city: string;
  pincode: string;
  status: "live" | "sold" | "removed";
  attributes: Attributes;
  createdAt: Date;
  sellerName: string;
  categoryIcon: string | null;
  definition: CategoryDefinition; // the version this listing was created with, not the latest
};
export type ListingImage = { url: string; position: number };

export async function getListingRow(id: string): Promise<ListingRow | undefined> {
  const { rows } = await pool.query<ListingRow>(
    `SELECT l.id, l.title, l.description, l.price_inr AS "priceInr", l.condition, l.city, l.pincode, l.status,
            l.attributes, l.created_at AS "createdAt",
            s.name AS "sellerName", c.icon AS "categoryIcon", v.definition
     FROM listings l
     JOIN sellers s ON s.id = l.seller_id
     JOIN categories c ON c.id = l.category_id
     JOIN category_versions v ON v.id = l.category_version_id
     WHERE l.id = $1`,
    [id],
  );
  return rows[0];
}

export async function getListingImages(id: string): Promise<ListingImage[]> {
  const { rows } = await pool.query<ListingImage>(
    `SELECT url, position FROM listing_images WHERE listing_id = $1 ORDER BY position`,
    [id],
  );
  return rows;
}

export type ListingCard = {
  id: string;
  title: string;
  priceInr: number;
  condition: Condition;
  city: string;
  categoryName: string;
  categoryIcon: string | null;
  coverUrl: string | null;
};

// Live listings, newest first, optionally in one category. Uses the feed
// indexes on (status, created_at, id) and (category_id, status, created_at, id).
export async function listListingCards(categorySlug: string | null, limit: number): Promise<ListingCard[]> {
  const { rows } = await pool.query<ListingCard>(
    `SELECT l.id, l.title, l.price_inr AS "priceInr", l.condition, l.city,
            c.name AS "categoryName", c.icon AS "categoryIcon",
            (SELECT i.url FROM listing_images i WHERE i.listing_id = l.id ORDER BY i.position LIMIT 1) AS "coverUrl"
     FROM listings l
     JOIN categories c ON c.id = l.category_id
     WHERE l.status = 'live'
       AND ($1::text IS NULL OR l.category_id = (SELECT id FROM categories WHERE slug = $1))
     ORDER BY l.created_at DESC, l.id DESC
     LIMIT $2`,
    [categorySlug, limit],
  );
  return rows;
}
