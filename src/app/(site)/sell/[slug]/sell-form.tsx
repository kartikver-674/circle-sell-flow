"use client";

// The sell form: the listing's common fields, the category's own fields and
// photos, then a review of exactly what will be posted.
// One React Hook Form; its resolver is the same validateListing the server
// runs, so the browser and the server can never disagree about the rules.

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { flushSync } from "react-dom";
import { ArrowRight } from "lucide-react";
import { Controller, FormProvider, useForm, useFormContext, type FieldError, type Resolver } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { DynamicForm, FormField } from "@/components/form/dynamic-form";
import { SpecList } from "@/components/spec-list";
import { CONDITIONS, CONDITION_INFO, defaultAttributes, validateListing, type Attributes, type CommonFields } from "@/domain/listing";
import type { CategoryDefinition, FieldDefinition } from "@/domain/types";
import { PhotoPicker, type Photo } from "./photo-picker";

type SellValues = { common: Record<string, unknown>; attributes: Attributes };
type ValidListing = { common: CommonFields; attributes: Attributes };
type Status =
  | { kind: "invalid" }
  | { kind: "photos" } // review was held back by photos; the message is worked out live
  | { kind: "changed"; message: string }
  | { kind: "failed"; message: string }
  | null;

// Why photos stop the seller from reviewing, if they do. Worked out from the
// photos each time, so the message goes away as soon as the problem does.
function photoProblem(photos: Photo[]): string | null {
  if (photos.some((p) => p.status === "uploading")) return "Wait for your photos to finish uploading.";
  if (photos.some((p) => p.status === "failed")) return "Remove the photos that failed to upload, then add them again.";
  return null;
}

// Move the seller's focus (and view) to a heading after the screen changes.
function focusHeading(id: string) {
  document.getElementById(id)?.focus();
  window.scrollTo({ top: 0 });
}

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
const PRICE = basic("priceInr", { type: "number", label: "Price", required: true, config: { integer: true, placeholder: "e.g. 31500" } });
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

export function SellForm({ definition, categoryName }: { definition: CategoryDefinition; categoryName: string }) {
  const resolver = useMemo(() => listingResolver(definition), [definition]);
  const form = useForm<SellValues, unknown, ValidListing>({
    defaultValues: {
      common: { title: "", priceInr: "", description: "", city: "", pincode: "" },
      attributes: defaultAttributes(definition),
    },
    resolver,
    mode: "onTouched", // errors appear once the seller leaves a field, then update as they type
  });
  const router = useRouter();
  // What to tell the seller next to the button. "changed": the category was
  // republished while they were filling in the form.
  const [status, setStatus] = useState<Status>(null);
  const [posting, setPosting] = useState(false);
  // The validated listing being reviewed; null while the seller is on the form.
  const [review, setReview] = useState<ValidListing | null>(null);
  const [photos, setPhotos] = useState<Photo[]>([]);

  function openReview(listing: ValidListing) {
    if (photoProblem(photos)) return setStatus({ kind: "photos" });
    setStatus(null);
    flushSync(() => setReview(listing)); // render the review before moving focus to it
    focusHeading("review-heading");
  }

  function backToForm() {
    setStatus(null);
    flushSync(() => setReview(null));
    focusHeading("basics-heading");
  }

  async function post(listing: ValidListing) {
    setStatus(null);
    setPosting(true);
    try {
      const response = await fetch("/api/listings", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          categoryId: definition.category.id,
          definitionVersion: definition.version, // the server refuses an out-of-date form
          ...listing,
          images: photos.map((p) => ({ url: p.url, publicId: p.publicId })), // in order: the first is the cover
        }),
      });
      const data = await response.json().catch(() => null);
      if (response.ok) {
        router.push(`/listings/${data.id}?posted=1`);
        return; // keep the button disabled while the page changes
      }
      const error = data?.error;
      if (error?.code === "VALIDATION_FAILED" && error.fields) {
        // The server's rules are the same as ours, so this only happens if they
        // changed or the request was tampered with. Show each error in place.
        const paths = Object.keys(error.fields) as (`common.${string}` | `attributes.${string}`)[];
        flushSync(() => setReview(null)); // back to the form, where the fields are
        for (const path of paths) form.setError(path, { type: "server", message: error.fields[path] });
        form.setFocus(paths[0]);
        setStatus({ kind: "invalid" });
      } else if (error?.code === "DEFINITION_CHANGED") {
        setStatus({ kind: "changed", message: error.message });
      } else {
        setStatus({ kind: "failed", message: error?.message ?? "Something went wrong. Please try again." });
      }
    } catch {
      setStatus({ kind: "failed", message: "Could not reach the server. Check your connection and try again." });
    }
    setPosting(false);
  }

  return (
    <FormProvider {...form}>
      {/* Hidden, not removed, while reviewing: every answer is still there after "Edit". */}
      <form
        noValidate
        hidden={review !== null}
        className="flex flex-wrap items-start gap-8"
        onSubmit={form.handleSubmit(openReview, () => setStatus({ kind: "invalid" }))}
      >
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-5">
          <SectionCard number={1} headingId="basics-heading" title="Basics">
            <div className="flex flex-col gap-[18px]">
              <FormField field={TITLE} name="common.title" id="field-common-title" />
              <FormField field={PRICE} name="common.priceInr" id="field-common-priceInr" prefix="₹" echo={priceEcho} />
              <ConditionField />
              <FormField field={DESCRIPTION} name="common.description" id="field-common-description" />
              <div className="grid grid-cols-2 gap-3">
                <FormField field={CITY} name="common.city" id="field-common-city" autoComplete="address-level2" />
                <FormField
                  field={PINCODE}
                  name="common.pincode"
                  id="field-common-pincode"
                  inputMode="numeric"
                  autoComplete="postal-code"
                />
              </div>
            </div>
          </SectionCard>

          <SectionCard
            number={2}
            headingId="details-heading"
            title={`${categoryName} details`}
            subtitle={`Asked because you picked ${categoryName}.`}
          >
            <DynamicForm definition={definition} />
          </SectionCard>

          <SectionCard number={3} headingId="photos-heading" title="Photos" titleNote="(optional, up to 8)">
            <PhotoPicker photos={photos} setPhotos={setPhotos} />
          </SectionCard>
        </div>

        <aside className="flex w-full min-w-0 flex-[1_1_300px] flex-col gap-3.5 lg:sticky lg:top-6">
          {!review && <StatusMessage status={status} photoProblem={photoProblem(photos)} />}
          <Button type="submit" className="h-[52px] w-full gap-2 text-base font-semibold">
            Review listing
            <ArrowRight className="size-[18px]" aria-hidden />
          </Button>
          <p className="text-center text-[13px] text-muted-foreground">You&apos;ll see everything once more before it goes live.</p>
        </aside>
      </form>

      {review && (
        <Review
          listing={review}
          definition={definition}
          categoryName={categoryName}
          photos={photos}
          status={status}
          posting={posting}
          onEdit={backToForm}
          onPost={() => post(review)}
        />
      )}
    </FormProvider>
  );
}

// "₹31,500" inside the price box, so a missing or extra zero is easy to spot.
function priceEcho(value: unknown) {
  if (typeof value !== "number" || value <= 0) return null;
  return (
    <span className="shrink-0 text-sm font-medium text-primary" aria-hidden>
      ₹{value.toLocaleString("en-IN")}
    </span>
  );
}

// One numbered part of the form: a white card with a green number.
function SectionCard({
  number,
  headingId,
  title,
  titleNote,
  subtitle,
  children,
}: {
  number: number;
  headingId: string;
  title: string;
  titleNote?: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={headingId} className="rounded-[24px] bg-card p-5 md:p-7">
      <h2
        id={headingId}
        tabIndex={-1}
        className={cn("flex flex-wrap items-center gap-x-3 gap-y-1 text-2xl tracking-[-0.02em] outline-none", subtitle ? "mb-1" : "mb-5")}
      >
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary font-sans text-[15px] font-semibold text-primary-foreground" aria-hidden>
          {number}
        </span>
        {title}
        {titleNote && <span className="font-sans text-[15px] font-normal text-muted-foreground">{titleNote}</span>}
      </h2>
      {subtitle && <p className="mb-5 ml-11 text-sm text-muted-foreground">{subtitle}</p>}
      {children}
    </section>
  );
}

function StatusMessage({ status, photoProblem }: { status: Status; photoProblem?: string | null }) {
  if (status?.kind === "photos") {
    return photoProblem ? (
      <p role="alert" className="text-sm text-destructive">
        {photoProblem}
      </p>
    ) : null;
  }
  if (status?.kind === "invalid") {
    return (
      <p role="alert" className="text-sm text-destructive">
        Some fields need attention. The first one is selected.
      </p>
    );
  }
  if (status?.kind === "changed") {
    return (
      <div role="alert" className="flex flex-col gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm sm:flex-row sm:items-center">
        <p className="flex-1">{status.message}</p>
        <Button type="button" variant="outline" className="h-11 md:h-9" onClick={() => window.location.reload()}>
          Reload the form
        </Button>
      </div>
    );
  }
  if (status?.kind === "failed") {
    return (
      <p role="alert" className="text-sm text-destructive">
        {status.message}
      </p>
    );
  }
  return null;
}

// Exactly what will be posted: the cleaned values (trimmed, hidden fields
// removed), shown the way the product page shows them.
function Review({
  listing,
  definition,
  categoryName,
  photos,
  status,
  posting,
  onEdit,
  onPost,
}: {
  listing: ValidListing;
  definition: CategoryDefinition;
  categoryName: string;
  photos: Photo[];
  status: Status;
  posting: boolean;
  onEdit: () => void;
  onPost: () => void;
}) {
  const { common } = listing;
  const condition = CONDITION_INFO[common.condition];
  return (
    <section aria-labelledby="review-heading" className="flex max-w-[840px] flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h2 id="review-heading" tabIndex={-1} className="text-[28px] tracking-[-0.02em] outline-none">
          Check your listing
        </h2>
        <p className="text-muted-foreground">This is what buyers will see. Edit anything before you post.</p>
      </div>

      {photos.length > 0 ? (
        <ul className="grid grid-cols-4 gap-2" aria-label="Photos">
          {photos.map((photo, i) => (
            <li
              key={photo.key}
              className={cn("relative overflow-hidden bg-muted", i === 0 ? "col-span-4 aspect-[4/3] rounded-[28px]" : "aspect-square rounded-2xl")}
            >
              <Image src={photo.preview} alt={i === 0 ? "Cover photo" : `Photo ${i + 1}`} fill unoptimized className="object-cover" />
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-[20px] bg-card p-5 text-sm text-muted-foreground">No photos. Buyers will see a placeholder.</p>
      )}

      <div className="flex flex-col gap-2 rounded-[24px] bg-card p-5 md:p-7">
        <p className="text-sm font-medium text-muted-foreground">{categoryName}</p>
        <p className="font-heading text-2xl leading-tight font-bold tracking-[-0.02em]">{common.title}</p>
        <p className="font-heading text-[32px] font-bold tracking-[-0.03em] text-primary">₹{common.priceInr.toLocaleString("en-IN")}</p>
        <p className="text-[15px]">
          <span className="font-semibold">Condition: {condition.label}.</span>{" "}
          <span className="text-muted-foreground">{condition.description}</span>
        </p>
        <p className="text-[15px] text-muted-foreground">
          {common.city} {common.pincode}
        </p>
        {common.description && <p className="mt-1 whitespace-pre-line">{common.description}</p>}
      </div>

      <SpecList definition={definition} attributes={listing.attributes} />

      <div className="flex flex-col gap-3 pt-2">
        <StatusMessage status={status} />
        <div className="flex flex-col-reverse gap-2 sm:flex-row">
          <Button type="button" variant="outline" className="h-[52px] bg-card text-base sm:px-8" onClick={onEdit}>
            Edit
          </Button>
          <Button type="button" disabled={posting} className="h-[52px] flex-1 text-base font-semibold sm:px-8" onClick={onPost}>
            {posting ? "Posting…" : "Post listing"}
          </Button>
        </div>
      </div>
    </section>
  );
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
        <fieldset aria-describedby={fieldState.error ? errorId : undefined} className="flex min-w-0 flex-col gap-1.5">
          <legend className="mb-2 text-[15px] font-medium">Overall condition</legend>
          <div className="grid gap-2.5 sm:grid-cols-3">
            {CONDITIONS.map((condition, i) => (
              <label
                key={condition}
                className={cn(
                  "relative flex cursor-pointer flex-col gap-1 rounded-2xl border-2 bg-white p-3.5 transition-colors",
                  "has-[:checked]:border-primary has-[:checked]:bg-lime-tint has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/40",
                  fieldState.error ? "border-error-border" : "border-border",
                )}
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
                  className="absolute inset-0 size-full cursor-pointer appearance-none rounded-2xl opacity-0"
                />
                <span className="font-semibold">{CONDITION_INFO[condition].label}</span>
                <span className="text-[13px] leading-snug text-[#4f524e]">{CONDITION_INFO[condition].description}</span>
              </label>
            ))}
          </div>
          {fieldState.error && (
            <p id={errorId} className="text-[13px] text-destructive">
              {fieldState.error.message}
            </p>
          )}
        </fieldset>
      )}
    />
  );
}
