// Sample data: one seller, the field library, and three published categories.
//   npm run db:seed    on empty tables
//   npm run db:reset   drop, recreate and seed
// Everything goes through the same services the admin uses, so the sample
// data passes the same checks as real data.
//
// The fourth category, Camera, is deliberately not here: it is created by
// hand in the admin on the live demo, to show that a new category needs no code.

import { pool } from "@/db";
import { insertSeller } from "@/db/sellers";
import { optionValueFrom } from "@/domain/field-input";
import type { VisibleWhen } from "@/domain/types";
import { attachField, createCategory, publishCategory, updateAttachment } from "@/server/categories";
import { ServiceError } from "@/server/errors";
import { createField } from "@/server/fields";

const options = (...labels: string[]) => labels.map((label) => ({ value: optionValueFrom(label), label }));

// ---- the field library (20 fields) ----

const FIELDS = [
  // shared
  { key: "brand", type: "text", label: "Brand", config: { placeholder: "Brand name", maxLength: 40 } },
  { key: "model", type: "text", label: "Model", config: { placeholder: "Model name or number", maxLength: 60 } },
  {
    key: "storage",
    type: "select",
    label: "Storage",
    config: { placeholder: "Select storage" },
    options: options("64 GB", "128 GB", "256 GB", "512 GB", "1 TB", "2 TB"),
  },
  {
    key: "ram",
    type: "select",
    label: "RAM",
    config: { placeholder: "Select RAM" },
    options: options("4 GB", "6 GB", "8 GB", "12 GB", "16 GB", "32 GB", "64 GB"),
  },
  {
    key: "battery_health",
    type: "number",
    label: "Battery Health",
    helpText: "Maximum capacity shown in your battery settings.",
    config: { min: 0, max: 100, integer: true, unit: "%", placeholder: "e.g. 86" },
    verifyAtPickup: true,
  },
  {
    key: "known_issues",
    type: "textarea",
    label: "Known Issues",
    config: { placeholder: "Scratches, repairs, missing parts", maxLength: 500 },
  },
  { key: "original_box", type: "boolean", label: "Original Box", helpText: "Do you still have the box it came in?" },
  {
    key: "accessories",
    type: "multiselect",
    label: "Accessories Included",
    options: options("Charger", "Cable", "Case or bag", "Earphones"),
  },
  { key: "under_warranty", type: "boolean", label: "Under Warranty" },
  { key: "warranty_expiry", type: "date", label: "Warranty Expiry Date" },
  // laptop
  { key: "processor", type: "text", label: "Processor", config: { placeholder: "e.g. Intel Core i5-1235U", maxLength: 60 } },
  { key: "graphics_type", type: "radio", label: "Graphics Card", options: options("Integrated", "Dedicated") },
  {
    key: "graphics_model",
    type: "text",
    label: "Graphics Card Model",
    config: { placeholder: "e.g. NVIDIA GeForce RTX 4060", maxLength: 60 },
  },
  {
    key: "purchase_year",
    type: "number",
    label: "Purchase Year",
    config: { min: 2005, max: 2026, integer: true, placeholder: "e.g. 2023" },
  },
  // sofa
  {
    key: "material",
    type: "select",
    label: "Material",
    config: { placeholder: "Select material" },
    options: options("Fabric", "Leather", "Leatherette", "Velvet"),
  },
  {
    key: "seating_capacity",
    type: "number",
    label: "Seating Capacity",
    config: { min: 1, max: 12, integer: true, unit: "seats", defaultValue: 3 },
  },
  {
    key: "pet_friendly",
    type: "boolean",
    label: "Pet Friendly",
    helpText: "Is the material easy to clean and hard to scratch?",
  },
  { key: "length_cm", type: "number", label: "Length", config: { min: 10, max: 500, unit: "cm" } },
  { key: "depth_cm", type: "number", label: "Depth", config: { min: 10, max: 500, unit: "cm" } },
  { key: "height_cm", type: "number", label: "Height", config: { min: 10, max: 500, unit: "cm" } },
];

// ---- three categories: [key, section, required, rule?] in display order ----

type Attach = [key: string, section: string, required: boolean, rule?: VisibleWhen];

const underWarrantyIsYes: VisibleWhen = { field: "under_warranty", op: "eq", value: true };

const CATEGORIES: { name: string; icon: string; fields: Attach[] }[] = [
  {
    name: "Mobile Phone",
    icon: "📱",
    fields: [
      ["brand", "Device", true],
      ["model", "Device", true],
      ["storage", "Device", true],
      ["ram", "Device", false],
      ["battery_health", "Condition", false],
      ["known_issues", "Condition", false],
      ["original_box", "Box and warranty", true],
      ["accessories", "Box and warranty", false],
      ["under_warranty", "Box and warranty", true],
      ["warranty_expiry", "Box and warranty", true, underWarrantyIsYes],
    ],
  },
  {
    name: "Laptop",
    icon: "💻",
    fields: [
      ["brand", "Specifications", true],
      ["model", "Specifications", true],
      ["processor", "Specifications", true],
      ["ram", "Specifications", true],
      ["storage", "Specifications", true],
      ["graphics_type", "Specifications", true],
      ["graphics_model", "Specifications", true, { field: "graphics_type", op: "eq", value: "dedicated" }],
      ["purchase_year", "Condition", false],
      ["battery_health", "Condition", false],
      ["known_issues", "Condition", false],
      ["accessories", "Box and warranty", false],
      ["under_warranty", "Box and warranty", true],
      ["warranty_expiry", "Box and warranty", true, underWarrantyIsYes],
    ],
  },
  {
    name: "Sofa",
    icon: "🛋️",
    fields: [
      ["material", "About the sofa", true],
      ["seating_capacity", "About the sofa", true],
      ["pet_friendly", "About the sofa", false],
      ["brand", "About the sofa", false],
      ["length_cm", "Dimensions", true],
      ["depth_cm", "Dimensions", true],
      ["height_cm", "Dimensions", true],
      ["known_issues", "Condition", false],
    ],
  },
];

async function seed() {
  const { rows } = await pool.query<{ n: number }>(
    `SELECT (SELECT count(*) FROM categories) + (SELECT count(*) FROM fields) + (SELECT count(*) FROM sellers) AS n`,
  );
  if (rows[0].n > 0) {
    console.error("The seed expects empty tables. Run `npm run db:reset` instead.");
    process.exitCode = 1;
    return;
  }

  await insertSeller("Demo Seller");

  const fieldIds = new Map<string, number>();
  for (const field of FIELDS) fieldIds.set(field.key, (await createField(field)).id);
  console.log(`created ${fieldIds.size} fields`);

  for (const category of CATEGORIES) {
    const { id } = await createCategory({ name: category.name, icon: category.icon });
    for (const [key, section, isRequired, rule] of category.fields) {
      const fieldId = fieldIds.get(key)!;
      await attachField(id, { fieldId, section, isRequired });
      if (rule) await updateAttachment(id, fieldId, { visibleWhen: rule });
    }
    const { version } = await publishCategory(id);
    console.log(`published ${category.name} v${version} (${category.fields.length} fields)`);
  }
}

try {
  await seed();
} catch (error) {
  // A ServiceError carries the details that explain it: which field, which problem.
  console.error(error instanceof ServiceError ? { message: error.message, ...error.details } : error);
  process.exitCode = 1;
} finally {
  await pool.end();
}
