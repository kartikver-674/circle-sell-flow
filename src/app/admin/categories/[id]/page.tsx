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
import { PreviewPane } from "./preview-pane";
import { PublishBar } from "./publish-bar";

// The category builder: edit the draft on the left, try it on the right,
// publish when it is ready. Every change re-reads this page from the server.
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
  const { category, problems } = view;

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-8">
      <Link href="/admin" className="-my-3 flex h-11 items-center gap-1 self-start text-sm text-muted-foreground hover:text-foreground">
        <ChevronLeft className="size-4" aria-hidden />
        Categories
      </Link>

      <header className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <div className="flex min-w-0 flex-1 items-start gap-3">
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
              {view.listingCount === 1 ? "1 listing" : `${view.listingCount} listings`}
            </p>
          </div>
        </div>
        <PublishBar
          categoryId={category.id}
          categoryName={category.name}
          latestVersion={view.latestVersion}
          hasUnpublishedChanges={view.hasUnpublishedChanges}
          problemCount={problems.length}
          listingCount={view.listingCount}
        />
      </header>

      {problems.length > 0 && (
        <section
          aria-labelledby="problems-heading"
          className="flex flex-col gap-2 rounded-xl border border-destructive/30 bg-destructive/5 p-4"
        >
          <h2 id="problems-heading" className="text-base text-destructive">
            Fix before publishing
          </h2>
          <ul className="flex list-disc flex-col gap-1 pl-5 text-sm">
            {problems.map((problem, i) => (
              <li key={`${problem.fieldKey ?? "category"}-${i}`}>{problem.message}</li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start">
        <FieldList categoryId={category.id} categoryName={category.name} fields={view.fields} library={library} />
        <aside className="lg:sticky lg:top-6">
          <PreviewPane definition={view.draftDefinition} />
        </aside>
      </div>
    </main>
  );
}
