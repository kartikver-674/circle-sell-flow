import { BRAND } from "@/lib/brand";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { CategoryIcon } from "@/components/category-icon";
import { listSellableCategories } from "@/server/categories";

export const metadata: Metadata = { title: `Sell an item · ${BRAND}` };

// Step 1 of selling: pick a category. Only published categories appear, so a
// category the admin publishes shows up here with no code change.
export default async function SellPage() {
  await connection(); // reads the database, so render on each request
  const categories = await listSellableCategories();

  return (
    <main className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col gap-7 px-4 pt-8 pb-20 md:px-8 md:pt-12">
      <header className="flex flex-col gap-1">
        <h1 className="text-[34px] leading-[1.05] tracking-[-0.035em] md:text-[44px]">What are you selling?</h1>
        <p className="text-muted-foreground">Pick a category. The form then asks only what matters for it.</p>
      </header>
      {categories.length === 0 ? (
        <p className="rounded-[22px] bg-card p-8 text-center text-muted-foreground">
          There is nothing to sell yet. Check back soon.
        </p>
      ) : (
        <ul className="grid max-w-3xl grid-cols-2 gap-3 sm:grid-cols-3">
          {categories.map((category) => (
            <li key={category.id}>
              <Link
                href={`/sell/${category.slug}`}
                className="flex min-h-36 flex-col justify-between gap-4 rounded-[22px] bg-card p-5 transition-shadow outline-none hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <span className="flex size-11 items-center justify-center rounded-[14px] bg-accent text-primary">
                  <CategoryIcon name={category.icon} className="size-[22px]" strokeWidth={1.8} />
                </span>
                <span className="font-semibold">{category.name}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
