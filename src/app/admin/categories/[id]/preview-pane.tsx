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
export function PreviewPane({ definition }: { definition: CategoryDefinition }) {
  const defaults = defaultAttributes(definition);
  return (
    <section aria-labelledby="preview-heading" className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h2 id="preview-heading">Preview</h2>
        <p className="text-sm text-muted-foreground">
          This category&apos;s part of the sell form, as sellers will see it after you publish. Answers here are not
          saved.
        </p>
      </div>
      <div className="mx-auto w-full max-w-[380px] rounded-[2rem] border-[6px] border-foreground/80 bg-background shadow-sm">
        <div className="max-h-[75dvh] overflow-y-auto rounded-[1.6rem] p-4">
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
        <Button type="submit" variant="outline" className="h-11 md:h-9">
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
