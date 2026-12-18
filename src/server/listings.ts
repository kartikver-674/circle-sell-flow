// Creating a listing. The client sends only values and the version of the
// form it filled in. Every rule is re-applied here from the definition in our
// own database: anyone can send a request without our form.

import { z } from "zod";
import { getLatestVersion } from "@/db/categories";
import {
  getListingImages,
  getListingRow,
  insertListing,
  listListingCards,
  type ListingCard,
  type ListingImage,
  type ListingRow,
} from "@/db/listings";
import { getDemoSellerId } from "@/db/sellers";
import { validateListing } from "@/domain/listing";
import { isOurPhoto } from "./cloudinary";
import { invalid, ServiceError } from "./errors";

// The shape of the request. Wrong shape = a broken client, so 400, not field errors.
const envelope = z.object({
  categoryId: z.number().int().positive(),
  definitionVersion: z.number().int(), // any number that is not the latest version gets a 409
  common: z.record(z.string(), z.unknown()),
  attributes: z.record(z.string(), z.unknown()),
  images: z.array(z.object({ url: z.string(), publicId: z.string() })).max(8).default([]), // the first is the cover
});
// No sellerId: the server decides who the seller is. Unknown keys are dropped.

export async function createListing(input: unknown): Promise<{ id: string }> {
  const request = envelope.safeParse(input);
  if (!request.success) {
    throw new ServiceError(
      "BAD_REQUEST",
      "The request needs categoryId, definitionVersion, common and attributes, and at most 8 images.",
    );
  }
  const { categoryId, definitionVersion, common, attributes, images } = request.data;

  const latest = await getLatestVersion(categoryId);
  if (!latest) throw new ServiceError("NOT_FOUND", "That category is not available.");
  if (latest.version !== definitionVersion) {
    throw new ServiceError("DEFINITION_CHANGED", "This form was updated while you were filling it in. Reload to continue.");
  }

  const result = validateListing(latest.definition, { common, attributes });
  const photosOk = images.every(isOurPhoto);
  if (!result.ok || !photosOk) {
    throw invalid({
      ...(result.ok ? {} : result.errors),
      ...(photosOk ? {} : { images: "Photos must be uploaded through this site." }),
    });
  }

  const sellerId = await getDemoSellerId();
  if (sellerId === undefined) throw new Error("No seller in the database. Run `npm run db:reset`.");

  const id = await insertListing({ sellerId, categoryId, categoryVersionId: latest.id, ...result.value }, images);
  return { id };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// A listing as its page shows it, rendered with its own category version.
// null for a malformed id, an unknown one, or a removed listing.
export async function getListing(id: string): Promise<(ListingRow & { images: ListingImage[] }) | null> {
  if (!UUID.test(id)) return null; // Postgres would reject it as a uuid; it cannot exist
  const [row, images] = await Promise.all([getListingRow(id), getListingImages(id)]);
  if (!row || row.status === "removed") return null;
  return { ...row, images };
}

// ponytail: the newest 60 only, no paging. Add "load more" with keyset paging
// on (created_at, id) once there are more listings than fit on one page.
export async function listLatestListings(categorySlug: string | null): Promise<ListingCard[]> {
  return listListingCards(categorySlug, 60);
}
