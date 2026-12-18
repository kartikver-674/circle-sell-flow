// What an admin may save as a field definition. Checked on every create and
// update, before anything reaches the database. Publishing checks the whole
// category again (checkDefinition); this checks one field on its own.

import { z } from "zod";
import { FIELD_TYPES, fieldTypes, type FieldType } from "./field-types";
import type { FieldConfig, FieldDefinition, Option } from "./types";

export const FIELD_KEY = /^[a-z][a-z0-9_]{1,39}$/;

// The stored value for an option, made from its label once and then never
// changed: "128 GB" -> "128_gb". Labels can be edited later; values cannot.
export function optionValueFrom(label: string): string {
  return label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

// A new field's key, suggested from its label until the admin edits it:
// "Shutter Count" -> "shutter_count". Fixed once the field is saved.
export function fieldKeyFrom(label: string): string {
  return optionValueFrom(label).slice(0, 40).replace(/_+$/, "");
}

const optionSchema = z.object({
  value: z.string("Every option needs a value").trim().min(1, "Every option needs a value").max(60, "Option values must be at most 60 characters"),
  label: z.string("Every option needs a label").trim().min(1, "Every option needs a label").max(60, "Option labels must be at most 60 characters"),
});

// strictObject: a setting this app does not know is an error, not ignored.
const configSchema = z.strictObject({
  placeholder: z.string().trim().max(100, "Placeholder must be at most 100 characters").optional(),
  minLength: z.number().int().min(0).optional(),
  maxLength: z.number().int().min(1).optional(),
  min: z.number().optional(),
  max: z.number().optional(),
  integer: z.boolean().optional(),
  unit: z.string().trim().min(1).max(20, "Unit must be at most 20 characters").optional(),
  defaultValue: z.union([z.string(), z.number(), z.boolean(), z.array(z.string())]).optional(),
});

const fieldInputSchema = z.object({
  key: z
    .string("Enter a key")
    .trim()
    .regex(FIELD_KEY, "Key must be 2 to 40 characters: lowercase letters, digits and _, starting with a letter"),
  type: z.enum(FIELD_TYPES, "Choose a field type"),
  label: z.string("Enter a label").trim().min(1, "Enter a label").max(60, "Label must be at most 60 characters"),
  helpText: z
    .string()
    .trim()
    .max(200, "Help text must be at most 200 characters")
    .nullish()
    .transform((v) => v || null),
  options: z
    .array(optionSchema, "Options must be a list")
    .nullish()
    .transform((v) => v ?? null),
  config: configSchema.default({}),
  verifyAtPickup: z.boolean().default(false),
});

export type FieldInput = {
  key: string;
  type: FieldType;
  label: string;
  helpText: string | null;
  options: Option[] | null;
  config: FieldConfig;
  verifyAtPickup: boolean;
};

export type FieldInputResult =
  | { ok: true; value: FieldInput }
  | { ok: false; errors: Record<string, string> }; // "config.max" -> "Maximum must be at least the minimum"

function firstDuplicate(items: string[]): string | undefined {
  return items.find((item, i) => items.indexOf(item) !== i);
}

export function validateFieldInput(input: unknown): FieldInputResult {
  const parsed = fieldInputSchema.safeParse(input);
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const issue of parsed.error.issues) errors[issue.path.join(".") || "field"] ??= issue.message;
    return { ok: false, errors };
  }

  const field = parsed.data;
  const spec = fieldTypes[field.type];
  const { config } = field;
  const errors: Record<string, string> = {};

  for (const setting of Object.keys(config)) {
    if (setting !== "defaultValue" && !(spec.settings as readonly string[]).includes(setting)) {
      errors[`config.${setting}`] = `${spec.label} fields do not have a ${setting} setting`;
    }
  }
  if (config.min !== undefined && config.max !== undefined && config.min > config.max) {
    errors["config.max"] = "Maximum must be at least the minimum";
  }
  if (config.minLength !== undefined && config.maxLength !== undefined && config.minLength > config.maxLength) {
    errors["config.maxLength"] = "Maximum length must be at least the minimum length";
  }

  if (spec.hasOptions) {
    const options = field.options ?? [];
    const sameValue = firstDuplicate(options.map((o) => o.value));
    const sameLabel = firstDuplicate(options.map((o) => o.label));
    if (options.length === 0) errors.options = "Add at least one option";
    else if (sameValue !== undefined) errors.options = `Two options have the value "${sameValue}"`;
    else if (sameLabel !== undefined) errors.options = `Two options are labelled "${sameLabel}"`;
  } else if (field.options?.length) {
    errors.options = `${spec.label} fields do not have options`;
  }

  // Only judge the default once the rest is sound: it is checked against them.
  if (Object.keys(errors).length === 0 && config.defaultValue !== undefined) {
    const asDefinition: FieldDefinition = {
      key: field.key,
      type: field.type,
      label: field.label,
      section: "",
      required: false,
      config,
      ...(field.options ? { options: field.options } : {}),
    };
    const check = spec.toSchema(asDefinition).safeParse(config.defaultValue);
    if (!check.success) errors["config.defaultValue"] = `Default value: ${check.error.issues[0].message}`;
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, value: { ...field, options: spec.hasOptions ? field.options : null } };
}
