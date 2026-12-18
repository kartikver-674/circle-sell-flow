import { attachField } from "@/server/categories";
import { readId, readJson, respond } from "@/server/http";

// Add a library field to the end of the category. Body: { fieldId, section?, isRequired? }
export async function POST(request: Request, ctx: RouteContext<"/api/admin/categories/[id]/fields">) {
  return respond(async () => {
    const id = readId((await ctx.params).id);
    await attachField(id, await readJson(request));
    return new Response(null, { status: 201 });
  });
}
