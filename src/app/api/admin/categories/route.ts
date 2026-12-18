import { createCategory } from "@/server/categories";
import { readJson, respond } from "@/server/http";

// Create a draft category. Body: { name, icon? }
export async function POST(request: Request) {
  return respond(async () => Response.json(await createCategory(await readJson(request)), { status: 201 }));
}
