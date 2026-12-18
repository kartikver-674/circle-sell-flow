import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ChevronLeft } from "lucide-react";
import { getBuilderView } from "@/server/categories";
import { ServiceError } from "@/server/errors";
import { listLibrary } from "@/server/fields";
import { readId } from "@/server/http";
import { CategoryStatus } from "../../category-status";
import { FieldList } from "./field-list";

export default async function CategoryBuilderPage({ params }: PageProps<"/admin/categories/[id]">) {
  await connection(); // reads the database, so render on each request
  const { id } = await params;

  let view, library;
  try {
    [view, library] = await Promise.all([getBuilderView(readId(id)), listLibrary()]);
  } catch (error) {
    if (error instanceof ServiceError && error.code === "NOT_FOUND") notFound();
    throw error;
  }
  const { category } = view;

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-8">
      <Link href="/admin" className="flex items-center gap-1 self-start text-sm text-muted-foreground hover:text-foreground">
        <ChevronLeft className="size-4" aria-hidden />
        Categories
      </Link>

      <header className="flex items-start gap-3">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-muted text-2xl" aria-hidden>
          {category.icon ?? "📦"}
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <h1>{category.name}</h1>
          <CategoryStatus
            className="flex-row items-center self-start"
            latestVersion={view.latestVersion}
            hasUnpublishedChanges={view.hasUnpublishedChanges}
          />
          <p className="text-sm text-muted-foreground">
            {view.listingCount === 1 ? "1 listing" : `${view.listingCount} listings`} · changes reach sellers when you publish
          </p>
        </div>
      </header>

      <FieldList categoryId={category.id} categoryName={category.name} fields={view.fields} library={library} />
    </main>
  );
}
