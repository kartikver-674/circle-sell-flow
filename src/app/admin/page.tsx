import Link from "next/link";
import { connection } from "next/server";
import { ChevronRight } from "lucide-react";
import { listCategoriesForAdmin } from "@/server/categories";
import { CategoryStatus } from "./category-status";
import { NewCategoryForm } from "./new-category-form";

export default async function AdminCategoriesPage() {
  await connection(); // reads the database, so render on each request
  const categories = await listCategoriesForAdmin();

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-8 px-4 py-8">
      <header className="flex flex-col gap-1">
        <h1>Categories</h1>
        <p className="text-muted-foreground">
          Each category&apos;s fields make up its sell form. Changes reach sellers when you publish.
        </p>
      </header>

      <NewCategoryForm />

      {categories.length === 0 ? (
        <p className="rounded-xl border border-dashed p-8 text-center text-muted-foreground">
          No categories yet. Create the first one above.
        </p>
      ) : (
        <ul className="flex flex-col divide-y overflow-hidden rounded-xl border bg-card">
          {categories.map((category) => (
            <li key={category.id}>
              <Link
                href={`/admin/categories/${category.id}`}
                className="flex items-center gap-4 px-4 py-4 transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-xl" aria-hidden>
                  {category.icon ?? "📦"}
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="font-medium">{category.name}</span>
                  <span className="text-sm text-muted-foreground">
                    {plural(category.fieldCount, "field")} · {plural(category.listingCount, "listing")}
                  </span>
                </span>
                <CategoryStatus
                  latestVersion={category.latestVersion}
                  hasUnpublishedChanges={category.hasUnpublishedChanges}
                />
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

function plural(count: number, word: string) {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}
