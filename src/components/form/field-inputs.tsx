"use client";

// The React half of the field-type registry: one input per type. Typed
// Record<FieldType, ...>, so adding a type to FIELD_TYPES fails to compile
// until it has an input here too.

import { AlignLeft, CalendarDays, ChevronDown, CircleDot, Hash, ListChecks, ToggleLeft, Type, type LucideIcon } from "lucide-react";
import { useState, type ComponentType, type ReactNode } from "react";
import { cn } from "@/lib/utils";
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
  // Shown inside a number box: before it ("₹") and after it (a live echo of the value).
  prefix?: string;
  echo?: (value: unknown) => ReactNode;
};

// group: several controls (radio, checkbox), labelled by a <fieldset> and
// <legend> instead of a <label for>. wide: takes a whole row in the form grid.
// icon: the type's glyph in the admin's field list.
export const fieldInputs: Record<
  FieldType,
  { Input: ComponentType<FieldInputProps>; group: boolean; wide: boolean; icon: LucideIcon }
> = {
  text: { Input: TextInput, group: false, wide: false, icon: Type },
  textarea: { Input: TextareaInput, group: false, wide: true, icon: AlignLeft },
  number: { Input: NumberInput, group: false, wide: false, icon: Hash },
  select: { Input: SelectInput, group: false, wide: false, icon: ChevronDown },
  radio: { Input: RadioInput, group: true, wide: true, icon: CircleDot },
  multiselect: { Input: MultiselectInput, group: true, wide: true, icon: ListChecks },
  date: { Input: DateInput, group: false, wide: false, icon: CalendarDays },
  boolean: { Input: BooleanInput, group: true, wide: true, icon: ToggleLeft },
};

// One look for every typed control, from theme tokens: 48px and 14px radius
// on the seller side, 36px and 9px in the admin. 16px text, so iOS does not
// zoom in on focus.
export const control =
  "h-(--control-height) w-full min-w-0 rounded-lg border border-input bg-control px-3.5 text-base text-foreground outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 aria-invalid:border-2 aria-invalid:border-error-border aria-invalid:bg-error-bg";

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
    <input
      {...common(props)}
      ref={inputRef}
      type="text"
      className={control}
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
      rows={3}
      className={cn(control, "h-auto min-h-24 resize-y py-3")}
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
  const { field, value, onChange, inputRef, invalid } = props;
  const [text, setText] = useState(() => asText(value));
  // Follow changes made from outside (a default, a reset) without fighting the
  // seller's own typing: React's "adjust state while rendering" pattern.
  const [seen, setSeen] = useState(value);
  if (!Object.is(value, seen)) {
    setSeen(value);
    if (!Object.is(toFormValue(text), value)) setText(asText(value));
  }
  return (
    // The box is the wrapper; the input inside it has no border of its own.
    <div
      className={cn(
        control,
        "flex items-center gap-2 focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/30",
        field.config.unit && !props.prefix && "max-w-60",
        invalid && "border-2 border-error-border bg-error-bg",
      )}
    >
      {props.prefix && (
        <span className="text-muted-foreground" aria-hidden>
          {props.prefix}
        </span>
      )}
      <input
        {...common(props)}
        ref={inputRef}
        type="text"
        className="h-full min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground"
        inputMode={props.inputMode ?? (field.config.integer ? "numeric" : "decimal")}
        autoComplete={props.autoComplete ?? "off"}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          onChange(toFormValue(e.target.value));
        }}
        placeholder={field.config.placeholder}
      />
      {field.config.unit && <span className="shrink-0 text-muted-foreground">{field.config.unit}</span>}
      {props.echo?.(value)}
    </div>
  );
}

function SelectInput(props: FieldInputProps) {
  const { field, value, onChange, inputRef } = props;
  return (
    <select {...common(props)} ref={inputRef} className={cn(control, "pr-2")} value={asText(value)} onChange={(e) => onChange(e.target.value)}>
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
      className={cn(control, "max-w-60")}
      value={asText(value)}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

// ---- choice groups: real radio and checkbox inputs (invisible, laid over each
// pill), so the keyboard and screen readers work as they expect ----

function Choices({
  props,
  kind,
  options,
  isChecked,
  onPick,
  look,
}: {
  props: FieldInputProps;
  kind: "radio" | "checkbox";
  options: Option[];
  isChecked: (value: string) => boolean;
  onPick: (value: string, checked: boolean) => void;
  look: "segmented" | "pills";
}) {
  const segmented = look === "segmented";
  return (
    <div
      className={cn(
        "flex-wrap",
        segmented ? "inline-flex gap-1 self-start rounded-[26px] bg-[#efece4] p-1" : "flex gap-2",
        segmented && props.invalid && "ring-2 ring-error-border",
      )}
    >
      {options.map((o, i) => (
        <label
          key={o.value}
          className={cn(
            "relative flex h-11 cursor-pointer items-center rounded-full text-[15px] transition-colors",
            "has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/40",
            segmented
              ? "px-5 font-medium has-[:checked]:bg-ink has-[:checked]:text-white"
              : "border border-input bg-white px-4 has-[:checked]:border-primary has-[:checked]:bg-accent",
            !segmented && props.invalid && "border-error-border",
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
            // invisible, but covering the whole pill: clicks land on the real input
            className="absolute inset-0 size-full cursor-pointer appearance-none rounded-full opacity-0"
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
      look="segmented"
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
      look="segmented"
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
      look="pills"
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
