import { describe, expect, it } from "vitest";
import { fieldTypes, TEXT_MAX, type FieldType } from "./field-types";
import type { FieldDefinition } from "./types";

function field(type: FieldType, extra: Partial<FieldDefinition> = {}): FieldDefinition {
  return { key: "f", type, label: "Field", section: "Details", required: false, config: {}, ...extra };
}

const storage = field("select", {
  label: "Storage",
  options: [
    { value: "64_gb", label: "64 GB" },
    { value: "128_gb", label: "128 GB" },
  ],
});
const accessories = field("multiselect", {
  label: "Accessories Included",
  options: [
    { value: "charger", label: "Charger" },
    { value: "cable", label: "Cable" },
  ],
});
const battery = field("number", {
  label: "Battery Health",
  config: { min: 0, max: 100, integer: true, unit: "%" },
});

function check(f: FieldDefinition, value: unknown) {
  return fieldTypes[f.type].toSchema(f).safeParse(value);
}
function message(f: FieldDefinition, value: unknown) {
  return check(f, value).error?.issues[0]?.message;
}

describe("each type accepts a valid value and rejects an invalid one", () => {
  const cases: [FieldDefinition, unknown, unknown][] = [
    [field("text"), "iPhone 13", 13],
    [field("textarea"), "A small scratch on the back.", ["not", "text"]],
    [battery, 86, "86"],
    [storage, "128_gb", "999_gb"],
    [field("radio", { options: [{ value: "integrated", label: "Integrated" }] }), "integrated", "dedicated"],
    [accessories, ["charger", "cable"], ["charger", "phone"]],
    [field("date"), "2027-04-15", "15/04/2027"],
    [field("boolean"), false, "no"],
  ];
  it.each(cases)("%#: %o", (f, valid, invalid) => {
    expect(check(f, valid).success).toBe(true);
    expect(check(f, invalid).success).toBe(false);
  });
});

describe("text", () => {
  it("trims, then checks length", () => {
    const f = field("text", { label: "Brand", config: { minLength: 2, maxLength: 5 } });
    expect(check(f, "  Sony  ").data).toBe("Sony");
    expect(message(f, " A ")).toBe("Brand must be at least 2 characters");
    expect(message(f, "Samsung")).toBe("Brand must be at most 5 characters");
  });

  it("never allows more than the hard cap, whatever the admin set", () => {
    const f = field("text", { config: { maxLength: 10_000 } });
    expect(check(f, "x".repeat(TEXT_MAX)).success).toBe(true);
    expect(check(f, "x".repeat(TEXT_MAX + 1)).success).toBe(false);
  });
});

describe("number", () => {
  it("rejects 101 when the range is 0 to 100, naming the field", () => {
    expect(message(battery, 101)).toBe("Battery Health must be between 0 and 100");
    expect(message(battery, -1)).toBe("Battery Health must be between 0 and 100");
  });

  it("rejects fractions when integer is set", () => {
    expect(message(battery, 86.5)).toBe("Battery Health must be a whole number");
  });

  it("uses a one-sided message when only one end is set", () => {
    const f = field("number", { label: "Length", config: { min: 10 } });
    expect(message(f, 5)).toBe("Length must be at least 10");
  });
});

describe("multiselect", () => {
  it("rejects a value that is not an option", () => {
    expect(check(accessories, ["charger", "phone"]).success).toBe(false);
  });

  it("rejects the same option twice", () => {
    expect(message(accessories, ["cable", "cable"])).toBe("Accessories Included lists the same option twice");
  });
});

describe("date", () => {
  it("rejects dates that are not on the calendar", () => {
    expect(check(field("date"), "2025-02-29").success).toBe(false);
    expect(check(field("date"), "2024-02-29").success).toBe(true);
    expect(check(field("date"), "2027-13-01").success).toBe(false);
  });
});

describe("format", () => {
  it("shows a select's label, not its stored value", () => {
    expect(fieldTypes.select.format("128_gb", storage)).toBe("128 GB");
  });

  it("falls back to the stored value for an option that no longer exists", () => {
    expect(fieldTypes.select.format("32_gb", storage)).toBe("32_gb");
  });

  it("shows booleans as Yes and No", () => {
    expect(fieldTypes.boolean.format(true, field("boolean"))).toBe("Yes");
    expect(fieldTypes.boolean.format(false, field("boolean"))).toBe("No");
  });

  it("adds the unit: symbols attach, words get a space", () => {
    expect(fieldTypes.number.format(86, battery)).toBe("86%");
    expect(fieldTypes.number.format(3, field("number", { config: { unit: "seats" } }))).toBe("3 seats");
  });

  it("groups digits the Indian way", () => {
    expect(fieldTypes.number.format(1000000, field("number"))).toBe("10,00,000");
    expect(fieldTypes.number.format(12400, field("number"))).toBe("12,400");
  });

  it("does not group four-digit numbers, so years read as years", () => {
    expect(fieldTypes.number.format(2021, field("number"))).toBe("2021");
  });

  it("uses the singular of a word unit for exactly 1", () => {
    const seats = field("number", { config: { unit: "seats" } });
    expect(fieldTypes.number.format(1, seats)).toBe("1 seat");
    expect(fieldTypes.number.format(5, seats)).toBe("5 seats");
    expect(fieldTypes.number.format(1, field("number", { config: { unit: "cm" } }))).toBe("1 cm");
  });

  it("joins multiselect labels", () => {
    expect(fieldTypes.multiselect.format(["charger", "cable"], accessories)).toBe("Charger, Cable");
  });

  it("shows a calendar date without shifting the day", () => {
    expect(fieldTypes.date.format("2027-04-15", field("date"))).toBe("15 Apr 2027");
  });
});
