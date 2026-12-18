import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { MapPin, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CategoryIcon } from "@/components/category-icon";
import { cn } from "@/lib/utils";
import type { ListingCard } from "@/db/listings";
import { CONDITION_INFO, type Condition } from "@/domain/listing";
import { listCategoriesWithCounts } from "@/server/categories";
import { listLatestListings } from "@/server/listings";

// Tile backgrounds, by position, so a new category needs no code.
const TILE_COLOURS = ["bg-[#e2ece6]", "bg-[#ece7db]", "bg-[#e9e4ee]", "bg-[#f1e4d6]"];
// Columns by count, so the tiles fill whole rows: up to 3 sit in one row; 4 are 2×2 on phones and a row of 4 from md.
// ponytail: past 4 the last row can be short; pick counts per layout when the catalogue grows.
const tileColumns = (n: number) => (n <= 3 ? ["grid-cols-1", "grid-cols-1", "grid-cols-2", "grid-cols-3"][n] : "grid-cols-2 md:grid-cols-4");

// The grade pill on each card's photo.
const GRADE_COLOURS: Record<Condition, string> = {
  like_new: "bg-lime",
  good: "bg-white",
  fair: "bg-fair",
};

// The homepage: the latest listings as cards, filterable by category with
// plain links (?category=sofa), so a filtered view can be shared or bookmarked.
export default async function HomePage({ searchParams }: PageProps<"/">) {
  await connection(); // reads the database, so render on each request
  const { category } = await searchParams;
  const slug = typeof category === "string" ? category : null;
  const [categories, listings] = await Promise.all([listCategoriesWithCounts(), listLatestListings(slug)]);
  const active = categories.find((c) => c.slug === slug);

  return (
    <main className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col px-4 pt-8 pb-20 md:px-8 md:pt-12">
      <section className="flex flex-wrap items-end justify-between gap-10">
        <div className="max-w-[600px] flex-[1_1_460px]">
          <p className="mb-3 inline-flex items-center gap-2 rounded-full bg-accent px-3 py-1.5 text-[13px] font-semibold text-primary">
            <ShieldCheck className="size-[15px]" aria-hidden />
            Key specs checked at pickup
          </p>
          <h1 className="text-[2.5rem] leading-none tracking-[-0.035em] md:text-[60px]">
            Good things,
            <br />
            second time round.
          </h1>
          <p className="mt-4 max-w-[480px] text-lg text-muted-foreground">
            Every listing carries a condition grade and the details that matter for its category.
          </p>
        </div>

        {categories.length > 0 && (
          <ul className={cn("grid flex-[1_1_420px] gap-3", tileColumns(categories.length))} aria-label="Browse by category">
            {categories.map((c, i) => (
              <li key={c.id}>
                <Link
                  href={`/?category=${c.slug}`}
                  className={cn(
                    "flex h-full min-h-[132px] flex-col gap-3.5 rounded-[20px] p-3.5 transition-shadow outline-none hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/50 md:p-[18px]",
                    TILE_COLOURS[i % TILE_COLOURS.length],
                  )}
                >
                  <span className="flex size-11 items-center justify-center rounded-[14px] bg-white text-foreground">
                    <CategoryIcon name={c.icon} className="size-[22px]" strokeWidth={1.8} />
                  </span>
                  <span>
                    <span className="block font-semibold">{c.name}</span>
                    <span className="text-[13px] text-[#4f524e]">
                      {c.listingCount === 1 ? "1 listing" : `${c.listingCount} listings`}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-14" aria-labelledby="latest-heading">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
          <h2 id="latest-heading" className="text-[28px] tracking-[-0.02em]">
            Latest listings
          </h2>
          {categories.length > 0 && (
            <nav aria-label="Filter by category" className="-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
              <ul className="flex w-max gap-2">
                <Chip href="/" current={!slug}>
                  All
                </Chip>
                {categories.map((c) => (
                  <Chip key={c.id} href={`/?category=${c.slug}`} current={c.slug === slug}>
                    {c.name}
                  </Chip>
                ))}
              </ul>
            </nav>
          )}
        </div>

        {listings.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-[22px] bg-card px-4 py-16 text-center">
            <p className="text-muted-foreground">
              {slug ? `Nothing in ${active?.name ?? "this category"} yet.` : "Nothing for sale yet. Be the first."}
            </p>
            <Button asChild className="h-11 px-5">
              <Link href={active ? `/sell/${active.slug}` : "/sell"}>
                Sell {active ? `a ${active.name.toLowerCase()}` : "an item"}
              </Link>
            </Button>
          </div>
        ) : (
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-x-5 gap-y-7">
            {listings.map((listing, i) => (
              <li key={listing.id}>
                <Card listing={listing} priority={i < 4} />
              </li>
            ))}
          </ul>
        )}
      </section>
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
          "flex h-11 items-center rounded-full border px-4 text-sm font-medium whitespace-nowrap transition-colors md:h-10",
          current ? "border-ink bg-ink text-white" : "border-border bg-white text-foreground hover:border-ink",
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
      className="group flex flex-col gap-3 rounded-[18px] outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <div className="relative aspect-square overflow-hidden rounded-[18px] bg-[#e9e6dd]">
        {listing.coverUrl ? (
          <Image
            src={listing.coverUrl}
            alt=""
            fill
            priority={priority}
            sizes="(min-width: 1200px) 280px, (min-width: 640px) 33vw, 100vw"
            className="object-cover transition-transform duration-300 motion-safe:group-hover:scale-[1.03]"
          />
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-[#6b6e69]">
            <CategoryIcon name={listing.categoryIcon} className="size-10" strokeWidth={1.4} />
            <span className="text-[13px]">No photos yet</span>
          </div>
        )}
        <span
          className={cn(
            "absolute top-3 left-3 rounded-full px-2.5 py-1 text-xs font-semibold text-ink",
            GRADE_COLOURS[listing.condition],
          )}
        >
          {CONDITION_INFO[listing.condition].label}
        </span>
      </div>
      <div>
        <p className="font-heading text-[22px] font-bold tracking-[-0.02em]">
          ₹{listing.priceInr.toLocaleString("en-IN")}
        </p>
        <h3 className="mt-0.5 text-[15px] leading-snug font-medium group-hover:text-primary">{listing.title}</h3>
        <p className="mt-1.5 flex items-center gap-1.5 text-[13px] text-muted-foreground">
          <MapPin className="size-3.5 shrink-0" aria-hidden />
          <span className="truncate">
            {listing.city} · {listing.categoryName}
          </span>
        </p>
      </div>
    </Link>
  );
}
