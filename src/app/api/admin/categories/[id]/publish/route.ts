import { publishCategory } from "@/server/categories";
import { readId, respond } from "@/server/http";

// Check the draft and publish it as the next version. No body.
// 422 with `problems` if the draft is not publishable; `changed: false` if nothing changed.
export async function POST(_request: Request, ctx: RouteContext<"/api/admin/categories/[id]/publish">) {
  return respond(async () => Response.json(await publishCategory(readId((await ctx.params).id))));
}
