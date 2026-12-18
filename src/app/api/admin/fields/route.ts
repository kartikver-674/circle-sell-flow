import { createField } from "@/server/fields";
import { readJson, respond } from "@/server/http";

// Create a library field. Body: { key, type, label, helpText?, options?, config?, verifyAtPickup? }
export async function POST(request: Request) {
  return respond(async () => Response.json(await createField(await readJson(request)), { status: 201 }));
}
