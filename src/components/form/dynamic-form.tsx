"use client";

// Renders any category's fields from its published definition. It knows
// nothing about phones or sofas: what to ask, in what order, and when to show
// a field all come from the definition. Answers live in the surrounding
// React Hook Form under `attributes.<key>`.

import { ShieldCheck } from "lucide-react";
import { Controller, useFormContext, useWatch } from "react-hook-form";
import { cn } from "@/lib/utils";
import { describeRule } from "@/domain/definition";
import { computeVisibility, type Attributes } from "@/domain/listing";
import type { CategoryDefinition, FieldDefinition } from "@/domain/types";
import { fieldInputs, type FieldInputProps } from "./field-inputs";

export type AttributesForm = { attributes: Attributes };

export function DynamicForm({ definition }: { definition: CategoryDefinition }) {
  const { control } = useFormContext<AttributesForm>();
  const values = useWatch({ control, name: "attributes" }) ?? {};
  const visible = computeVisibility(definition, values);

  // Neighbouring fields with the same section share one heading.
  const sections: { title: string; fields: FieldDefinition[] }[] = [];
  for (const field of definition.fields) {
    if (!visible.has(field.key)) continue;
    const last = sections.at(-1);
    if (last?.title === field.section) last.fields.push(field);
    else sections.push({ title: field.section, fields: [field] });
  }

  return (
    // @container: the grid follows the space it gets (two columns on the sell page, one in the admin preview phone)
    <div className="@container flex flex-col gap-6">
      {sections.map((section, i) => (
        <section key={`${section.title}-${i}`} className="flex flex-col gap-2.5">
          <h3 className="text-[13px] font-semibold tracking-[0.04em] text-muted-foreground uppercase">{section.title}</h3>
          {/* short fields pair up; wide ones (choices, long text, revealed fields) take the row */}
          <div className="grid gap-x-3 gap-y-[18px] @lg:grid-cols-2">
            {section.fields.map((field) => {
              const id = `field-${field.key}`;
              const formField = <FormField field={field} name={`attributes.${field.key}`} id={id} />;
              if (field.visibleWhen) {
                // A field revealed by an answer above it, and why it is here.
                return (
                  <div key={field.key} className="flex flex-col gap-2 rounded-2xl bg-lime-tint p-4 @lg:col-span-2">
                    {formField}
                    <p className="text-[13px] text-[#4f524e]">{describeRule(field.visibleWhen, definition.fields, "Shown because")}.</p>
                  </div>
                );
              }
              return (
                <div key={field.key} className={cn(fieldInputs[field.type].wide && "@lg:col-span-2")}>
                  {formField}
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}

// One field: label, input, help text, pickup note and error, wired to the
// surrounding form under `name`. Used for the category's fields and, with
// fixed definitions, for the listing's common fields too.
export function FormField({
  field,
  name,
  id,
  inputMode,
  autoComplete,
  prefix,
  echo,
}: {
  field: FieldDefinition;
  name: string;
  id: string;
  inputMode?: FieldInputProps["inputMode"];
  autoComplete?: string;
  prefix?: string;
  echo?: FieldInputProps["echo"];
}) {
  const { control } = useFormContext();
  const { Input, group } = fieldInputs[field.type];
  const helpId = `${id}-help`;
  const errorId = `${id}-error`;

  return (
    <Controller
      control={control}
      name={name}
      render={({ field: control, fieldState }) => {
        const error = fieldState.error?.message;
        const describedBy = [field.helpText && helpId, error && errorId].filter(Boolean).join(" ") || undefined;
        const label = (
          <>
            {field.label}
            {!field.required && <span className="font-normal text-muted-foreground"> (optional)</span>}
          </>
        );
        const input = (
          <Input
            field={field}
            id={id}
            name={control.name}
            value={control.value}
            onChange={control.onChange}
            onBlur={control.onBlur}
            inputRef={control.ref}
            invalid={Boolean(error)}
            describedBy={describedBy}
            inputMode={inputMode}
            autoComplete={autoComplete}
            prefix={prefix}
            echo={echo}
          />
        );
        const notes = (
          <>
            {field.helpText && (
              <p id={helpId} className="text-[13px] text-muted-foreground">
                {field.helpText}
              </p>
            )}
            {field.verifyAtPickup && (
              <p className="inline-flex items-center gap-1.5 text-[13px] text-primary">
                <ShieldCheck className="size-3.5" strokeWidth={2.2} aria-hidden />
                Checked at pickup
              </p>
            )}
            {error && (
              <p id={errorId} className="text-[13px] text-destructive">
                {error}
              </p>
            )}
          </>
        );

        return group ? (
          <fieldset aria-describedby={describedBy} className="flex min-w-0 flex-col gap-1.5">
            <legend className="mb-2 text-[15px] font-medium">{label}</legend>
            {input}
            {notes}
          </fieldset>
        ) : (
          <div className="flex flex-col gap-1.5">
            <label htmlFor={id} className="text-[15px] font-medium">
              {label}
            </label>
            {input}
            {notes}
          </div>
        );
      }}
    />
  );
}
