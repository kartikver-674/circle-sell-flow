import { Skeleton } from "@/components/ui/skeleton";

// Shown while the homepage reads its listings, e.g. after a category chip.
// Scoped to the homepage on purpose, by the (home) route group: a loading
// screen starts the response with status 200, so a page under it could no
// longer answer 404 (see Next's loading.js docs, "Status codes").
export default function Loading() {
  return (
    <main className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col gap-6 px-4 pt-8 md:px-8 md:pt-12" aria-busy="true">
      <span className="sr-only" role="status">
        Loading…
      </span>
      <div className="flex flex-col gap-2">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-5 w-72 max-w-full" />
      </div>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-x-5 gap-y-7">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="flex flex-col gap-2">
            <Skeleton className="aspect-square rounded-[18px]" />
            <Skeleton className="h-5 w-20" />
            <Skeleton className="h-4 w-full" />
          </div>
        ))}
      </div>
    </main>
  );
}
