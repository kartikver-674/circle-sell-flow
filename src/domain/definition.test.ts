import { describe, expect, it } from "vitest";
import { buildDefinition, checkDefinition, describeRule, type AttachedField } from "./definition";
import type { CategoryDefinition, FieldDefinition } from "./types";

const category = { id: 1, slug: "mobile-phone", name: "Mobile Phone" };

function row(extra: Partial<AttachedField> & Pick<AttachedField, "fieldId" | "key" | "type" | "position">): AttachedField {
  return {
    label: extra.key,
    helpText: null,
    options: null,
    config: {},
    verifyAtPickup: false,
    section: "Details",
    isRequired: false,
    visibleWhen: null,
    ...extra,
  };
}

function definition(fields: FieldDefinition[]): CategoryDefinition {
  return { schemaVersion: 1, category, version: 1, fields };
}

function field(extra: Partial<FieldDefinition> & Pick<FieldDefinition, "key" | "type" | "label">): FieldDefinition {
  return { section: "Details", required: false, config: {}, ...extra };
}

const underWarranty = field({ key: "under_warranty", type: "boolean", label: "Under Warranty" });
const warrantyExpiry = field({
  key: "warranty_expiry",
  type: "date",
  label: "Warranty Expiry Date",
  required: true,
  visibleWhen: { field: "under_warranty", op: "eq", value: true },
});
const graphics = field({
  key: "graphics_type",
  type: "radio",
  label: "Graphics Card",
  options: [
    { value: "integrated", label: "Integrated" },
    { value: "dedicated", label: "Dedicated" },
  ],
});
const brand = field({ key: "brand", type: "text", label: "Brand" });

describe("buildDefinition", () => {
  it("orders fields by position, then by field id for ties", () => {
    const built = buildDefinition(category, 3, [
      row({ fieldId: 7, key: "c", type: "text", position: 2 }),
      row({ fieldId: 9, key: "b", type: "text", position: 1 }),
      row({ fieldId: 4, key: "a", type: "text", position: 1 }),
    ]);
    expect(built.fields.map((f) => f.key)).toEqual(["a", "b", "c"]);
    expect(built).toMatchObject({ schemaVersion: 1, category, version: 3 });
  });

  it("maps a row to the contract and leaves out empty optional members", () => {
    const built = buildDefinition(category, 1, [
      row({ fieldId: 1, key: "brand", type: "text", position: 0, label: "Brand", isRequired: true, section: "Device" }),
    ]);
    expect(built.fields[0]).toEqual({
      key: "brand",
      type: "text",
      label: "Brand",
      section: "Device",
      required: true,
      config: {},
    });
  });

  it("keeps help text, options, the rule and the pickup flag when they are set", () => {
    const built = buildDefinition(category, 1, [
      row({
        fieldId: 1,
        key: "graphics_type",
        type: "radio",
        position: 0,
        helpText: "Look in System Information",
        options: [{ value: "dedicated", label: "Dedicated" }],
        visibleWhen: { field: "x", op: "eq", value: true },
        verifyAtPickup: true,
      }),
    ]);
    expect(built.fields[0]).toMatchObject({
      helpText: "Look in System Information",
      options: [{ value: "dedicated", label: "Dedicated" }],
      visibleWhen: { field: "x", op: "eq", value: true },
      verifyAtPickup: true,
    });
  });

  it("drops options from types that do not use them", () => {
    const built = buildDefinition(category, 1, [
      row({ fieldId: 1, key: "brand", type: "text", position: 0, options: [{ value: "a", label: "A" }] }),
    ]);
    expect(built.fields[0]).not.toHaveProperty("options");
  });
});

describe("checkDefinition: rules", () => {
  it("accepts a clean definition", () => {
    expect(checkDefinition(definition([brand, underWarranty, warrantyExpiry, graphics]))).toEqual([]);
  });

  it("rejects a rule whose controller comes after the field, naming both", () => {
    expect(checkDefinition(definition([warrantyExpiry, underWarranty]))).toEqual([
      { fieldKey: "warranty_expiry", message: "Warranty Expiry Date must come after Under Warranty." },
    ]);
  });

  it("rejects a rule that points at a field not in the category", () => {
    expect(checkDefinition(definition([warrantyExpiry]))).toEqual([
      { fieldKey: "warranty_expiry", message: "Warranty Expiry Date depends on a field that is not in this category." },
    ]);
  });

  it('rejects a rule whose operator is not "eq"', () => {
    const expiry = { ...warrantyExpiry, visibleWhen: { field: "under_warranty", op: "neq", value: true } };
    expect(checkDefinition(definition([underWarranty, expiry as unknown as FieldDefinition]))).toEqual([
      { fieldKey: "warranty_expiry", message: 'The rule on Warranty Expiry Date uses "neq". Only "equals" rules are supported.' },
    ]);
  });

  it("rejects a field that depends on itself", () => {
    const selfish = field({ ...brand, visibleWhen: { field: "brand", op: "eq", value: "x" } });
    expect(checkDefinition(definition([selfish]))).toEqual([
      { fieldKey: "brand", message: "Brand cannot depend on itself." },
    ]);
  });

  it("rejects a rule on a controller type that cannot control", () => {
    const model = field({ key: "model", type: "text", label: "Model", visibleWhen: { field: "brand", op: "eq", value: "Apple" } });
    expect(checkDefinition(definition([brand, model]))).toEqual([
      {
        fieldKey: "model",
        message: "Brand cannot control other fields. Only Dropdown, Single choice and Yes / No fields can.",
      },
    ]);
  });

  it("rejects a rule value that is not one of the controller's options", () => {
    const gpuModel = field({
      key: "graphics_model",
      type: "text",
      label: "Graphics Card Model",
      visibleWhen: { field: "graphics_type", op: "eq", value: "discrete" },
    });
    expect(checkDefinition(definition([graphics, gpuModel]))).toEqual([
      { fieldKey: "graphics_model", message: "The rule on Graphics Card Model uses an option that Graphics Card does not have." },
    ]);
  });

  it("rejects a rule on a Yes / No controller whose value is not true or false", () => {
    const expiry = field({ ...warrantyExpiry, visibleWhen: { field: "under_warranty", op: "eq", value: "yes" } });
    expect(checkDefinition(definition([underWarranty, expiry]))).toEqual([
      { fieldKey: "warranty_expiry", message: "The rule on Warranty Expiry Date must be Yes or No." },
    ]);
  });
});

describe("checkDefinition: fields", () => {
  it("rejects a choice field with no options", () => {
    const storage = field({ key: "storage", type: "select", label: "Storage", options: [] });
    expect(checkDefinition(definition([storage]))).toEqual([
      { fieldKey: "storage", message: "Storage needs at least one option." },
    ]);
  });

  it("rejects a default value that its own field would reject", () => {
    const seats = field({
      key: "seating_capacity",
      type: "number",
      label: "Seating Capacity",
      config: { min: 1, max: 12, defaultValue: 20 },
    });
    expect(checkDefinition(definition([seats]))).toEqual([
      {
        fieldKey: "seating_capacity",
        message: "The default value for Seating Capacity is not valid: Seating Capacity must be between 1 and 12",
      },
    ]);
  });

  it("rejects a type the app does not know", () => {
    const odd = { ...brand, type: "colour" } as unknown as FieldDefinition;
    expect(checkDefinition(definition([odd]))).toEqual([
      { fieldKey: "brand", message: 'Brand has a type this app does not know: "colour".' },
    ]);
  });

  it("rejects a category with no fields", () => {
    expect(checkDefinition(definition([]))).toEqual([{ message: "Add at least one field before publishing." }]);
  });

  it("reports every problem at once", () => {
    const storage = field({ key: "storage", type: "select", label: "Storage", options: [] });
    expect(checkDefinition(definition([warrantyExpiry, underWarranty, storage]))).toHaveLength(2);
  });
});

describe("describeRule", () => {
  const fields = [underWarranty, graphics];

  it("names the controller and says Yes or No for a Yes / No field", () => {
    expect(describeRule({ field: "under_warranty", op: "eq", value: true }, fields)).toBe("Shown when Under Warranty is Yes");
    expect(describeRule({ field: "under_warranty", op: "eq", value: false }, fields)).toBe("Shown when Under Warranty is No");
  });

  it("uses the option's label, not its stored value", () => {
    expect(describeRule({ field: "graphics_type", op: "eq", value: "dedicated" }, fields)).toBe("Shown when Graphics Card is Dedicated");
  });

  it("says so when the controller is not in the category", () => {
    expect(describeRule({ field: "colour", op: "eq", value: "red" }, fields)).toBe(
      'Shown when "colour" is red (that field is not in this category)',
    );
  });
});
