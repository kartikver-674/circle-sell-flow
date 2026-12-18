"use client";

// Renders any category's fields from its published definition. It knows
// nothing about phones or sofas: what to ask, in what order, and when to show
// a field all come from the definition. Answers live in the surrounding
// React Hook Form under `attributes.<key>`.

import { Controller, useFormContext, useWatch } from "react-hook-form";
import { Label } from "@/components/ui/label";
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
    <div className="flex flex-col gap-8">
      {sections.map((section, i) => (
        <section key={`${section.title}-${i}`} className="flex flex-col gap-5">
          <h2>{section.title}</h2>
          {section.fields.map((field) => (
            <FormField key={field.key} field={field} name={`attributes.${field.key}`} id={`field-${field.key}`} />
          ))}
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
}: {
  field: FieldDefinition;
  name: string;
  id: string;
  inputMode?: FieldInputProps["inputMode"];
  autoComplete?: string;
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
            {!field.required && <span className="font-normal text-muted-foreground">(optional)</span>}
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
          />
        );
        const notes = (
          <>
            {field.helpText && (
              <p id={helpId} className="text-sm text-muted-foreground">
                {field.helpText}
              </p>
            )}
            {field.verifyAtPickup && <p className="text-sm text-muted-foreground">Checked at pickup.</p>}
            {error && (
              <p id={errorId} className="text-sm text-destructive">
                {error}
              </p>
            )}
          </>
        );

        return group ? (
          <fieldset aria-describedby={describedBy} className="flex min-w-0 flex-col gap-2">
            {/* same layout as the shadcn Label, so both kinds of field look alike */}
            <legend className="mb-2 flex items-center gap-2 text-sm font-medium">{label}</legend>
            {input}
            {notes}
          </fieldset>
        ) : (
          <div className="flex flex-col gap-2">
            <Label htmlFor={id}>{label}</Label>
            {input}
            {notes}
          </div>
        );
      }}
    />
  );
}
