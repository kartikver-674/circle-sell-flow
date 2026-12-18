// The field-type registry: the one place that knows what each field type
// means. No React and no database here, so the browser and the server run the
// same code. Nothing else in the app switches on field type.
//
// Adding a type: add its name to FIELD_TYPES, then add an entry here and an
// input component in the form's component map. Both maps are typed
// Record<FieldType, ...>, so the compiler lists whatever is missing.

import { z } from "zod";
import type { FieldDefinition } from "./types";

export const FIELD_TYPES = [
  "text",
  "textarea",
  "number",
  "select",
  "radio",
  "multiselect",
  "date",
  "boolean",
] as const;
export type FieldType = (typeof FIELD_TYPES)[number];

export type SettingKey =
  | "placeholder"
  | "minLength"
  | "maxLength" // text, textarea
  | "min"
  | "max"
  | "integer"
  | "unit"; // number

export type FieldTypeSpec = {
  label: string; // name in the admin's "Type" dropdown
  hasOptions: boolean; // the admin shows the options editor
  settings: readonly SettingKey[]; // which settings the admin can configure
  canControl: boolean; // may other fields depend on it?
  toSchema(field: FieldDefinition): z.ZodType; // validates one answered value
  format(value: unknown, field: FieldDefinition): string; // text for the PDP and review
};

// Limits the admin cannot raise, so nobody can store a megabyte in one field.
export const TEXT_MAX = 200;
export const TEXTAREA_MAX = 2000;

function textSchema(field: FieldDefinition, hardMax: number) {
  const { label, config } = field;
  const max = Math.min(config.maxLength ?? hardMax, hardMax);
  let schema = z.string(`${label} must be text`).trim();
  if (config.minLength !== undefined) {
    schema = schema.min(config.minLength, `${label} must be at least ${config.minLength} characters`);
  }
  return schema.max(max, `${label} must be at most ${max} characters`);
}

function numberSchema(field: FieldDefinition) {
  const { label, config } = field;
  const { min, max } = config;
  // One message for both ends when both exist: "between 0 and 100".
  const range =
    min !== undefined && max !== undefined
      ? `${label} must be between ${min} and ${max}`
      : undefined;
  let schema = z.number(`${label} must be a number`);
  if (config.integer) schema = schema.int(`${label} must be a whole number`);
  if (min !== undefined) schema = schema.min(min, range ?? `${label} must be at least ${min}`);
  if (max !== undefined) schema = schema.max(max, range ?? `${label} must be at most ${max}`);
  return schema;
}

function optionValues(field: FieldDefinition): [string, ...string[]] {
  // checkDefinition guarantees options exist before a category is published.
  return (field.options ?? []).map((o) => o.value) as [string, ...string[]];
}

function optionLabel(value: unknown, field: FieldDefinition): string {
  // Falls back to the raw value, so old data never renders blank.
  return field.options?.find((o) => o.value === value)?.label ?? String(value);
}

// Indian digit grouping (12,400 and 10,00,000), but not for four digits, so a
// year reads "2021", not "2,021".
const numberFormat = new Intl.NumberFormat("en-IN", { useGrouping: "min2", maximumFractionDigits: 20 });

// "86%" but "3 seats": symbols attach, words get a space. Exactly 1 of a word
// unit drops its plural "s": "1 seat".
// ponytail: only a plain trailing "s" is dropped ("seats", "years"); units like
// "inches" stay plural. Add a singular form to the unit setting if that matters.
function withUnit(text: string, unit: string | undefined, value: unknown): string {
  if (!unit) return text;
  if (!/^[a-z]/i.test(unit)) return `${text}${unit}`;
  const singular = value === 1 && /[^se]s$/i.test(unit) ? unit.slice(0, -1) : unit;
  return `${text} ${singular}`;
}

// Dates are calendar dates ("2027-04-15"), not moments: format in UTC so the
// day never shifts with the viewer's time zone.
const dateFormat = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

export const fieldTypes: Record<FieldType, FieldTypeSpec> = {
  text: {
    label: "Short text",
    hasOptions: false,
    settings: ["placeholder", "minLength", "maxLength"],
    canControl: false,
    toSchema: (field) => textSchema(field, TEXT_MAX),
    format: (value) => String(value),
  },
  textarea: {
    label: "Long text",
    hasOptions: false,
    settings: ["placeholder", "minLength", "maxLength"],
    canControl: false,
    toSchema: (field) => textSchema(field, TEXTAREA_MAX),
    format: (value) => String(value),
  },
  number: {
    label: "Number",
    hasOptions: false,
    settings: ["placeholder", "min", "max", "integer", "unit"],
    canControl: false,
    toSchema: numberSchema,
    format: (value, field) =>
      withUnit(typeof value === "number" ? numberFormat.format(value) : String(value), field.config.unit, value),
  },
  select: {
    label: "Dropdown",
    hasOptions: true,
    settings: ["placeholder"],
    canControl: true,
    toSchema: (field) => z.enum(optionValues(field), `Choose one of the options for ${field.label}`),
    format: optionLabel,
  },
  radio: {
    label: "Single choice",
    hasOptions: true,
    settings: [],
    canControl: true,
    toSchema: (field) => z.enum(optionValues(field), `Choose one of the options for ${field.label}`),
    format: optionLabel,
  },
  multiselect: {
    label: "Multiple choice",
    hasOptions: true,
    settings: [],
    canControl: false,
    toSchema: (field) =>
      z
        .array(z.enum(optionValues(field), `Choose from the options for ${field.label}`), `${field.label} must be a list`)
        .refine((values) => new Set(values).size === values.length, `${field.label} lists the same option twice`),
    format: (value, field) =>
      Array.isArray(value) ? value.map((v) => optionLabel(v, field)).join(", ") : String(value),
  },
  date: {
    label: "Date",
    hasOptions: false,
    settings: [],
    canControl: false,
    toSchema: (field) => z.iso.date(`${field.label} must be a real date`),
    format: (value) => {
      const date = new Date(`${String(value)}T00:00:00Z`);
      return Number.isNaN(date.getTime()) ? String(value) : dateFormat.format(date);
    },
  },
  boolean: {
    label: "Yes / No",
    hasOptions: false,
    settings: [],
    canControl: true,
    toSchema: (field) => z.boolean(`Choose Yes or No for ${field.label}`),
    format: (value) => (value === true ? "Yes" : value === false ? "No" : String(value)),
  },
};
