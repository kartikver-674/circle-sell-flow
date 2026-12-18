"use client";

import { useState } from "react";
import { FormProvider, useForm, useWatch } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { DynamicForm, type AttributesForm } from "@/components/form/dynamic-form";
import { defaultAttributes, validateListing } from "@/domain/listing";
import type { CategoryDefinition } from "@/domain/types";

// Valid common fields, so "Check answers" reports only the category's own fields.
const SAMPLE_COMMON = {
  title: "Sample listing title",
  priceInr: 1000,
  condition: "good",
  city: "Bengaluru",
  pincode: "560034",
};

export function FormPreview({ definitions }: { definitions: CategoryDefinition[] }) {
  const [slug, setSlug] = useState(definitions[0]?.category.slug);
  const definition = definitions.find((d) => d.category.slug === slug);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Category">
        {definitions.map((d) => (
          <Button
            key={d.category.slug}
            variant={d.category.slug === slug ? "default" : "outline"}
            aria-pressed={d.category.slug === slug}
            onClick={() => setSlug(d.category.slug)}
          >
            {d.category.name} · v{d.version}
          </Button>
        ))}
      </div>
      {/* key: a new category starts a fresh form with its own defaults */}
      {definition && <PreviewForm key={definition.category.slug} definition={definition} />}
    </div>
  );
}

function PreviewForm({ definition }: { definition: CategoryDefinition }) {
  const form = useForm<AttributesForm>({ defaultValues: { attributes: defaultAttributes(definition) } });
  const attributes = useWatch({ control: form.control, name: "attributes" });
  const [result, setResult] = useState<string | null>(null);

  function check() {
    form.clearErrors();
    const checked = validateListing(definition, { common: SAMPLE_COMMON, attributes: form.getValues("attributes") });
    if (checked.ok) {
      setResult(`Valid. Would store: ${JSON.stringify(checked.value.attributes)}`);
      return;
    }
    setResult(null);
    const paths = Object.keys(checked.errors) as `attributes.${string}`[];
    for (const path of paths) form.setError(path, { message: checked.errors[path] });
    form.setFocus(paths[0]);
  }

  return (
    <FormProvider {...form}>
      <form
        noValidate
        className="flex flex-col gap-8"
        onSubmit={(e) => {
          e.preventDefault();
          check();
        }}
      >
        <DynamicForm definition={definition} />
        <Button type="submit" size="lg" className="h-11 self-start md:h-9">
          Check answers
        </Button>
      </form>
      {result && <p className="rounded-lg bg-accent p-3 text-sm text-accent-foreground">{result}</p>}
      <details className="text-sm">
        <summary className="cursor-pointer text-muted-foreground">Form values (what the form would send)</summary>
        <pre className="mt-2 overflow-x-auto rounded-lg bg-muted p-3">{JSON.stringify(attributes, null, 2)}</pre>
      </details>
    </FormProvider>
  );
}
