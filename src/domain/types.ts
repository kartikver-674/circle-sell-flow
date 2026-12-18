// The field-definition contract. A published category version stores one
// CategoryDefinition; the seller form, the server validator and the product
// page read nothing else.

import type { FieldType } from "./field-types";

export type Option = { value: string; label: string };

// Show this field only when another field's answer equals `value`.
// `field` is the key of a field earlier in the same category.
export type VisibleWhen = { field: string; op: "eq"; value: string | boolean };

export type FieldConfig = {
  placeholder?: string;
  minLength?: number; // text, textarea
  maxLength?: number;
  min?: number; // number
  max?: number;
  integer?: boolean;
  unit?: string; // shown after the value: "%", "cm"
  defaultValue?: string | number | boolean | string[];
};

export type FieldDefinition = {
  key: string; // stable; the key inside listings.attributes
  type: FieldType;
  label: string;
  section: string; // neighbours with the same section share a heading
  required: boolean; // means "required when visible"
  config: FieldConfig;
  helpText?: string;
  options?: Option[]; // select, radio, multiselect
  visibleWhen?: VisibleWhen; // absent = always visible
  verifyAtPickup?: boolean; // absent = false
};

export type CategoryDefinition = {
  schemaVersion: 1; // version of this format; old versions are kept forever
  category: { id: number; slug: string; name: string };
  version: number; // 1, 2, 3 ... per category
  fields: FieldDefinition[]; // in display order
};
