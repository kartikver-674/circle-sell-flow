import { removeField, updateAttachment } from "@/server/categories";
import { noContent, readId, readJson, respond } from "@/server/http";

type Context = RouteContext<"/api/admin/categories/[id]/fields/[fieldId]">;

// Change how the field sits in this category. Body: { section?, isRequired?, visibleWhen? } (null clears the rule)
export async function PATCH(request: Request, ctx: Context) {
  return respond(async () => {
    const params = await ctx.params;
    await updateAttachment(readId(params.id), readId(params.fieldId), await readJson(request));
    return noContent();
  });
}

// Remove the field from this category. 409 while another field's rule depends on it.
export async function DELETE(_request: Request, ctx: Context) {
  return respond(async () => {
    const params = await ctx.params;
    await removeField(readId(params.id), readId(params.fieldId));
    return noContent();
  });
}
