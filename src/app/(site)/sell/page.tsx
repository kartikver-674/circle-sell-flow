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
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-8">
      <header className="flex flex-col gap-1">
        <h1>What are you selling?</h1>
        <p className="text-muted-foreground">Pick a category. The form then asks only what matters for it.</p>
      </header>
      {categories.length === 0 ? (
        <p className="rounded-xl border border-dashed p-8 text-center text-muted-foreground">
          There is nothing to sell yet. Check back soon.
        </p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {categories.map((category) => (
            <li key={category.id}>
              <Link
                href={`/sell/${category.slug}`}
                className="flex min-h-32 flex-col items-center justify-center gap-2 rounded-2xl border bg-card p-4 text-center transition-colors outline-none hover:border-primary hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <CategoryIcon name={category.icon} className="size-9" strokeWidth={1.6} />
                <span className="font-medium">{category.name}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
