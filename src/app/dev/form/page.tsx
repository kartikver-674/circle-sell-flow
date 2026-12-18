// TEMPORARY (build plan step 8): renders every published category's form so
// the dynamic form can be checked before the sell flow exists. Removed in
// step 14, when /sell replaces it.

import { connection } from "next/server";
import { getPublishedForm, listSellableCategories } from "@/server/categories";
import type { CategoryDefinition } from "@/domain/types";
import { FormPreview } from "./form-preview";

export default async function FormPreviewPage() {
  await connection(); // reads the database, so render on each request
  const categories = await listSellableCategories();
  const forms = await Promise.all(categories.map((c) => getPublishedForm(c.slug)));
  const definitions = forms.filter((f) => f !== null).map((f) => f.definition as CategoryDefinition);

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 px-4 py-8">
      <header className="flex flex-col gap-1">
        <h1>Form preview</h1>
        <p className="text-muted-foreground">Temporary page for checking the dynamic form. The sell flow replaces it.</p>
      </header>
      <FormPreview definitions={definitions} />
    </main>
  );
}
