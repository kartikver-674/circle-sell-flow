import { describe, expect, it } from "vitest";
import { FIELD_KEY, fieldKeyFrom, optionValueFrom, validateFieldInput } from "./field-input";

const storage = {
  key: "storage",
  type: "select",
  label: "  Storage  ",
  options: [
    { value: "64_gb", label: "64 GB" },
    { value: "128_gb", label: "128 GB" },
  ],
  config: { placeholder: "Select storage" },
};

function errorsOf(input: unknown) {
  const result = validateFieldInput(input);
  return result.ok ? {} : result.errors;
}

describe("validateFieldInput", () => {
  it("accepts a valid field, trims text and fills defaults", () => {
    const result = validateFieldInput(storage);
    expect(result.ok && result.value).toEqual({
      key: "storage",
      type: "select",
      label: "Storage",
      helpText: null,
      options: storage.options,
      config: { placeholder: "Select storage" },
      verifyAtPickup: false,
    });
  });

  it("checks the key format", () => {
    for (const key of ["Storage", "1st", "s", "storage gb", "a".repeat(41)]) {
      expect(errorsOf({ ...storage, key })).toHaveProperty("key");
    }
  });

  it("rejects a type the registry does not know", () => {
    expect(errorsOf({ ...storage, type: "colour" })).toEqual({ type: "Choose a field type" });
  });

  it("requires min to be at most max", () => {
    const battery = { key: "battery_health", type: "number", label: "Battery Health", config: { min: 100, max: 0 } };
    expect(errorsOf(battery)).toEqual({ "config.max": "Maximum must be at least the minimum" });
  });

  it("requires minLength to be at most maxLength", () => {
    const brand = { key: "brand", type: "text", label: "Brand", config: { minLength: 10, maxLength: 5 } };
    expect(errorsOf(brand)).toEqual({ "config.maxLength": "Maximum length must be at least the minimum length" });
  });

  it("rejects a setting the type does not have", () => {
    const brand = { key: "brand", type: "text", label: "Brand", config: { min: 1 } };
    expect(errorsOf(brand)).toEqual({ "config.min": "Short text fields do not have a min setting" });
  });

  describe("options", () => {
    it("are required for choice types", () => {
      expect(errorsOf({ ...storage, options: [] })).toEqual({ options: "Add at least one option" });
      expect(errorsOf({ ...storage, options: undefined })).toEqual({ options: "Add at least one option" });
    });

    it("need a value and a label", () => {
      const options = [{ value: " ", label: "64 GB" }];
      expect(errorsOf({ ...storage, options })).toEqual({ "options.0.value": "Every option needs a value" });
    });

    it("must have unique values", () => {
      const options = [
        { value: "64_gb", label: "64 GB" },
        { value: "64_gb", label: "64 GB (again)" },
      ];
      expect(errorsOf({ ...storage, options })).toEqual({ options: 'Two options have the value "64_gb"' });
    });

    it("must have unique labels", () => {
      const options = [
        { value: "64_gb", label: "64 GB" },
        { value: "64gb", label: "64 GB" },
      ];
      expect(errorsOf({ ...storage, options })).toEqual({ options: 'Two options are labelled "64 GB"' });
    });

    it("are refused on types that do not use them", () => {
      const brand = { key: "brand", type: "text", label: "Brand", options: [{ value: "a", label: "A" }] };
      expect(errorsOf(brand)).toEqual({ options: "Short text fields do not have options" });
    });
  });

  describe("default value", () => {
    it("must pass the field's own rules", () => {
      const seats = {
        key: "seating_capacity",
        type: "number",
        label: "Seating Capacity",
        config: { min: 1, max: 12, integer: true, defaultValue: 20 },
      };
      expect(errorsOf(seats)).toEqual({
        "config.defaultValue": "Default value: Seating Capacity must be between 1 and 12",
      });
    });

    it("must be one of the options for a choice field", () => {
      const result = errorsOf({ ...storage, config: { defaultValue: "1_tb" } });
      expect(result).toEqual({ "config.defaultValue": "Default value: Choose one of the options for Storage" });
    });

    it("is accepted when valid", () => {
      expect(validateFieldInput({ ...storage, config: { defaultValue: "128_gb" } }).ok).toBe(true);
    });
  });
});

describe("optionValueFrom", () => {
  it("turns a label into a stable value", () => {
    expect(optionValueFrom("128 GB")).toBe("128_gb");
    expect(optionValueFrom("1 TB")).toBe("1_tb");
    expect(optionValueFrom("Case or bag")).toBe("case_or_bag");
    expect(optionValueFrom("  Leather (genuine)  ")).toBe("leather_genuine");
  });
});

describe("fieldKeyFrom", () => {
  it("suggests a valid key from a label", () => {
    expect(fieldKeyFrom("Shutter Count")).toBe("shutter_count");
    expect(fieldKeyFrom("Lens Included?")).toBe("lens_included");
    expect(FIELD_KEY.test(fieldKeyFrom("A very long label that goes on and on past forty characters"))).toBe(true);
  });
});
