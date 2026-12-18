// Checks the category and field services against a real database:
//   npm run check:services
// Everything it creates has a unique suffix and is deleted at the end, even
// when a check fails, so it is safe to run on a seeded database.

import assert from "node:assert/strict";
import { pool } from "@/db";
import { attachField, createCategory, getBuilderView, getPublishedForm, listSellableCategories, publishCategory, removeField, reorderFields, updateAttachment } from "@/server/categories";
import { ServiceError, type ServiceErrorCode } from "@/server/errors";
import { createField, updateField } from "@/server/fields";

const run = Date.now().toString(36);
const created = { categories: [] as number[], fields: [] as number[] };

async function expectError(code: ServiceErrorCode, action: Promise<unknown>): Promise<ServiceError> {
  try {
    await action;
  } catch (error) {
    assert.ok(error instanceof ServiceError, `expected ServiceError, got ${String(error)}`);
    assert.equal(error.code, code, error.message);
    return error;
  }
  assert.fail(`expected ${code}, but it succeeded`);
}

function check(name: string) {
  console.log(`  ok  ${name}`);
}

async function field(input: Record<string, unknown>) {
  const { id } = await createField({ ...input, key: `${input.key}_${run}` });
  created.fields.push(id);
  return id;
}

async function category(name: string) {
  const { id, slug } = await createCategory({ name: `${name} ${run}` });
  created.categories.push(id);
  return { id, slug };
}

async function main() {
  console.log(`checking services on ${new URL(process.env.DATABASE_URL ?? "postgres://unset").hostname}`);

  // ---- field save rules ----
  const badRange = await expectError(
    "VALIDATION_FAILED",
    createField({ key: `battery_${run}`, type: "number", label: "Battery", config: { min: 100, max: 0 } }),
  );
  assert.deepEqual(badRange.details.fields, { "config.max": "Maximum must be at least the minimum" });
  check("field save: min above max is refused");

  const brand = await field({ key: "brand", type: "text", label: "Brand", config: { maxLength: 40 } });
  await expectError("CONFLICT", createField({ key: `brand_${run}`, type: "text", label: "Brand again" }));
  check("field save: a duplicate key is a conflict");

  await expectError("VALIDATION_FAILED", updateField(brand, { key: `brand_${run}`, type: "textarea", label: "Brand" }));
  check("field save: the type cannot change");

  const underWarranty = await field({ key: "under_warranty", type: "boolean", label: "Under Warranty" });
  const expiry = await field({ key: "warranty_expiry", type: "date", label: "Warranty Expiry Date" });

  // ---- a category with a conditional field ----
  const phone = await category("Check Phone");
  const laptop = await category("Check Laptop");
  for (const fieldId of [brand, underWarranty, expiry]) await attachField(phone.id, { fieldId, isRequired: true });
  await attachField(laptop.id, { fieldId: brand });
  await expectError("CONFLICT", attachField(phone.id, { fieldId: brand }));
  check("attach: the same field twice is a conflict");

  await updateAttachment(phone.id, expiry, {
    visibleWhen: { field: `under_warranty_${run}`, op: "eq", value: true },
  });
  let view = await getBuilderView(phone.id);
  assert.deepEqual(view.problems, []);
  assert.equal(view.latestVersion, null);
  assert.equal(view.hasUnpublishedChanges, true);
  check("builder: a new category has no problems and unpublished changes");

  // ---- plan check 1: publishing twice without a change stays at v1 ----
  assert.equal((await publishCategory(phone.id)).version, 1);
  const again = await publishCategory(phone.id);
  assert.deepEqual([again.version, again.changed], [1, false]);
  assert.equal((await getBuilderView(phone.id)).hasUnpublishedChanges, false);
  check("publish: twice with no change is still version 1");

  // ---- plan check 3: editing a shared field marks every category using it ----
  assert.equal((await publishCategory(laptop.id)).version, 1);
  await updateField(brand, { key: `brand_${run}`, type: "text", label: "Brand name", config: { maxLength: 40 } });
  assert.equal((await getBuilderView(phone.id)).hasUnpublishedChanges, true);
  assert.equal((await getBuilderView(laptop.id)).hasUnpublishedChanges, true);
  check("shared field: one label edit marks both categories as changed");

  // ---- plan check 2: a new version leaves the old one untouched ----
  assert.equal((await publishCategory(phone.id)).version, 2);
  const { rows: versions } = await pool.query(
    `SELECT version, definition FROM category_versions WHERE category_id = $1 ORDER BY version`,
    [phone.id],
  );
  assert.equal(versions[0].definition.fields[0].label, "Brand");
  assert.equal(versions[1].definition.fields[0].label, "Brand name");
  check("publish: version 2 has the new label, version 1 still has the old one");

  // ---- plan check 4: a field another depends on cannot be removed ----
  const refused = await expectError("CONFLICT", removeField(phone.id, underWarranty));
  assert.match(refused.message, /Warranty Expiry Date depends on Under Warranty/);
  check(`remove: refused with "${refused.message}"`);

  // ---- order: a rule pointing below blocks publishing ----
  await reorderFields(phone.id, [expiry, brand, underWarranty]);
  view = await getBuilderView(phone.id);
  assert.deepEqual(view.problems.map((p) => p.message), ["Warranty Expiry Date must come after Under Warranty."]);
  const blocked = await expectError("DEFINITION_INVALID", publishCategory(phone.id));
  assert.equal(blocked.details.problems?.length, 1);
  await reorderFields(phone.id, [brand, underWarranty, expiry]);
  await expectError("VALIDATION_FAILED", reorderFields(phone.id, [brand, underWarranty]));
  check("reorder: a controller moved below blocks publish; a partial order is refused");

  // ---- what sellers see ----
  const form = await getPublishedForm(phone.slug);
  assert.equal(form?.definition.version, 2);
  assert.deepEqual(form?.definition.fields.map((f) => f.type), ["text", "boolean", "date"]);
  const sellable = (await listSellableCategories()).map((c) => c.id);
  assert.ok(sellable.includes(phone.id) && sellable.includes(laptop.id));
  check("seller: the form is the latest version; both categories are listed");

  // ---- two admins publishing at the same moment ----
  await updateAttachment(laptop.id, brand, { section: "Specifications" });
  const outcomes = await Promise.allSettled([publishCategory(laptop.id), publishCategory(laptop.id)]);
  const { rows: laptopVersions } = await pool.query(
    `SELECT version FROM category_versions WHERE category_id = $1 ORDER BY version`,
    [laptop.id],
  );
  assert.deepEqual(laptopVersions.map((r) => r.version), [1, 2]);
  const lost = outcomes.find((o) => o.status === "rejected");
  if (lost) assert.equal((lost.reason as ServiceError).code, "CONFLICT");
  check(`concurrent publish: exactly one version 2 (${lost ? "the other got a conflict" : "the other saw no change"})`);
}

async function cleanUp() {
  const { categories, fields } = created;
  await pool.query(`DELETE FROM category_versions WHERE category_id = ANY($1::bigint[])`, [categories]);
  await pool.query(`DELETE FROM category_fields WHERE category_id = ANY($1::bigint[])`, [categories]);
  await pool.query(`DELETE FROM categories WHERE id = ANY($1::bigint[])`, [categories]);
  await pool.query(`DELETE FROM fields WHERE id = ANY($1::bigint[])`, [fields]);
  console.log(`cleaned up ${categories.length} categories and ${fields.length} fields`);
}

try {
  await main();
  console.log("all checks passed");
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await cleanUp();
  await pool.end();
}
