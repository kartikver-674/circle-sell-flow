"use client";

// The sell form: the listing's common fields, then the category's own fields.
// One React Hook Form; its resolver is the same validateListing the server
// runs, so the browser and the server can never disagree about the rules.

import { useMemo, useState } from "react";
import { Controller, FormProvider, useForm, useFormContext, useWatch, type FieldError, type Resolver } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { DynamicForm, FormField } from "@/components/form/dynamic-form";
import { CONDITIONS, CONDITION_INFO, defaultAttributes, validateListing, type Attributes, type CommonFields } from "@/domain/listing";
import type { CategoryDefinition, FieldDefinition } from "@/domain/types";

type SellValues = { common: Record<string, unknown>; attributes: Attributes };
type ValidListing = { common: CommonFields; attributes: Attributes };

// The common fields, described like any other field so they render the same
// way. Their rules live in commonSchema (domain/listing.ts), not here.
const basic = (key: string, rest: Omit<FieldDefinition, "key" | "section">): FieldDefinition => ({
  key,
  section: "Basics",
  ...rest,
});
const TITLE = basic("title", {
  type: "text",
  label: "Title",
  required: true,
  helpText: "Brand, model and the detail buyers search for.",
  config: { placeholder: "e.g. Apple iPhone 13, 128 GB, Midnight", maxLength: 80 },
});
const PRICE = basic("priceInr", { type: "number", label: "Price (₹)", required: true, config: { integer: true, placeholder: "e.g. 31500" } });
const DESCRIPTION = basic("description", {
  type: "textarea",
  label: "Description",
  required: false,
  config: { placeholder: "How you used it, what is included, anything a buyer should know.", maxLength: 2000 },
});
const CITY = basic("city", { type: "text", label: "City", required: true, config: { placeholder: "e.g. Bengaluru", maxLength: 60 } });
const PINCODE = basic("pincode", { type: "text", label: "Pincode", required: true, config: { placeholder: "6 digits", maxLength: 6 } });

function listingResolver(definition: CategoryDefinition): Resolver<SellValues, unknown, ValidListing> {
  return async (values) => {
    const result = validateListing(definition, values);
    if (result.ok) return { values: result.value, errors: {} };
    // "common.title" -> { common: { title: { message } } }, the shape React Hook Form expects.
    const errors: Record<string, Record<string, FieldError>> = {};
    for (const [path, message] of Object.entries(result.errors)) {
      const [group, key] = path.split(".");
      (errors[group] ??= {})[key] = { type: "validate", message };
    }
    return { values: {}, errors };
  };
}

export function SellForm({ definition }: { definition: CategoryDefinition }) {
  const resolver = useMemo(() => listingResolver(definition), [definition]);
  const form = useForm<SellValues, unknown, ValidListing>({
    defaultValues: {
      common: { title: "", priceInr: "", description: "", city: "", pincode: "" },
      attributes: defaultAttributes(definition),
    },
    resolver,
    mode: "onTouched", // errors appear once the seller leaves a field, then update as they type
  });
  const [status, setStatus] = useState<"invalid" | "valid" | null>(null);

  // TEMPORARY until build step 15 adds the create-listing endpoint: a valid form only says so.
  function onValid() {
    setStatus("valid");
  }

  return (
    <FormProvider {...form}>
      <form
        noValidate
        className="flex flex-col gap-10"
        onSubmit={form.handleSubmit(onValid, () => setStatus("invalid"))}
      >
        <section className="flex flex-col gap-5" aria-labelledby="basics-heading">
          <h2 id="basics-heading">Basics</h2>
          <FormField field={TITLE} name="common.title" id="field-common-title" />
          <FormField field={PRICE} name="common.priceInr" id="field-common-priceInr" />
          <PriceInWords />
          <ConditionField />
          <FormField field={DESCRIPTION} name="common.description" id="field-common-description" />
          <div className="grid gap-5 sm:grid-cols-2">
            <FormField field={CITY} name="common.city" id="field-common-city" />
            <FormField field={PINCODE} name="common.pincode" id="field-common-pincode" />
          </div>
        </section>

        <DynamicForm definition={definition} />

        <div className="flex flex-col gap-3 border-t pt-6">
          {status === "invalid" && (
            <p role="alert" className="text-sm text-destructive">
              Some fields need attention. The first one is selected.
            </p>
          )}
          {status === "valid" && (
            <p role="status" className="rounded-lg bg-accent p-3 text-sm text-accent-foreground">
              All details look good.
            </p>
          )}
          <Button type="submit" size="lg" className="h-12 text-base sm:self-start sm:px-8">
            Post listing
          </Button>
        </div>
      </form>
    </FormProvider>
  );
}

// "₹31,500" under the price, so a missing or extra zero is easy to spot.
function PriceInWords() {
  const price = useWatch({ name: "common.priceInr" });
  if (typeof price !== "number" || price <= 0) return null;
  return <p className="-mt-3 text-sm text-muted-foreground">₹{price.toLocaleString("en-IN")}</p>;
}

// Three cards, each saying what the grade means.
function ConditionField() {
  const { control } = useFormContext();
  const errorId = "field-common-condition-error";
  return (
    <Controller
      control={control}
      name="common.condition"
      render={({ field, fieldState }) => (
        <fieldset aria-describedby={fieldState.error ? errorId : undefined} className="flex min-w-0 flex-col gap-2">
          <legend className="mb-2 text-sm font-medium">Overall condition</legend>
          <div className="grid gap-2 sm:grid-cols-3">
            {CONDITIONS.map((condition, i) => (
              <label
                key={condition}
                className="flex cursor-pointer gap-3 rounded-xl border border-input p-3 transition-colors has-[:checked]:border-primary has-[:checked]:bg-accent has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50"
              >
                <input
                  type="radio"
                  id={`field-common-condition-${condition}`}
                  name={field.name}
                  value={condition}
                  checked={field.value === condition}
                  onChange={() => field.onChange(condition)}
                  onBlur={field.onBlur}
                  ref={i === 0 ? field.ref : undefined}
                  className="mt-1 size-4 shrink-0 accent-primary"
                />
                <span className="flex flex-col gap-0.5">
                  <span className="font-medium">{CONDITION_INFO[condition].label}</span>
                  <span className="text-sm text-muted-foreground">{CONDITION_INFO[condition].description}</span>
                </span>
              </label>
            ))}
          </div>
          {fieldState.error && (
            <p id={errorId} className="text-sm text-destructive">
              {fieldState.error.message}
            </p>
          )}
        </fieldset>
      )}
    />
  );
}
