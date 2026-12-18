import { BRAND } from "@/lib/brand";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import { CalendarDays, MapPin, ShieldCheck, User } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { CategoryIcon } from "@/components/category-icon";
import { SpecList } from "@/components/spec-list";
import { fieldTypes } from "@/domain/field-types";
import { CONDITION_INFO, CONDITIONS, type Condition } from "@/domain/listing";
import type { ListingImage } from "@/db/listings";
import { getListing } from "@/server/listings";

// One database read per request, shared by the page and its <title>.
const loadListing = cache(getListing);

const listedOn = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });

// The condition meter reads left to right, worst to best.
const METER: Condition[] = [...CONDITIONS].reverse(); // fair, good, like_new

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

  const { definition, attributes } = listing;
  const condition = CONDITION_INFO[listing.condition];
  const level = METER.indexOf(listing.condition) + 1;
  // "Battery Health (86%)": the declared values that get checked at pickup.
  const checked = definition.fields
    .filter((f) => f.verifyAtPickup && attributes[f.key] !== undefined)
    .map((f) => `${f.label} (${fieldTypes[f.type]?.format(attributes[f.key], f) ?? String(attributes[f.key])})`);

  return (
    <main className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col px-4 pt-4 pb-20 md:px-8 md:pt-6">
      {posted === "1" && (
        <div role="status" className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-[20px] bg-lime-tint px-5 py-3.5">
          <p className="font-semibold">Your listing is live.</p>
          <Link href="/sell" className="-my-3 flex h-11 items-center text-sm font-medium text-primary underline underline-offset-4">
            Sell another item
          </Link>
        </div>
      )}

      <nav aria-label="Breadcrumb" className="mb-5">
        <ol className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground">
          <li className="shrink-0">
            <Link href="/" className="-my-3 inline-flex h-11 items-center hover:text-primary">
              All listings
            </Link>
          </li>
          <li aria-hidden>/</li>
          <li className="shrink-0">
            <Link href={`/?category=${definition.category.slug}`} className="-my-3 inline-flex h-11 items-center hover:text-primary">
              {definition.category.name}
            </Link>
          </li>
          <li aria-hidden>/</li>
          <li className="min-w-0 truncate text-foreground" aria-current="page">
            {listing.title}
          </li>
        </ol>
      </nav>

      <div className="flex flex-wrap items-start gap-10">
        <div className="min-w-0 flex-[1_1_520px]">
          <Gallery images={listing.images} title={listing.title} icon={listing.categoryIcon} />
        </div>

        <div className="flex min-w-0 flex-[1_1_400px] flex-col gap-5">
          <div>
            <div className="flex flex-wrap gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-[5px] text-[13px] font-semibold text-primary">
                <CategoryIcon name={listing.categoryIcon} className="size-3.5" strokeWidth={2} />
                {definition.category.name}
              </span>
              {listing.status === "sold" && <Badge variant="destructive">Sold</Badge>}
            </div>
            <h1 className="mt-3.5 text-[30px] leading-[1.08] tracking-[-0.03em] md:text-[38px]">{listing.title}</h1>
            <p className="mt-3 font-heading text-[36px] font-bold tracking-[-0.03em] text-primary md:text-[44px]">
              ₹{listing.priceInr.toLocaleString("en-IN")}
            </p>
          </div>

          <div className="rounded-[20px] bg-card p-5">
            <div className="flex items-baseline justify-between">
              <span className="text-[13px] font-medium text-muted-foreground">Condition</span>
              <span className="font-semibold">{condition.label}</span>
            </div>
            <div className="mt-3 mb-2.5 grid grid-cols-3 gap-1.5" aria-hidden>
              {METER.map((grade, i) => (
                <span key={grade} className={`h-2 rounded-full ${i < level ? "bg-primary" : "bg-border"}`} />
              ))}
            </div>
            <div className="flex justify-between text-xs text-muted-foreground" aria-hidden>
              {METER.map((grade) => (
                <span key={grade}>{CONDITION_INFO[grade].label}</span>
              ))}
            </div>
            <p className="mt-3 text-[15px] text-[#3f423f]">{condition.description}</p>
          </div>

          {checked.length > 0 && (
            <div className="flex items-start gap-3 rounded-[20px] bg-lime-tint px-[18px] py-4">
              <ShieldCheck className="mt-0.5 size-[22px] shrink-0 text-primary" strokeWidth={2} aria-hidden />
              <div>
                <p className="font-semibold">Checked at pickup</p>
                <p className="text-sm text-[#3f423f]">
                  {listJoin(checked)} {checked.length === 1 ? "is" : "are"} as the seller declared{" "}
                  {checked.length === 1 ? "it. It's" : "them. They're"} checked when the item is collected.
                </p>
              </div>
            </div>
          )}

          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2.5 text-[15px]">
            <dt className="flex items-center gap-2 text-muted-foreground">
              <MapPin className="size-4" aria-hidden />
              Location
            </dt>
            <dd>
              {listing.city} {listing.pincode}
            </dd>
            <dt className="flex items-center gap-2 text-muted-foreground">
              <User className="size-4" aria-hidden />
              Seller
            </dt>
            <dd>{listing.sellerName}</dd>
            <dt className="flex items-center gap-2 text-muted-foreground">
              <CalendarDays className="size-4" aria-hidden />
              Listed
            </dt>
            <dd>{listedOn.format(listing.createdAt)}</dd>
          </dl>
        </div>
      </div>

      {listing.description && (
        <section aria-labelledby="description-heading" className="mt-14">
          <h2 id="description-heading" className="mb-5 text-[28px] tracking-[-0.02em]">
            Description
          </h2>
          <p className="rounded-[20px] bg-card p-5 whitespace-pre-line">{listing.description}</p>
        </section>
      )}

      <section aria-labelledby="details-heading" className="mt-14">
        <h2 id="details-heading" className="mb-5 text-[28px] tracking-[-0.02em]">
          Details
        </h2>
        <SpecList definition={definition} attributes={attributes} />
      </section>
    </main>
  );
}

// "A", "A and B", "A, B and C"
function listJoin(items: string[]): string {
  return items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
}

function Gallery({ images, title, icon }: { images: ListingImage[]; title: string; icon: string | null }) {
  if (images.length === 0) {
    return (
      <div className="flex aspect-square flex-col items-center justify-center gap-2 rounded-[28px] bg-[#e9e6dd] text-[#6b6e69]">
        <CategoryIcon name={icon} className="size-16" strokeWidth={1.2} />
        <span className="text-sm">No photos yet</span>
      </div>
    );
  }
  const [cover, ...rest] = images;
  return (
    <div className="flex flex-col gap-2">
      <div className="relative aspect-square overflow-hidden rounded-[28px] bg-ink">
        <Image src={cover.url} alt={title} fill priority sizes="(min-width: 1200px) 600px, (min-width: 768px) 50vw, 100vw" className="object-cover" />
      </div>
      {rest.length > 0 && (
        <ul className="grid grid-cols-4 gap-2">
          {rest.map((image) => (
            <li key={image.position} className="relative aspect-square overflow-hidden rounded-[14px] bg-muted">
              <Image src={image.url} alt={`${title}, photo ${image.position + 1}`} fill sizes="150px" className="object-cover" />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
