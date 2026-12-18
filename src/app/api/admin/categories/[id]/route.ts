import { updateCategory } from "@/server/categories";
import { noContent, readId, readJson, respond } from "@/server/http";

// Rename a category or change its icon. Body: { name, icon? }
export async function PATCH(request: Request, ctx: RouteContext<"/api/admin/categories/[id]">) {
  return respond(async () => {
    const id = readId((await ctx.params).id);
    await updateCategory(id, await readJson(request));
    return noContent();
  });
}
