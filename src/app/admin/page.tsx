import Link from "next/link";
import { connection } from "next/server";
import { ChevronRight } from "lucide-react";
import { CategoryIcon } from "@/components/category-icon";
import { listCategoriesForAdmin } from "@/server/categories";
import { CategoryStatus } from "./category-status";
import { NewCategoryForm } from "./new-category-form";

export default async function AdminCategoriesPage() {
  await connection(); // reads the database, so render on each request
  const categories = await listCategoriesForAdmin();

  return (
    <>
      <section className="border-b bg-card">
        <div className="mx-auto w-full max-w-[1240px] px-4 pt-5 pb-5 md:px-6">
          <h1>Categories</h1>
          <p className="text-[13px] text-muted-foreground">
            Each category&apos;s fields make up its sell form. Changes reach sellers when you publish.
          </p>
        </div>
      </section>

      <main className="mx-auto flex w-full max-w-[1240px] flex-1 flex-col gap-5 px-4 pt-5 pb-16 md:px-6">
        <NewCategoryForm />

        {categories.length === 0 ? (
          <p className="rounded-[12px] border border-dashed bg-card p-8 text-center text-muted-foreground">
            No categories yet. Create the first one above.
          </p>
        ) : (
          <div className="overflow-hidden rounded-[12px] border bg-card">
            <div className="flex items-center gap-2.5 border-b px-3.5 py-3">
              <span className="text-[14.5px] font-semibold">All categories</span>
              <span className="rounded-full bg-band px-2 font-mono text-xs text-text-2">{categories.length}</span>
            </div>
            <ul className="divide-y divide-divider">
              {categories.map((category) => (
                <li key={category.id}>
                  <Link
                    href={`/admin/categories/${category.id}`}
                    className="flex items-center gap-3 px-3.5 py-3 transition-colors outline-none hover:bg-background/50 focus-visible:bg-band"
                  >
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-accent text-primary" aria-hidden>
                      <CategoryIcon name={category.icon} className="size-5" strokeWidth={1.8} />
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="font-semibold">{category.name}</span>
                      <span className="font-mono text-xs text-muted-foreground">
                        {plural(category.fieldCount, "field")} · {plural(category.listingCount, "listing")}
                      </span>
                    </span>
                    <CategoryStatus
                      className="justify-end"
                      latestVersion={category.latestVersion}
                      hasUnpublishedChanges={category.hasUnpublishedChanges}
                    />
                    <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </main>
    </>
  );
}

function plural(count: number, word: string) {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}
