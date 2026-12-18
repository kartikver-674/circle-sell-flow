import { BRAND } from "@/lib/brand";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import { Badge } from "@/components/ui/badge";
import { SpecList } from "@/components/spec-list";
import { CONDITION_INFO } from "@/domain/listing";
import type { ListingImage } from "@/db/listings";
import { getListing } from "@/server/listings";

// One database read per request, shared by the page and its <title>.
const loadListing = cache(getListing);

const listedOn = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });

export async function generateMetadata({ params }: PageProps<"/listings/[id]">): Promise<Metadata> {
  await connection();
  const listing = await loadListing((await params).id);
  return { title: listing ? `${listing.title} · ${BRAND}` : `Not found · ${BRAND}` };
}

// The product page. Details are rendered with the category version the
// listing was created with, so later admin changes never alter it.
export default async function ListingPage({ params, searchParams }: PageProps<"/listings/[id]">) {
  await connection(); // reads the database, so render on each request
  const [{ id }, { posted }] = await Promise.all([params, searchParams]);
  const listing = await loadListing(id);
  if (!listing) notFound();

  const condition = CONDITION_INFO[listing.condition];
  const hasPickupChecks = listing.definition.fields.some((f) => f.verifyAtPickup && listing.attributes[f.key] !== undefined);

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-8 px-4 py-6 md:py-10">
      {posted === "1" && (
        <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-accent p-4 text-accent-foreground">
          <p className="font-medium">Your listing is live.</p>
          <Link href="/sell" className="-my-3 flex h-11 items-center text-sm underline underline-offset-4">
            Sell another item
          </Link>
        </div>
      )}

      <div className="grid gap-8 md:grid-cols-2 md:items-start">
        <Gallery images={listing.images} title={listing.title} icon={listing.categoryIcon} />

        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap gap-2">
              <Badge variant="secondary">{listing.definition.category.name}</Badge>
              {listing.status === "sold" && <Badge variant="destructive">Sold</Badge>}
            </div>
            <h1>{listing.title}</h1>
            <p className="text-3xl font-semibold tracking-tight">₹{listing.priceInr.toLocaleString("en-IN")}</p>
          </div>

          <div className="flex flex-col gap-1 rounded-xl border bg-card p-4">
            <p className="font-medium">Condition: {condition.label}</p>
            <p className="text-sm text-muted-foreground">{condition.description}</p>
          </div>

          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
            <dt className="text-muted-foreground">Location</dt>
            <dd>{listing.city}</dd>
            <dt className="text-muted-foreground">Seller</dt>
            <dd>{listing.sellerName}</dd>
            <dt className="text-muted-foreground">Listed</dt>
            <dd>{listedOn.format(listing.createdAt)}</dd>
          </dl>
        </div>
      </div>

      {listing.description && (
        <section aria-labelledby="description-heading" className="flex flex-col gap-2">
          <h2 id="description-heading">Description</h2>
          <p className="whitespace-pre-line">{listing.description}</p>
        </section>
      )}

      <section aria-labelledby="details-heading" className="flex flex-col gap-4">
        <h2 id="details-heading">Details</h2>
        <SpecList definition={listing.definition} attributes={listing.attributes} />
        {hasPickupChecks && (
          <p className="text-sm text-muted-foreground">
            Details marked &ldquo;To be checked at pickup&rdquo; are as the seller declared them. They are checked when the
            item is collected.
          </p>
        )}
      </section>
    </main>
  );
}

function Gallery({ images, title, icon }: { images: ListingImage[]; title: string; icon: string | null }) {
  if (images.length === 0) {
    return (
      <div className="flex aspect-[4/3] flex-col items-center justify-center gap-2 rounded-2xl bg-muted text-muted-foreground">
        <span className="text-6xl" aria-hidden>
          {icon ?? "📦"}
        </span>
        <span className="text-sm">No photos yet</span>
      </div>
    );
  }
  const [cover, ...rest] = images;
  return (
    <div className="flex flex-col gap-2">
      <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-muted">
        <Image src={cover.url} alt={title} fill priority sizes="(min-width: 768px) 50vw, 100vw" className="object-cover" />
      </div>
      {rest.length > 0 && (
        <ul className="grid grid-cols-4 gap-2">
          {rest.map((image) => (
            <li key={image.position} className="relative aspect-square overflow-hidden rounded-lg bg-muted">
              <Image src={image.url} alt={`${title}, photo ${image.position + 1}`} fill sizes="25vw" className="object-cover" />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
