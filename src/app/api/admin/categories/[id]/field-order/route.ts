import { reorderFields } from "@/server/categories";
import { noContent, readId, readJson, respond } from "@/server/http";

// Set the order of the category's fields. Body: { fieldIds: [3, 1, 2] }, every attached id exactly once.
export async function PUT(request: Request, ctx: RouteContext<"/api/admin/categories/[id]/field-order">) {
  return respond(async () => {
    const id = readId((await ctx.params).id);
    const body = await readJson(request);
    const fieldIds = typeof body === "object" && body !== null && "fieldIds" in body ? body.fieldIds : undefined;
    await reorderFields(id, fieldIds);
    return noContent();
  });
}
