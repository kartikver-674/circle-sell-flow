// Publishing a category is a build step: the admin's rows go in, one
// immutable JSON definition comes out. checkDefinition decides whether that
// output is safe to give to sellers.

import { FIELD_TYPES, fieldTypes, type FieldType } from "./field-types";
import type { CategoryDefinition, FieldConfig, FieldDefinition, Option, VisibleWhen } from "./types";

// One field as attached to a category: the field's own columns plus the
// attachment's (position, section, isRequired, visibleWhen).
export type AttachedField = {
  fieldId: number;
  key: string;
  type: FieldType;
  label: string;
  helpText: string | null;
  options: Option[] | null;
  config: FieldConfig;
  verifyAtPickup: boolean;
  position: number;
  section: string;
  isRequired: boolean;
  visibleWhen: VisibleWhen | null;
};

export type Problem = { fieldKey?: string; message: string };

export function buildDefinition(
  category: CategoryDefinition["category"],
  version: number,
  rows: AttachedField[],
): CategoryDefinition {
  const ordered = [...rows].sort((a, b) => a.position - b.position || a.fieldId - b.fieldId);
  const fields = ordered.map((row) => {
    const field: FieldDefinition = {
      key: row.key,
      type: row.type,
      label: row.label,
      section: row.section,
      required: row.isRequired,
      config: row.config,
    };
    // Optional members are left out when empty, so two builds of the same
    // rows always compare equal.
    if (row.helpText) field.helpText = row.helpText;
    if (row.options && fieldTypes[row.type]?.hasOptions) field.options = row.options;
    if (row.visibleWhen) field.visibleWhen = row.visibleWhen;
    if (row.verifyAtPickup) field.verifyAtPickup = true;
    return field;
  });
  return { schemaVersion: 1, category, version, fields };
}

const CONTROLLER_TYPES = listInWords(
  FIELD_TYPES.filter((t) => fieldTypes[t].canControl).map((t) => fieldTypes[t].label),
);

function listInWords(items: string[]): string {
  return items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
}

// Everything that would make the published form broken or confusing. An empty
// list means it can be published. Problems name fields by label, because the
// admin reads them.
export function checkDefinition(definition: CategoryDefinition): Problem[] {
  const { fields } = definition;
  if (fields.length === 0) return [{ message: "Add at least one field before publishing." }];

  const problems: Problem[] = [];
  const indexOf = new Map(fields.map((f, i) => [f.key, i]));

  fields.forEach((field, i) => {
    const report = (message: string) => problems.push({ fieldKey: field.key, message });
    const spec = fieldTypes[field.type];

    if (!spec) {
      report(`${field.label} has a type this app does not know: "${field.type}".`);
      return;
    }
    if (spec.hasOptions && !field.options?.length) {
      report(`${field.label} needs at least one option.`);
    }
    if (field.config.defaultValue !== undefined) {
      const parsed = spec.toSchema(field).safeParse(field.config.defaultValue);
      if (!parsed.success) {
        report(`The default value for ${field.label} is not valid: ${parsed.error.issues[0].message}`);
      }
    }

    const rule = field.visibleWhen;
    if (!rule) return;
    // Rules are stored JSON, so check the operator even though the type says "eq".
    const op: string = rule.op;
    if (op !== "eq") {
      report(`The rule on ${field.label} uses "${op}". Only "equals" rules are supported.`);
      return;
    }
    if (rule.field === field.key) {
      report(`${field.label} cannot depend on itself.`);
      return;
    }
    const at = indexOf.get(rule.field);
    if (at === undefined) {
      report(`${field.label} depends on a field that is not in this category.`);
      return;
    }
    const controller = fields[at];
    // "Only above" is what makes cycles impossible: if A must come before B,
    // B cannot also come before A.
    if (at > i) {
      report(`${field.label} must come after ${controller.label}.`);
      return;
    }
    if (!fieldTypes[controller.type]?.canControl) {
      report(`${controller.label} cannot control other fields. Only ${CONTROLLER_TYPES} fields can.`);
      return;
    }
    if (controller.type === "boolean") {
      if (typeof rule.value !== "boolean") report(`The rule on ${field.label} must be Yes or No.`);
    } else if (!controller.options?.some((o) => o.value === rule.value)) {
      report(`The rule on ${field.label} uses an option that ${controller.label} does not have.`);
    }
  });

  return problems;
}

// The rule in words: "Shown when Under Warranty is Yes" in the admin's field
// list, "Shown because Under Warranty is Yes" on the seller's form.
export function describeRule(
  rule: VisibleWhen,
  fields: { key: string; label: string; options?: Option[] | null }[],
  lead = "Shown when",
): string {
  const controller = fields.find((f) => f.key === rule.field);
  if (!controller) return `${lead} "${rule.field}" is ${String(rule.value)} (that field is not in this category)`;
  const value =
    typeof rule.value === "boolean"
      ? rule.value
        ? "Yes"
        : "No"
      : (controller.options?.find((o) => o.value === rule.value)?.label ?? rule.value);
  return `${lead} ${controller.label} is ${value}`;
}
