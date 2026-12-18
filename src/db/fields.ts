// SQL for the field library. Every value is a parameter; no string building.

import type { FieldInput } from "@/domain/field-input";
import { jsonb, pool } from ".";

export type FieldRow = FieldInput & { id: number };

const FIELD_COLUMNS = `id, key, type, label, help_text AS "helpText", options, config,
  verify_at_pickup AS "verifyAtPickup"`;

export async function insertField(field: FieldInput): Promise<number> {
  const { rows } = await pool.query<{ id: number }>(
    `INSERT INTO fields (key, type, label, help_text, options, config, verify_at_pickup)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING id`,
    [field.key, field.type, field.label, field.helpText, jsonb(field.options), jsonb(field.config), field.verifyAtPickup],
  );
  return rows[0].id;
}

export async function getField(id: number): Promise<FieldRow | undefined> {
  const { rows } = await pool.query<FieldRow>(`SELECT ${FIELD_COLUMNS} FROM fields WHERE id = $1`, [id]);
  return rows[0];
}

// key and type are never updated: old listings depend on them meaning the same thing.
export async function updateFieldRow(id: number, field: FieldInput): Promise<void> {
  await pool.query(
    `UPDATE fields
     SET label = $2, help_text = $3, options = $4, config = $5, verify_at_pickup = $6, updated_at = now()
     WHERE id = $1`,
    [id, field.label, field.helpText, jsonb(field.options), jsonb(field.config), field.verifyAtPickup],
  );
}
