import { readJson, respond } from "@/server/http";
import { createListing } from "@/server/listings";

// Create a listing. Body: { categoryId, definitionVersion, common, attributes, images? }
// 201 { id } | 400 bad shape | 404 unknown category | 409 DEFINITION_CHANGED | 422 VALIDATION_FAILED with `fields`
export async function POST(request: Request) {
  return respond(async () => Response.json(await createListing(await readJson(request)), { status: 201 }));
}
