import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft, Check } from "lucide-react";
import { CategoryIcon } from "@/components/category-icon";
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
    <>
      <section className="border-b bg-card">
        <div className="mx-auto w-full max-w-[1240px] px-4 pt-3.5 pb-[18px] md:px-6">
          <Link href="/admin" className="inline-flex h-7 items-center gap-1.5 text-[13px] text-muted-foreground hover:text-primary">
            <ArrowLeft className="size-3.5" aria-hidden />
            Categories
          </Link>
          <div className="mt-1 flex flex-wrap items-center gap-3.5">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-accent text-primary" aria-hidden>
              <CategoryIcon name={category.icon} className="size-5" strokeWidth={1.8} />
            </span>
            <div className="min-w-0 flex-[1_1_300px]">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1>{category.name}</h1>
                <CategoryStatus latestVersion={view.latestVersion} hasUnpublishedChanges={view.hasUnpublishedChanges} />
              </div>
              <p className="text-[13px] text-muted-foreground">
                {view.fields.length === 1 ? "1 field" : `${view.fields.length} fields`} ·{" "}
                {view.listingCount === 1 ? "1 listing" : `${view.listingCount} listings`} · slug{" "}
                <span className="font-mono">{category.slug}</span>
              </p>
            </div>
            <PublishBar
              categoryId={category.id}
              categoryName={category.name}
              latestVersion={view.latestVersion}
              hasUnpublishedChanges={view.hasUnpublishedChanges}
              problemCount={problems.length}
              listingCount={view.listingCount}
            />
          </div>
        </div>
      </section>

      <main className="mx-auto flex w-full max-w-[1240px] flex-1 flex-wrap items-start gap-5 px-4 pt-5 pb-16 md:px-6">
        <div className="flex min-w-0 flex-[999_1_600px] flex-col gap-3.5">
          {problems.length > 0 ? (
            <section aria-labelledby="problems-heading" className="flex flex-col gap-1.5 rounded-[12px] border border-destructive/30 bg-error-bg px-3.5 py-3">
              <h2 id="problems-heading" className="text-[13px] text-destructive">
                Fix before publishing
              </h2>
              <ul className="flex list-disc flex-col gap-1 pl-5 text-[13px]">
                {problems.map((problem, i) => (
                  <li key={`${problem.fieldKey ?? "category"}-${i}`}>{problem.message}</li>
                ))}
              </ul>
            </section>
          ) : (
            <p className="flex items-center gap-2.5 rounded-[12px] bg-success-tint px-3.5 py-2.5 text-[13px] text-success-ink">
              <Check className="size-4" aria-hidden />
              {view.hasUnpublishedChanges ? "No problems. Ready to publish." : "No problems. Sellers see this version."}
            </p>
          )}
          <FieldList categoryId={category.id} categoryName={category.name} fields={view.fields} library={library} />
        </div>
        <aside className="min-w-0 flex-[1_1_340px] lg:sticky lg:top-5">
          <PreviewPane definition={view.draftDefinition} categoryName={category.name} />
        </aside>
      </main>
    </>
  );
}
