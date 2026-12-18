// SQL for categories, their attached fields (the draft) and their published
// versions. Every value is a parameter; no string building.

import type { AttachedField } from "@/domain/definition";
import type { CategoryDefinition, VisibleWhen } from "@/domain/types";
import { jsonb, pool } from ".";

export type CategoryRow = { id: number; slug: string; name: string; icon: string | null };
export type VersionRow = { id: number; version: number; definition: CategoryDefinition; publishedAt: Date };
export type Attachment = { section: string; isRequired: boolean; visibleWhen: VisibleWhen | null };

// ---- categories ----

export async function insertCategory(slug: string, name: string, icon: string | null): Promise<number> {
  const { rows } = await pool.query<{ id: number }>(
    `INSERT INTO categories (slug, name, icon) VALUES ($1, $2, $3) RETURNING id`,
    [slug, name, icon],
  );
  return rows[0].id;
}

export async function getCategory(id: number): Promise<CategoryRow | undefined> {
  const { rows } = await pool.query<CategoryRow>(`SELECT id, slug, name, icon FROM categories WHERE id = $1`, [id]);
  return rows[0];
}

export async function updateCategoryRow(id: number, name: string, icon: string | null): Promise<number> {
  const { rowCount } = await pool.query(
    `UPDATE categories SET name = $2, icon = $3, updated_at = now() WHERE id = $1`,
    [id, name, icon],
  );
  return rowCount ?? 0;
}

export async function listCategories(): Promise<CategoryRow[]> {
  const { rows } = await pool.query<CategoryRow>(`SELECT id, slug, name, icon FROM categories ORDER BY name`);
  return rows;
}

// What a seller can pick: categories with at least one published version.
export async function listPublishedCategories(): Promise<CategoryRow[]> {
  const { rows } = await pool.query<CategoryRow>(
    `SELECT c.id, c.slug, c.name, c.icon
     FROM categories c
     WHERE EXISTS (SELECT 1 FROM category_versions v WHERE v.category_id = c.id)
     ORDER BY c.name`,
  );
  return rows;
}

// Published categories with their number of live listings, for the homepage tiles.
export async function listPublishedCategoriesWithCounts(): Promise<(CategoryRow & { listingCount: number })[]> {
  const { rows } = await pool.query<CategoryRow & { listingCount: number }>(
    `SELECT c.id, c.slug, c.name, c.icon, count(l.id) AS "listingCount"
     FROM categories c
     LEFT JOIN listings l ON l.category_id = c.id AND l.status = 'live'
     WHERE EXISTS (SELECT 1 FROM category_versions v WHERE v.category_id = c.id)
     GROUP BY c.id
     ORDER BY c.id -- creation order: a new category joins at the end
    `,
  );
  return rows;
}

export async function countListings(categoryId: number): Promise<number> {
  const { rows } = await pool.query<{ n: number }>(
    `SELECT count(*) AS n FROM listings WHERE category_id = $1`,
    [categoryId],
  );
  return rows[0].n;
}

// ---- the draft: fields attached to a category ----

export async function getAttachedFields(categoryId: number): Promise<AttachedField[]> {
  const { rows } = await pool.query<AttachedField>(
    `SELECT f.id AS "fieldId", f.key, f.type, f.label, f.help_text AS "helpText", f.options, f.config,
            f.verify_at_pickup AS "verifyAtPickup",
            cf.position, cf.section, cf.is_required AS "isRequired", cf.visible_when AS "visibleWhen"
     FROM category_fields cf
     JOIN fields f ON f.id = cf.field_id
     WHERE cf.category_id = $1
     ORDER BY cf.position, f.id`,
    [categoryId],
  );
  return rows;
}

// New fields go to the end. MAX over no rows is NULL, so the first field gets 0.
export async function insertAttachment(
  categoryId: number,
  fieldId: number,
  section: string,
  isRequired: boolean,
): Promise<void> {
  await pool.query(
    `INSERT INTO category_fields (category_id, field_id, position, section, is_required)
     SELECT $1, $2, COALESCE(MAX(position) + 1, 0), $3, $4
     FROM category_fields WHERE category_id = $1`,
    [categoryId, fieldId, section, isRequired],
  );
}

export async function getAttachment(
  categoryId: number,
  fieldId: number,
): Promise<(Attachment & { key: string; label: string }) | undefined> {
  const { rows } = await pool.query<Attachment & { key: string; label: string }>(
    `SELECT f.key, f.label, cf.section, cf.is_required AS "isRequired", cf.visible_when AS "visibleWhen"
     FROM category_fields cf
     JOIN fields f ON f.id = cf.field_id
     WHERE cf.category_id = $1 AND cf.field_id = $2`,
    [categoryId, fieldId],
  );
  return rows[0];
}

export async function updateAttachmentRow(categoryId: number, fieldId: number, a: Attachment): Promise<void> {
  await pool.query(
    `UPDATE category_fields SET section = $3, is_required = $4, visible_when = $5
     WHERE category_id = $1 AND field_id = $2`,
    [categoryId, fieldId, a.section, a.isRequired, jsonb(a.visibleWhen)],
  );
}

export async function deleteAttachment(categoryId: number, fieldId: number): Promise<void> {
  await pool.query(`DELETE FROM category_fields WHERE category_id = $1 AND field_id = $2`, [categoryId, fieldId]);
}

// Labels of the other fields in this category whose rule names `key` as
// their controller. The field itself is excluded by key, not label: two
// fields can share a label.
export async function findDependents(categoryId: number, key: string): Promise<string[]> {
  const { rows } = await pool.query<{ label: string }>(
    `SELECT f.label
     FROM category_fields cf
     JOIN fields f ON f.id = cf.field_id
     WHERE cf.category_id = $1 AND cf.visible_when ->> 'field' = $2 AND f.key <> $2
     ORDER BY cf.position`,
    [categoryId, key],
  );
  return rows.map((r) => r.label);
}

// One statement, so the new order is applied all at once or not at all.
export async function setPositions(categoryId: number, fieldIds: number[]): Promise<void> {
  await pool.query(
    `UPDATE category_fields cf
     SET position = o.ord - 1
     FROM unnest($2::bigint[]) WITH ORDINALITY AS o(field_id, ord)
     WHERE cf.category_id = $1 AND cf.field_id = o.field_id`,
    [categoryId, fieldIds],
  );
}

// ---- published versions (insert only) ----

export async function getLatestVersion(categoryId: number): Promise<VersionRow | undefined> {
  const { rows } = await pool.query<VersionRow>(
    `SELECT id, version, definition, published_at AS "publishedAt"
     FROM category_versions
     WHERE category_id = $1
     ORDER BY version DESC
     LIMIT 1`,
    [categoryId],
  );
  return rows[0];
}

// categoryName is the category's current name; the definition keeps the name
// it had when that version was published.
export async function getLatestVersionBySlug(slug: string): Promise<(VersionRow & { categoryName: string }) | undefined> {
  const { rows } = await pool.query<VersionRow & { categoryName: string }>(
    `SELECT v.id, v.version, v.definition, v.published_at AS "publishedAt", c.name AS "categoryName"
     FROM category_versions v
     JOIN categories c ON c.id = v.category_id
     WHERE c.slug = $1
     ORDER BY v.version DESC
     LIMIT 1`,
    [slug],
  );
  return rows[0];
}

export async function insertVersion(
  categoryId: number,
  definition: CategoryDefinition,
): Promise<Omit<VersionRow, "definition">> {
  const { rows } = await pool.query<Omit<VersionRow, "definition">>(
    `INSERT INTO category_versions (category_id, version, definition)
     VALUES ($1, $2, $3)
     RETURNING id, version, published_at AS "publishedAt"`,
    [categoryId, definition.version, jsonb(definition)],
  );
  return rows[0];
}
