import { updateField } from "@/server/fields";
import { noContent, readId, readJson, respond } from "@/server/http";

// Edit a library field. Same body as create; key and type must not change.
export async function PATCH(request: Request, ctx: RouteContext<"/api/admin/fields/[id]">) {
  return respond(async () => {
    await updateField(readId((await ctx.params).id), await readJson(request));
    return noContent();
  });
}
