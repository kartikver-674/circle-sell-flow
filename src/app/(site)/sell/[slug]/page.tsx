import { BRAND } from "@/lib/brand";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft } from "lucide-react";
import { cache } from "react";
import { getPublishedForm } from "@/server/categories";
import { SellForm } from "./sell-form";

// One database read per request, shared by the page and its <title>.
const loadForm = cache(getPublishedForm);

export async function generateMetadata({ params }: PageProps<"/sell/[slug]">): Promise<Metadata> {
  await connection();
  const published = await loadForm((await params).slug);
  return { title: published ? `Sell your ${published.categoryName.toLowerCase()} · ${BRAND}` : `Not found · ${BRAND}` };
}

// Step 2 of selling: the form for this category, built from its latest
// published version. There is no hard-coded form for any category.
export default async function SellCategoryPage({ params }: PageProps<"/sell/[slug]">) {
  await connection(); // reads the database, so render on each request
  const { slug } = await params;
  const published = await loadForm(slug);
  if (!published) notFound();
  const { definition, categoryName } = published; // categoryName: the current name, even if renamed since publishing

  return (
    <main className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col px-4 pt-5 pb-20 md:px-8 md:pt-7">
      <Link href="/sell" className="flex h-11 items-center gap-1.5 self-start text-sm text-muted-foreground hover:text-primary">
        <ArrowLeft className="size-4" aria-hidden />
        Change category
      </Link>
      <header className="mt-1 mb-7 flex flex-col gap-1.5">
        <h1 className="text-[34px] leading-[1.05] tracking-[-0.035em] md:text-[44px]">Sell your {categoryName.toLowerCase()}</h1>
        <p className="text-muted-foreground">Three short parts. Anything marked optional can be skipped.</p>
      </header>
      <SellForm definition={definition} categoryName={categoryName} />
    </main>
  );
}
