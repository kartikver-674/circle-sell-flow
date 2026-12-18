"use client";

// The React half of the field-type registry: one input per type. Typed
// Record<FieldType, ...>, so adding a type to FIELD_TYPES fails to compile
// until it has an input here too.

import { useState, type ComponentType } from "react";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { TEXT_MAX, TEXTAREA_MAX, type FieldType } from "@/domain/field-types";
import type { FieldDefinition, Option } from "@/domain/types";

export type FieldInputProps = {
  field: FieldDefinition;
  id: string;
  name: string;
  value: unknown;
  onChange: (value: unknown) => void;
  onBlur: () => void;
  inputRef: (element: HTMLElement | null) => void; // lets the form focus the first invalid field
  invalid: boolean;
  describedBy?: string;
  // Phone keyboard and autofill hints, for fields with a fixed meaning (pincode, city).
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
  autoComplete?: string;
};

// group: the input is several controls (radio, checkbox), so it is labelled
// by a <fieldset> and <legend> instead of a <label for>.
export const fieldInputs: Record<FieldType, { Input: ComponentType<FieldInputProps>; group: boolean }> = {
  text: { Input: TextInput, group: false },
  textarea: { Input: TextareaInput, group: false },
  number: { Input: NumberInput, group: false },
  select: { Input: SelectInput, group: false },
  radio: { Input: RadioInput, group: true },
  multiselect: { Input: MultiselectInput, group: true },
  date: { Input: DateInput, group: false },
  boolean: { Input: BooleanInput, group: true },
};

// Native controls styled to match the shadcn Input. 44px tall on phones for
// thumbs; 16px text on phones so iOS does not zoom in on focus.
const nativeControl =
  "h-11 w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 text-base outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:h-9 md:text-sm";

function asText(value: unknown): string {
  if (typeof value === "string") return value;
  if (typeof value === "number") return String(value);
  return "";
}

function common(props: FieldInputProps) {
  return {
    id: props.id,
    name: props.name,
    onBlur: props.onBlur,
    "aria-invalid": props.invalid || undefined,
    "aria-describedby": props.describedBy,
    autoComplete: props.autoComplete,
  };
}

function TextInput(props: FieldInputProps) {
  const { field, value, onChange, inputRef } = props;
  return (
    <Input
      {...common(props)}
      ref={inputRef}
      className="h-11 md:h-9"
      inputMode={props.inputMode}
      value={asText(value)}
      onChange={(e) => onChange(e.target.value)}
      placeholder={field.config.placeholder}
      maxLength={Math.min(field.config.maxLength ?? TEXT_MAX, TEXT_MAX)}
    />
  );
}

function TextareaInput(props: FieldInputProps) {
  const { field, value, onChange, inputRef } = props;
  return (
    <Textarea
      {...common(props)}
      ref={inputRef}
      rows={4}
      value={asText(value)}
      onChange={(e) => onChange(e.target.value)}
      placeholder={field.config.placeholder}
      maxLength={Math.min(field.config.maxLength ?? TEXTAREA_MAX, TEXTAREA_MAX)}
    />
  );
}

// The form gets a real number, "" when empty, or the raw text when it is not a
// number (so validation can say "must be a number"). The box keeps what the
// seller typed, so "85." does not lose its dot while they are typing "85.5".
const NUMBER = /^-?(\d+\.?\d*|\.\d+)$/;

export function toFormValue(text: string): number | string {
  const trimmed = text.trim();
  if (trimmed === "") return "";
  return NUMBER.test(trimmed) ? Number(trimmed) : trimmed;
}

function NumberInput(props: FieldInputProps) {
  const { field, value, onChange, inputRef } = props;
  const [text, setText] = useState(() => asText(value));
  // Follow changes made from outside (a default, a reset) without fighting the
  // seller's own typing: React's "adjust state while rendering" pattern.
  const [seen, setSeen] = useState(value);
  if (!Object.is(value, seen)) {
    setSeen(value);
    if (!Object.is(toFormValue(text), value)) setText(asText(value));
  }
  return (
    <div className="flex items-center gap-2">
      <Input
        {...common(props)}
        ref={inputRef}
        className="h-11 md:h-9"
        type="text"
        inputMode={props.inputMode ?? (field.config.integer ? "numeric" : "decimal")}
        autoComplete={props.autoComplete ?? "off"}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          onChange(toFormValue(e.target.value));
        }}
        placeholder={field.config.placeholder}
      />
      {field.config.unit && <span className="shrink-0 text-sm text-muted-foreground">{field.config.unit}</span>}
    </div>
  );
}

function SelectInput(props: FieldInputProps) {
  const { field, value, onChange, inputRef } = props;
  return (
    <select
      {...common(props)}
      ref={inputRef}
      className={nativeControl}
      value={asText(value)}
      onChange={(e) => onChange(e.target.value)}
    >
      <option value="">{field.config.placeholder ?? "Select…"}</option>
      {field.options?.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

function DateInput(props: FieldInputProps) {
  const { value, onChange, inputRef } = props;
  return (
    <input
      {...common(props)}
      ref={inputRef}
      type="date"
      className={nativeControl}
      value={asText(value)}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

// ---- choice groups: real radio and checkbox inputs, so keyboard and screen
// readers work as they expect; styled as tappable pills ----

function Choices({
  props,
  kind,
  options,
  isChecked,
  onPick,
}: {
  props: FieldInputProps;
  kind: "radio" | "checkbox";
  options: Option[];
  isChecked: (value: string) => boolean;
  onPick: (value: string, checked: boolean) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o, i) => (
        <label
          key={o.value}
          className={cn(
            "flex h-11 cursor-pointer items-center gap-2 rounded-lg border border-input px-3 text-base transition-colors md:h-9 md:text-sm",
            "has-[:checked]:border-primary has-[:checked]:bg-accent has-[:checked]:text-accent-foreground",
            "has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50",
            props.invalid && "border-destructive",
          )}
        >
          <input
            type={kind}
            id={`${props.id}-${o.value}`}
            name={props.name}
            value={o.value}
            ref={i === 0 ? props.inputRef : undefined}
            checked={isChecked(o.value)}
            onChange={(e) => onPick(o.value, e.target.checked)}
            onBlur={props.onBlur}
            className="size-4 accent-primary"
          />
          {o.label}
        </label>
      ))}
    </div>
  );
}

function RadioInput(props: FieldInputProps) {
  return (
    <Choices
      props={props}
      kind="radio"
      options={props.field.options ?? []}
      isChecked={(v) => props.value === v}
      onPick={(v) => props.onChange(v)}
    />
  );
}

const YES_NO: Option[] = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
];

// Two choices, not a checkbox: a checkbox cannot tell "No" from "not answered".
function BooleanInput(props: FieldInputProps) {
  return (
    <Choices
      props={props}
      kind="radio"
      options={YES_NO}
      isChecked={(v) => props.value === (v === "yes")}
      onPick={(v) => props.onChange(v === "yes")}
    />
  );
}

function MultiselectInput(props: FieldInputProps) {
  const options = props.field.options ?? [];
  const selected = Array.isArray(props.value) ? (props.value as string[]) : [];
  return (
    <Choices
      props={props}
      kind="checkbox"
      options={options}
      isChecked={(v) => selected.includes(v)}
      onPick={(v, checked) => {
        const next = checked ? [...selected, v] : selected.filter((s) => s !== v);
        // Keep the options' own order, whatever order they were ticked in.
        props.onChange(options.map((o) => o.value).filter((o) => next.includes(o)));
      }}
    />
  );
}
