// The field library: create and edit reusable field definitions.

import { validateFieldInput, type FieldInput } from "@/domain/field-input";
import { isPgError, UNIQUE_VIOLATION } from "@/db";
import { getField, insertField, listFieldsWithUsage, updateFieldRow, type LibraryField } from "@/db/fields";
import { invalid, ServiceError } from "./errors";

function validate(input: unknown): FieldInput {
  const result = validateFieldInput(input);
  if (!result.ok) throw invalid(result.errors);
  return result.value;
}

export async function createField(input: unknown): Promise<{ id: number }> {
  const field = validate(input);
  try {
    return { id: await insertField(field) };
  } catch (error) {
    if (isPgError(error, UNIQUE_VIOLATION)) {
      throw new ServiceError("CONFLICT", `A field with the key "${field.key}" already exists.`, {
        fields: { key: "Another field already uses this key" },
      });
    }
    throw error;
  }
}

// Edits apply to drafts only: no category changes for sellers until it is
// published again. key and type are locked so stored answers keep their meaning.
export async function updateField(id: number, input: unknown): Promise<void> {
  const existing = await getField(id);
  if (!existing) throw new ServiceError("NOT_FOUND", "That field does not exist.");

  const field = validate(input);
  const locked: Record<string, string> = {};
  if (field.key !== existing.key) locked.key = "The key cannot change after the field is created";
  if (field.type !== existing.type) {
    locked.type = "The type cannot change after the field is created. Create a new field instead";
  }
  if (Object.keys(locked).length > 0) throw invalid(locked);

  await updateFieldRow(id, field);
}

export async function listLibrary(): Promise<LibraryField[]> {
  return listFieldsWithUsage();
}
