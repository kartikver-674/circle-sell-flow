import { getPublishedForm } from "@/server/categories";
import { ServiceError } from "@/server/errors";
import { respond } from "@/server/http";

// The category's latest published definition: the contract any client can
// render a sell form from. Our own pages read it directly on the server.
export async function GET(_request: Request, ctx: RouteContext<"/api/categories/[slug]/form">) {
  return respond(async () => {
    const published = await getPublishedForm((await ctx.params).slug);
    if (!published) throw new ServiceError("NOT_FOUND", "That category is not available.");
    return Response.json(published.definition);
  });
}
