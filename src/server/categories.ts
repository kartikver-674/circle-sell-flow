// Categories: the admin's draft (which fields, in what order, with which
// rules) and Publish, which turns the draft into an immutable version.

import { isDeepStrictEqual } from "node:util";
import { z } from "zod";
import { buildDefinition, checkDefinition, type AttachedField, type Problem } from "@/domain/definition";
import { FIELD_KEY } from "@/domain/field-input";
import type { CategoryDefinition } from "@/domain/types";
import { FOREIGN_KEY_VIOLATION, isPgError, UNIQUE_VIOLATION } from "@/db";
import {
  countListings,
  deleteAttachment,
  findDependents,
  getAttachedFields,
  getAttachment,
  getCategory,
  getLatestVersion,
  getLatestVersionBySlug,
  insertAttachment,
  insertCategory,
  insertVersion,
  listCategories,
  listPublishedCategories,
  listPublishedCategoriesWithCounts,
  setPositions,
  updateAttachmentRow,
  updateCategoryRow,
  type CategoryRow,
} from "@/db/categories";
import { invalid, parseInput, ServiceError } from "./errors";

const SLUG = /^[a-z][a-z0-9-]{1,49}$/;

const categorySchema = z.object({
  name: z.string("Enter a name").trim().min(2, "Name must be at least 2 characters").max(60, "Name must be at most 60 characters"),
  icon: z
    .string()
    .trim()
    .max(16, "Icon must be one emoji")
    .nullish()
    .transform((v) => v || null),
});

const sectionSchema = z.string("Enter a section").trim().min(1, "Enter a section").max(40, "Section must be at most 40 characters");

const ruleSchema = z
  .object({
    field: z.string().regex(FIELD_KEY, "Choose the field this depends on"),
    op: z.literal("eq", 'Only "equals" rules are supported'),
    value: z.union([z.string().min(1), z.boolean()], "Choose the value that shows this field"),
  })
  .nullable();

const attachSchema = z.object({
  fieldId: z.number("Choose a field").int().positive(),
  section: sectionSchema.default("Details"),
  isRequired: z.boolean().default(false),
});

const attachmentPatchSchema = z.object({
  section: sectionSchema.optional(),
  isRequired: z.boolean().optional(),
  visibleWhen: ruleSchema.optional(), // null clears the rule
});

const orderSchema = z.array(z.number().int().positive(), "Send the field ids in their new order");

function slugify(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50);
}

async function requireCategory(id: number): Promise<CategoryRow> {
  const category = await getCategory(id);
  if (!category) throw new ServiceError("NOT_FOUND", "That category does not exist.");
  return category;
}

// ---- categories ----

export async function createCategory(input: unknown): Promise<{ id: number; slug: string }> {
  const { name, icon } = parseInput(categorySchema, input);
  const slug = slugify(name);
  if (!SLUG.test(slug)) throw invalid({ name: "Name must start with a letter" });
  try {
    return { id: await insertCategory(slug, name, icon), slug };
  } catch (error) {
    if (isPgError(error, UNIQUE_VIOLATION)) throw invalid({ name: "A category with this name already exists" });
    throw error;
  }
}

// The slug does not change on rename, so links to the category keep working.
export async function updateCategory(id: number, input: unknown): Promise<void> {
  const { name, icon } = parseInput(categorySchema, input);
  if ((await updateCategoryRow(id, name, icon)) === 0) {
    throw new ServiceError("NOT_FOUND", "That category does not exist.");
  }
}

export async function listSellableCategories(): Promise<CategoryRow[]> {
  return listPublishedCategories();
}

// The same categories, with how many live listings each has (homepage tiles).
export async function listCategoriesWithCounts(): Promise<(CategoryRow & { listingCount: number })[]> {
  return listPublishedCategoriesWithCounts();
}

// ---- the draft ----

export async function attachField(categoryId: number, input: unknown): Promise<void> {
  const { fieldId, section, isRequired } = parseInput(attachSchema, input);
  await requireCategory(categoryId);
  try {
    await insertAttachment(categoryId, fieldId, section, isRequired);
  } catch (error) {
    if (isPgError(error, UNIQUE_VIOLATION)) {
      throw new ServiceError("CONFLICT", "That field is already in this category.");
    }
    if (isPgError(error, FOREIGN_KEY_VIOLATION)) throw new ServiceError("NOT_FOUND", "That field does not exist.");
    throw error;
  }
}

// Saves whatever the admin set. Whether the rule makes sense in this
// category (controller above, valid value) is checkDefinition's job: the
// builder shows those problems, and Publish refuses while there are any.
export async function updateAttachment(categoryId: number, fieldId: number, input: unknown): Promise<void> {
  const patch = parseInput(attachmentPatchSchema, input);
  const current = await getAttachment(categoryId, fieldId);
  if (!current) throw new ServiceError("NOT_FOUND", "That field is not in this category.");
  await updateAttachmentRow(categoryId, fieldId, {
    section: patch.section ?? current.section,
    isRequired: patch.isRequired ?? current.isRequired,
    visibleWhen: patch.visibleWhen === undefined ? current.visibleWhen : patch.visibleWhen,
  });
}

export async function removeField(categoryId: number, fieldId: number): Promise<void> {
  const current = await getAttachment(categoryId, fieldId);
  if (!current) throw new ServiceError("NOT_FOUND", "That field is not in this category.");
  const dependents = await findDependents(categoryId, current.key);
  if (dependents.length > 0) {
    throw new ServiceError(
      "CONFLICT",
      `${dependents.join(", ")} ${dependents.length === 1 ? "depends" : "depend"} on ${current.label}. Remove that rule first.`,
    );
  }
  await deleteAttachment(categoryId, fieldId);
}

export async function reorderFields(categoryId: number, input: unknown): Promise<void> {
  const fieldIds = parseInput(orderSchema, input);
  await requireCategory(categoryId);
  const attached = (await getAttachedFields(categoryId)).map((f) => f.fieldId);
  const sameSet =
    fieldIds.length === attached.length &&
    new Set(fieldIds).size === fieldIds.length &&
    fieldIds.every((id) => attached.includes(id));
  if (!sameSet) throw invalid({ fieldIds: "Send every field in this category exactly once" });
  await setPositions(categoryId, fieldIds);
}

// ---- what the admin's builder shows ----

export type BuilderView = {
  category: CategoryRow;
  fields: AttachedField[];
  draftDefinition: CategoryDefinition;
  problems: Problem[];
  latestVersion: number | null;
  hasUnpublishedChanges: boolean;
  listingCount: number;
};

async function buildDraft(category: CategoryRow) {
  const [rows, latest] = await Promise.all([getAttachedFields(category.id), getLatestVersion(category.id)]);
  const draft = buildDefinition(
    { id: category.id, slug: category.slug, name: category.name },
    (latest?.version ?? 0) + 1,
    rows,
  );
  // Compare structures, not JSON strings: Postgres jsonb does not keep key order.
  const changed = !latest || !isDeepStrictEqual(draft.fields, latest.definition.fields);
  return { rows, latest, draft, changed };
}

export async function getBuilderView(categoryId: number): Promise<BuilderView> {
  const category = await requireCategory(categoryId);
  const [{ rows, latest, draft, changed }, listingCount] = await Promise.all([
    buildDraft(category),
    countListings(categoryId),
  ]);
  return {
    category,
    fields: rows,
    draftDefinition: draft,
    problems: checkDefinition(draft),
    latestVersion: latest?.version ?? null,
    hasUnpublishedChanges: changed,
    listingCount,
  };
}

// ---- what the admin's category list shows ----

export type AdminCategory = CategoryRow & {
  latestVersion: number | null; // null: never published (a draft)
  hasUnpublishedChanges: boolean;
  fieldCount: number;
  listingCount: number;
};

// ponytail: a few queries per category, run in parallel. Fine for tens of
// categories; batch into one query per table if the list grows to hundreds.
export async function listCategoriesForAdmin(): Promise<AdminCategory[]> {
  const categories = await listCategories();
  return Promise.all(
    categories.map(async (category) => {
      const [{ rows, latest, changed }, listingCount] = await Promise.all([
        buildDraft(category),
        countListings(category.id),
      ]);
      return {
        ...category,
        latestVersion: latest?.version ?? null,
        hasUnpublishedChanges: changed,
        fieldCount: rows.length,
        listingCount,
      };
    }),
  );
}

// ---- publish ----

export async function publishCategory(
  categoryId: number,
): Promise<{ version: number; publishedAt: Date; changed: boolean }> {
  const category = await requireCategory(categoryId);
  const { latest, draft, changed } = await buildDraft(category);

  const problems = checkDefinition(draft);
  if (problems.length > 0) {
    throw new ServiceError("DEFINITION_INVALID", "Fix these before publishing.", { problems });
  }
  if (latest && !changed) return { version: latest.version, publishedAt: latest.publishedAt, changed: false };

  try {
    const inserted = await insertVersion(categoryId, draft);
    return { version: inserted.version, publishedAt: inserted.publishedAt, changed: true };
  } catch (error) {
    // Two admins published at once; UNIQUE (category_id, version) let one win.
    if (isPgError(error, UNIQUE_VIOLATION)) {
      throw new ServiceError("CONFLICT", "Someone else published this category at the same moment. Reload to see their version.");
    }
    throw error;
  }
}

// ---- what sellers get ----

export async function getPublishedForm(
  slug: string,
): Promise<{ versionId: number; definition: CategoryDefinition; categoryName: string } | null> {
  const latest = await getLatestVersionBySlug(slug);
  return latest ? { versionId: latest.id, definition: latest.definition, categoryName: latest.categoryName } : null;
}
