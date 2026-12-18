import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { ListingCard } from "@/db/listings";
import { CONDITION_INFO } from "@/domain/listing";
import { listSellableCategories } from "@/server/categories";
import { listLatestListings } from "@/server/listings";

// The homepage: the latest listings as cards, filterable by category with
// plain links (?category=sofa), so a filtered view can be shared or bookmarked.
export default async function HomePage({ searchParams }: PageProps<"/">) {
  await connection(); // reads the database, so render on each request
  const { category } = await searchParams;
  const slug = typeof category === "string" ? category : null;
  const [categories, listings] = await Promise.all([listSellableCategories(), listLatestListings(slug)]);
  const active = categories.find((c) => c.slug === slug);

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-8">
      {/* "Sell an item" is in the site header on every page */}
      <header className="flex flex-col gap-1">
        <h1>Latest listings</h1>
        <p className="text-muted-foreground">Browse what people are selling, or sell something yourself.</p>
      </header>

      {categories.length > 0 && (
        <nav aria-label="Filter by category" className="-mx-4 overflow-x-auto px-4">
          <ul className="flex w-max gap-2">
            <Chip href="/" current={!slug}>
              All
            </Chip>
            {categories.map((c) => (
              <Chip key={c.id} href={`/?category=${c.slug}`} current={c.slug === slug}>
                <span aria-hidden>{c.icon}</span> {c.name}
              </Chip>
            ))}
          </ul>
        </nav>
      )}

      {listings.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed px-4 py-16 text-center">
          <p className="text-muted-foreground">
            {slug ? `Nothing in ${active?.name ?? "this category"} yet.` : "Nothing for sale yet. Be the first."}
          </p>
          <Button asChild className="h-11 md:h-9">
            <Link href={active ? `/sell/${active.slug}` : "/sell"}>Sell {active ? `a ${active.name.toLowerCase()}` : "an item"}</Link>
          </Button>
        </div>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
          {listings.map((listing, i) => (
            <li key={listing.id}>
              <Card listing={listing} priority={i < 4} />
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

function Chip({ href, current, children }: { href: string; current: boolean; children: React.ReactNode }) {
  return (
    <li>
      <Link
        href={href}
        aria-current={current ? "page" : undefined}
        className={cn(
          "flex h-11 items-center gap-1.5 rounded-full border px-4 text-sm whitespace-nowrap transition-colors md:h-9",
          current ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-muted",
        )}
      >
        {children}
      </Link>
    </li>
  );
}

function Card({ listing, priority }: { listing: ListingCard; priority: boolean }) {
  return (
    <Link
      href={`/listings/${listing.id}`}
      className="group flex h-full flex-col overflow-hidden rounded-2xl border bg-card transition-shadow outline-none hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <div className="relative flex aspect-square items-center justify-center bg-muted">
        {listing.coverUrl ? (
          <Image
            src={listing.coverUrl}
            alt=""
            fill
            priority={priority}
            sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
            className="object-cover"
          />
        ) : (
          <span className="text-5xl" aria-hidden>
            {listing.categoryIcon ?? "📦"}
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-1.5 p-3">
        <p className="text-lg font-semibold tracking-tight">₹{listing.priceInr.toLocaleString("en-IN")}</p>
        <h2 className="line-clamp-2 text-sm font-medium group-hover:underline">{listing.title}</h2>
        <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-1">
          <Badge variant="secondary">{CONDITION_INFO[listing.condition].label}</Badge>
        </div>
        <p className="truncate text-xs text-muted-foreground">
          {listing.city} · {listing.categoryName}
        </p>
      </div>
    </Link>
  );
}
