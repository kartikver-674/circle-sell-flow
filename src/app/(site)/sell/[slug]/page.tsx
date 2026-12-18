import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ChevronLeft } from "lucide-react";
import { getPublishedForm } from "@/server/categories";
import { SellForm } from "./sell-form";

// Step 2 of selling: the form for this category, built from its latest
// published version. There is no hard-coded form for any category.
export default async function SellCategoryPage({ params }: PageProps<"/sell/[slug]">) {
  await connection(); // reads the database, so render on each request
  const { slug } = await params;
  const published = await getPublishedForm(slug);
  if (!published) notFound();
  const { definition } = published;

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-8">
      <Link href="/sell" className="flex items-center gap-1 self-start text-sm text-muted-foreground hover:text-foreground">
        <ChevronLeft className="size-4" aria-hidden />
        Change category
      </Link>
      <header className="flex flex-col gap-1">
        <h1>Sell your {definition.category.name.toLowerCase()}</h1>
        <p className="text-muted-foreground">Tell buyers about it. Anything marked (optional) can be skipped.</p>
      </header>
      <SellForm definition={definition} />
    </main>
  );
}
