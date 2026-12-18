// Listing validation. The browser runs it for fast feedback; the server runs
// it again as the truth, with the definition read from its own database. The
// client only ever sends values, never rules.

import { z } from "zod";
import { fieldTypes } from "./field-types";
import type { CategoryDefinition } from "./types";

export const CONDITIONS = ["like_new", "good", "fair"] as const;
export type Condition = (typeof CONDITIONS)[number];

// Each grade says what it means, so sellers pick honestly and buyers know what
// to expect. Shown on the sell form and the product page.
export const CONDITION_INFO: Record<Condition, { label: string; description: string }> = {
  like_new: { label: "Like new", description: "Barely used. No visible signs of wear." },
  good: { label: "Good", description: "Light signs of use. Everything works." },
  fair: { label: "Fair", description: "Clear signs of wear, or a fault described below." },
};

// What every listing has. Mirrors the CHECK constraints in schema.sql, so the
// seller sees these errors as messages instead of a database failure.
export const commonSchema = z.object({
  title: z
    .string("Enter a title")
    .trim()
    .min(1, "Enter a title")
    .min(5, "Title must be at least 5 characters")
    .max(80, "Title must be at most 80 characters"),
  description: z
    .string("Description must be text")
    .trim()
    .max(2000, "Description must be at most 2000 characters")
    .default(""),
  priceInr: z
    .number("Enter a price")
    .int("Price must be in whole rupees")
    .min(1, "Price must be at least ₹1")
    .max(10_000_000, "Price must be at most ₹1,00,00,000"),
  condition: z.enum(CONDITIONS, "Choose a condition"),
  city: z
    .string("Enter a city")
    .trim()
    .min(1, "Enter a city")
    .min(2, "City must be at least 2 characters")
    .max(60, "City must be at most 60 characters"),
  pincode: z
    .string("Enter a pincode")
    .trim()
    .min(1, "Enter a pincode")
    .regex(/^[1-9][0-9]{5}$/, "Pincode must be 6 digits and cannot start with 0"),
});

export type CommonFields = z.infer<typeof commonSchema>;
export type Attributes = Record<string, unknown>;

export type ListingInput = { common: unknown; attributes: Attributes };
export type ValidationResult =
  | { ok: true; value: { common: CommonFields; attributes: Attributes } }
  | { ok: false; errors: Record<string, string> }; // "attributes.storage" -> "Storage is required"

// Which fields are on screen. One pass, top to bottom: a rule may only name a
// field above it (checkDefinition enforces that), so the controller's own
// visibility is always known by the time we reach the field it controls.
export function computeVisibility(definition: CategoryDefinition, values: Attributes): Set<string> {
  const visible = new Set<string>();
  for (const field of definition.fields) {
    const rule = field.visibleWhen;
    if (!rule || (visible.has(rule.field) && values[rule.field] === rule.value)) {
      visible.add(field.key);
    }
  }
  return visible;
}

// The answers a new form starts with: each field's default value, if it has one.
export function defaultAttributes(definition: CategoryDefinition): Attributes {
  const values: Attributes = {};
  for (const field of definition.fields) {
    if (field.config.defaultValue !== undefined) values[field.key] = field.config.defaultValue;
  }
  return values;
}

// "", null, [] and whitespace all mean "not answered", so they are dropped.
function normalise(attributes: Attributes): Attributes {
  const out: Attributes = {};
  for (const [key, raw] of Object.entries(attributes)) {
    const value = typeof raw === "string" ? raw.trim() : raw;
    if (value === undefined || value === null || value === "") continue;
    if (Array.isArray(value) && value.length === 0) continue;
    out[key] = value;
  }
  return out;
}

export function validateListing(definition: CategoryDefinition, input: ListingInput): ValidationResult {
  const errors: Record<string, string> = {};

  const common = commonSchema.safeParse(input.common);
  if (!common.success) {
    for (const issue of common.error.issues) {
      errors[`common.${String(issue.path[0])}`] ??= issue.message;
    }
  }

  // Only visible fields of this category survive. Hidden and unknown keys are
  // dropped, not rejected: a seller who answers Yes, fills the date, then
  // switches to No has done nothing wrong.
  const values = normalise(input.attributes);
  const visible = computeVisibility(definition, values);
  const attributes: Attributes = {};

  for (const field of definition.fields) {
    if (!visible.has(field.key)) continue;
    const path = `attributes.${field.key}`;
    const value = values[field.key];

    if (value === undefined) {
      if (field.required) errors[path] = `${field.label} is required`;
      continue;
    }

    const parsed = fieldTypes[field.type].toSchema(field).safeParse(value);
    if (parsed.success) attributes[field.key] = parsed.data;
    else errors[path] = parsed.error.issues[0].message;
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, value: { common: common.data!, attributes } };
}
