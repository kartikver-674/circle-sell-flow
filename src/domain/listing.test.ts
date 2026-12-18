import { describe, expect, it } from "vitest";
import { computeVisibility, defaultAttributes, validateListing } from "./listing";
import type { CategoryDefinition, FieldDefinition } from "./types";

function definition(fields: FieldDefinition[]): CategoryDefinition {
  return { schemaVersion: 1, category: { id: 1, slug: "test", name: "Test" }, version: 1, fields };
}

const phone = definition([
  { key: "brand", type: "text", label: "Brand", section: "Device", required: true, config: { maxLength: 40 } },
  {
    key: "storage",
    type: "select",
    label: "Storage",
    section: "Device",
    required: true,
    config: {},
    options: [
      { value: "64_gb", label: "64 GB" },
      { value: "128_gb", label: "128 GB" },
    ],
  },
  {
    key: "battery_health",
    type: "number",
    label: "Battery Health",
    section: "Condition",
    required: false,
    config: { min: 0, max: 100, integer: true, unit: "%" },
  },
  {
    key: "accessories",
    type: "multiselect",
    label: "Accessories Included",
    section: "Box and warranty",
    required: false,
    config: {},
    options: [
      { value: "charger", label: "Charger" },
      { value: "cable", label: "Cable" },
    ],
  },
  { key: "under_warranty", type: "boolean", label: "Under Warranty", section: "Box and warranty", required: true, config: {} },
  {
    key: "warranty_expiry",
    type: "date",
    label: "Warranty Expiry Date",
    section: "Box and warranty",
    required: true,
    config: {},
    visibleWhen: { field: "under_warranty", op: "eq", value: true },
  },
]);

const common = {
  title: "  Apple iPhone 13, 128 GB  ",
  description: "Used for two years.",
  priceInr: 31500,
  condition: "good",
  city: "Bengaluru",
  pincode: "560034",
};

const attributes = { brand: "Apple", storage: "128_gb", battery_health: 86, under_warranty: false };

function without(values: Record<string, unknown>, key: string) {
  return Object.fromEntries(Object.entries(values).filter(([k]) => k !== key));
}

function errorsOf(result: ReturnType<typeof validateListing>) {
  return result.ok ? {} : result.errors;
}

describe("conditional fields (Warranty Expiry only when Under Warranty is Yes)", () => {
  it("accepts a hidden field's value but does not store it", () => {
    const result = validateListing(phone, {
      common,
      attributes: { ...attributes, under_warranty: false, warranty_expiry: "2027-04-15" },
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.attributes).not.toHaveProperty("warranty_expiry");
  });

  it("requires the field when it is shown", () => {
    const result = validateListing(phone, { common, attributes: { ...attributes, under_warranty: true } });
    expect(errorsOf(result)).toEqual({ "attributes.warranty_expiry": "Warranty Expiry Date is required" });
  });

  it("stores the field when it is shown and answered", () => {
    const result = validateListing(phone, {
      common,
      attributes: { ...attributes, under_warranty: true, warranty_expiry: "2027-04-15" },
    });
    expect(result.ok && result.value.attributes.warranty_expiry).toBe("2027-04-15");
  });

  it("hides the field, and does not require it, while the controller is unanswered", () => {
    const rest = without(attributes, "under_warranty");
    const result = validateListing(phone, { common, attributes: rest });
    expect(errorsOf(result)).toEqual({ "attributes.under_warranty": "Under Warranty is required" });
    expect(computeVisibility(phone, rest).has("warranty_expiry")).toBe(false);
  });
});

describe("chains: a field whose controller is hidden is hidden too", () => {
  const chain = definition([
    { key: "a", type: "boolean", label: "A", section: "S", required: true, config: {} },
    {
      key: "b",
      type: "select",
      label: "B",
      section: "S",
      required: true,
      config: {},
      options: [{ value: "x", label: "X" }],
      visibleWhen: { field: "a", op: "eq", value: true },
    },
    {
      key: "c",
      type: "text",
      label: "C",
      section: "S",
      required: true,
      config: {},
      visibleWhen: { field: "b", op: "eq", value: "x" },
    },
  ]);

  it("hides C when A hides B, even though B's stale value would show C", () => {
    const values = { a: false, b: "x", c: "hello" };
    expect([...computeVisibility(chain, values)]).toEqual(["a"]);
    const result = validateListing(chain, { common, attributes: values });
    expect(result.ok && result.value.attributes).toEqual({ a: false });
  });

  it("shows the whole chain when every link is answered", () => {
    expect([...computeVisibility(chain, { a: true, b: "x" })]).toEqual(["a", "b", "c"]);
  });
});

describe("what counts as an answer", () => {
  it("drops keys that are not fields of the category", () => {
    const result = validateListing(phone, { common, attributes: { ...attributes, hacked: true } });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.attributes).not.toHaveProperty("hacked");
  });

  it('treats "", null, [] and whitespace as not answered', () => {
    const result = validateListing(phone, {
      common,
      attributes: { ...attributes, brand: "   ", storage: "", battery_health: null, accessories: [] },
    });
    expect(errorsOf(result)).toEqual({
      "attributes.brand": "Brand is required",
      "attributes.storage": "Storage is required",
    });
  });

  it("leaves optional fields out when they are not answered", () => {
    const result = validateListing(phone, {
      common,
      attributes: { ...attributes, battery_health: null, accessories: [] },
    });
    expect(result.ok && result.value.attributes).toEqual({ brand: "Apple", storage: "128_gb", under_warranty: false });
  });
});

describe("errors", () => {
  it("returns every error at once, keyed by path", () => {
    const result = validateListing(phone, {
      common: { ...common, title: "abc" },
      attributes: { ...attributes, storage: undefined, battery_health: 150 },
    });
    expect(errorsOf(result)).toEqual({
      "common.title": "Title must be at least 5 characters",
      "attributes.storage": "Storage is required",
      "attributes.battery_health": "Battery Health must be between 0 and 100",
    });
  });
});

describe("common fields", () => {
  it("trims text and fills a missing description", () => {
    const rest = without(common, "description");
    const result = validateListing(phone, { common: rest, attributes });
    expect(result.ok && result.value.common).toEqual({
      title: "Apple iPhone 13, 128 GB",
      description: "",
      priceInr: 31500,
      condition: "good",
      city: "Bengaluru",
      pincode: "560034",
    });
  });

  it("matches the database's rules for price, condition and pincode", () => {
    const result = validateListing(phone, {
      common: { ...common, priceInr: 0, condition: "mint", pincode: "056003" },
      attributes,
    });
    expect(errorsOf(result)).toEqual({
      "common.priceInr": "Price must be at least ₹1",
      "common.condition": "Choose a condition",
      "common.pincode": "Pincode must be 6 digits and cannot start with 0",
    });
  });

  it("rejects a price in paise", () => {
    const result = validateListing(phone, { common: { ...common, priceInr: 31500.5 }, attributes });
    expect(errorsOf(result)).toEqual({ "common.priceInr": "Price must be in whole rupees" });
  });

  it('says "Enter a title" for a blank title, not a length rule', () => {
    const result = validateListing(phone, { common: { ...common, title: "   ", city: "", pincode: "" }, attributes });
    expect(errorsOf(result)).toEqual({
      "common.title": "Enter a title",
      "common.city": "Enter a city",
      "common.pincode": "Enter a pincode",
    });
  });

  it("reports missing common fields", () => {
    const result = validateListing(phone, { common: {}, attributes });
    expect(Object.keys(errorsOf(result)).sort()).toEqual(
      ["common.city", "common.condition", "common.pincode", "common.priceInr", "common.title"],
    );
  });
});

describe("defaultAttributes", () => {
  it("starts the form with each field's default value, and nothing else", () => {
    const sofa = definition([
      { key: "material", type: "select", label: "Material", section: "S", required: true, config: {}, options: [{ value: "fabric", label: "Fabric" }] },
      { key: "seating_capacity", type: "number", label: "Seating Capacity", section: "S", required: true, config: { min: 1, max: 12, defaultValue: 3 } },
    ]);
    expect(defaultAttributes(sofa)).toEqual({ seating_capacity: 3 });
  });
});
