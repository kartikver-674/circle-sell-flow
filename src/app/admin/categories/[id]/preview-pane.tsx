"use client";

import { useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { DynamicForm, type AttributesForm } from "@/components/form/dynamic-form";
import { defaultAttributes, validateListing } from "@/domain/listing";
import type { CategoryDefinition } from "@/domain/types";

// Valid common fields, so "Check answers" reports only this category's own fields.
const SAMPLE_COMMON = { title: "Preview listing", priceInr: 1000, condition: "good", city: "Bengaluru", pincode: "560034" };

// The real seller form, rendered from the draft. The admin can try it (click
// Yes, watch the next field appear) before anything reaches sellers.
export function PreviewPane({ definition, categoryName }: { definition: CategoryDefinition; categoryName: string }) {
  const defaults = defaultAttributes(definition);
  return (
    <section aria-labelledby="preview-heading" className="rounded-xl border bg-card px-4 pt-3.5 pb-[18px]">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="preview-heading" className="text-[14.5px]">
          Preview
        </h2>
        <p className="text-xs text-muted-foreground">Draft · answers here aren&apos;t saved</p>
      </div>
      {/* The phone shows the seller's look, so it switches back to the seller theme. */}
      <div className="theme-seller mx-auto mt-3.5 w-full max-w-[320px] rounded-[36px] border-[10px] border-nav text-sm">
        <div className="max-h-[75dvh] overflow-y-auto rounded-[26px] px-4 pt-[18px] pb-[22px]">
          <p className="mb-4 font-heading text-lg font-bold">{categoryName} details</p>
          {definition.fields.length === 0 ? (
            <p className="py-12 text-center text-sm text-muted-foreground">Add fields to see the form.</p>
          ) : (
            // A change of defaults starts a fresh form; other edits keep the admin's test answers.
            <PreviewForm key={JSON.stringify(defaults)} definition={definition} defaults={defaults} />
          )}
        </div>
      </div>
    </section>
  );
}

function PreviewForm({
  definition,
  defaults,
}: {
  definition: CategoryDefinition;
  defaults: AttributesForm["attributes"];
}) {
  const form = useForm<AttributesForm>({ defaultValues: { attributes: defaults } });
  const [valid, setValid] = useState(false);

  function check() {
    form.clearErrors();
    const result = validateListing(definition, { common: SAMPLE_COMMON, attributes: form.getValues("attributes") });
    setValid(result.ok);
    if (result.ok) return;
    const paths = Object.keys(result.errors) as `attributes.${string}`[];
    for (const path of paths) form.setError(path, { message: result.errors[path] });
  }

  return (
    <FormProvider {...form}>
      <form
        noValidate
        className="flex flex-col gap-6"
        onSubmit={(e) => {
          e.preventDefault();
          check();
        }}
        onChange={() => setValid(false)}
      >
        <DynamicForm definition={definition} />
        <Button type="submit" className="h-11">
          Check answers
        </Button>
        {valid && (
          <p role="status" className="rounded-lg bg-accent p-3 text-sm text-accent-foreground">
            All answers are valid.
          </p>
        )}
      </form>
    </FormProvider>
  );
}
