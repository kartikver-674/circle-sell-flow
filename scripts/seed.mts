// Sample data: one seller, the field library, three published categories and
// nine listings.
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
import { createListing } from "@/server/listings";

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
    icon: "smartphone",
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
    icon: "laptop",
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
    icon: "sofa",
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

// ---- nine listings (SEED.md section 5) ----
// Photos: one free-licence (Unsplash) photo per listing, uploaded by hand to
// the Cloudinary folder "seed/". The first image is the cover. Listing 3 has
// none on purpose, to show the placeholder. The server accepts only photos
// from its own cloud, so on any other cloud (or none) the listings are seeded
// without photos and show the placeholder.
const SEED_CLOUD = "gan1gptm";

type SeedListing = {
  category: string;
  common: { title: string; priceInr: number; condition: "like_new" | "good" | "fair"; pincode: string };
  attributes: Record<string, unknown>;
  images?: { url: string; publicId: string }[];
};

const LISTINGS: SeedListing[] = [
  {
    category: "Mobile Phone",
    common: { title: "Apple iPhone 13, 128 GB, Midnight", priceInr: 31500, condition: "good", pincode: "560034" },
    attributes: { brand: "Apple", model: "iPhone 13", storage: "128_gb", ram: "4_gb", battery_health: 86, original_box: true, accessories: ["cable"], under_warranty: false },
    images: [{ url: "https://res.cloudinary.com/gan1gptm/image/upload/v1797618068/seed/1-iphone.jpg", publicId: "seed/1-iphone" }],
  },
  {
    category: "Mobile Phone",
    common: { title: "Samsung Galaxy S25, 256 GB", priceInr: 52000, condition: "like_new", pincode: "560102" },
    attributes: { brand: "Samsung", model: "Galaxy S25", storage: "256_gb", ram: "12_gb", original_box: true, accessories: ["charger", "cable", "case_or_bag"], under_warranty: true, warranty_expiry: "2027-04-15" },
    images: [{ url: "https://res.cloudinary.com/gan1gptm/image/upload/v1797618070/seed/2-galaxy.jpg", publicId: "seed/2-galaxy" }],
  },
  {
    category: "Mobile Phone",
    common: { title: "OnePlus Nord CE 3, 128 GB", priceInr: 14000, condition: "fair", pincode: "560076" },
    attributes: { brand: "OnePlus", model: "Nord CE 3", storage: "128_gb", ram: "8_gb", original_box: false, under_warranty: false, known_issues: "Hairline crack on the back glass. The screen is fine." },
  },
  {
    category: "Laptop",
    common: { title: "MacBook Air M2, 8 GB, 256 GB", priceInr: 58000, condition: "good", pincode: "560038" },
    attributes: { brand: "Apple", model: "MacBook Air 13 (2022)", processor: "Apple M2", ram: "8_gb", storage: "256_gb", graphics_type: "integrated", purchase_year: 2023, battery_health: 91, accessories: ["charger"], under_warranty: false },
    images: [{ url: "https://res.cloudinary.com/gan1gptm/image/upload/v1797618071/seed/4-macbook-air.jpg", publicId: "seed/4-macbook-air" }],
  },
  {
    category: "Laptop",
    common: { title: "Lenovo Legion Slim 5, RTX 4060, 16 GB", priceInr: 82000, condition: "like_new", pincode: "560066" },
    attributes: { brand: "Lenovo", model: "Legion Slim 5", processor: "AMD Ryzen 7 7840HS", ram: "16_gb", storage: "1_tb", graphics_type: "dedicated", graphics_model: "NVIDIA GeForce RTX 4060", purchase_year: 2024, accessories: ["charger", "case_or_bag"], under_warranty: true, warranty_expiry: "2027-05-20" },
    images: [{ url: "https://res.cloudinary.com/gan1gptm/image/upload/v1797618073/seed/5-legion.jpg", publicId: "seed/5-legion" }],
  },
  {
    category: "Laptop",
    common: { title: "Dell Latitude 5420, i5, 16 GB", priceInr: 24500, condition: "fair", pincode: "560001" },
    attributes: { brand: "Dell", model: "Latitude 5420", processor: "Intel Core i5-1145G7", ram: "16_gb", storage: "512_gb", graphics_type: "integrated", purchase_year: 2021, battery_health: 68, under_warranty: false, known_issues: "Battery lasts about two hours. A few keys are shiny." },
    images: [{ url: "https://res.cloudinary.com/gan1gptm/image/upload/v1797618074/seed/6-dell-latitude.jpg", publicId: "seed/6-dell-latitude" }],
  },
  {
    category: "Sofa",
    common: { title: "3-seater fabric sofa, grey", priceInr: 12000, condition: "good", pincode: "560037" },
    attributes: { material: "fabric", seating_capacity: 3, pet_friendly: true, length_cm: 200, depth_cm: 85, height_cm: 80 },
    images: [{ url: "https://res.cloudinary.com/gan1gptm/image/upload/v1797618076/seed/7-grey-sofa.jpg", publicId: "seed/7-grey-sofa" }],
  },
  {
    category: "Sofa",
    common: { title: "Leather recliner, single seat", priceInr: 18500, condition: "like_new", pincode: "560103" },
    attributes: { material: "leather", seating_capacity: 1, pet_friendly: false, length_cm: 95, depth_cm: 100, height_cm: 105 },
    images: [{ url: "https://res.cloudinary.com/gan1gptm/image/upload/v1797618078/seed/8-leather-recliner.jpg", publicId: "seed/8-leather-recliner" }],
  },
  {
    category: "Sofa",
    common: { title: "L-shaped sectional, 5 seats", priceInr: 22000, condition: "fair", pincode: "560078" },
    attributes: { material: "leatherette", seating_capacity: 5, length_cm: 260, depth_cm: 160, height_cm: 85, known_issues: "Peeling on one armrest." },
    images: [{ url: "https://res.cloudinary.com/gan1gptm/image/upload/v1797618080/seed/9-sectional.jpg", publicId: "seed/9-sectional" }],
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

  const published = new Map<string, { categoryId: number; definitionVersion: number }>();
  for (const category of CATEGORIES) {
    const { id } = await createCategory({ name: category.name, icon: category.icon });
    for (const [key, section, isRequired, rule] of category.fields) {
      const fieldId = fieldIds.get(key)!;
      await attachField(id, { fieldId, section, isRequired });
      if (rule) await updateAttachment(id, fieldId, { visibleWhen: rule });
    }
    const { version } = await publishCategory(id);
    published.set(category.name, { categoryId: id, definitionVersion: version });
    console.log(`published ${category.name} v${version} (${category.fields.length} fields)`);
  }

  const withPhotos = process.env.CLOUDINARY_CLOUD_NAME === SEED_CLOUD;
  if (!withPhotos) console.log(`CLOUDINARY_CLOUD_NAME is not ${SEED_CLOUD}, so the sample listings get no photos`);

  // Through createListing, like a real seller: the sample listings pass the
  // same server-side checks. Last one first, so the homepage (newest first)
  // reads in SEED.md order.
  for (const listing of [...LISTINGS].reverse()) {
    await createListing({
      ...published.get(listing.category),
      common: { ...listing.common, city: "Bengaluru" },
      attributes: listing.attributes,
      images: withPhotos ? (listing.images ?? []) : [],
    });
  }
  console.log(`created ${LISTINGS.length} listings`);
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
