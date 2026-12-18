"use client";

import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { describeRule, type AttachedField } from "@/domain/definition";
import { fieldTypes } from "@/domain/field-types";
import type { LibraryField } from "@/db/fields";
import { useAdminAction } from "../../use-admin-action";
import { AddFieldDialog } from "./add-field-dialog";

// The category's draft: its fields in order, grouped by section. Every change
// is saved straight away and the page re-reads from the server; nothing
// reaches sellers until the category is published.
export function FieldList({
  categoryId,
  fields,
  library,
}: {
  categoryId: number;
  fields: AttachedField[];
  library: LibraryField[];
}) {
  const { run, pending, error } = useAdminAction();
  const base = `/api/admin/categories/${categoryId}`;

  function move(index: number, by: -1 | 1) {
    const ids = fields.map((f) => f.fieldId);
    [ids[index], ids[index + by]] = [ids[index + by], ids[index]];
    run("PUT", `${base}/field-order`, { fieldIds: ids });
  }

  // Neighbouring fields with the same section share a heading, as on the seller's form.
  const groups: { title: string; items: { field: AttachedField; index: number }[] }[] = [];
  fields.forEach((field, index) => {
    const last = groups.at(-1);
    if (last?.title === field.section) last.items.push({ field, index });
    else groups.push({ title: field.section, items: [{ field, index }] });
  });

  return (
    <section className="flex flex-col gap-4" aria-labelledby="fields-heading">
      <div className="flex items-center justify-between gap-3">
        <h2 id="fields-heading">Fields</h2>
        <AddFieldDialog
          categoryId={categoryId}
          library={library.filter((l) => !fields.some((f) => f.fieldId === l.id))}
          section={fields.at(-1)?.section ?? "Details"}
        />
      </div>

      {error && (
        <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </p>
      )}

      {fields.length === 0 ? (
        <p className="rounded-xl border border-dashed p-8 text-center text-muted-foreground">
          No fields yet. Add the first one from the library.
        </p>
      ) : (
        groups.map((group, g) => (
          <div key={`${group.title}-${g}`} className="flex flex-col gap-2">
            <h3 className="text-sm text-muted-foreground">{group.title}</h3>
            <ul className="flex flex-col divide-y overflow-hidden rounded-xl border bg-card">
              {group.items.map(({ field, index }) => (
                <li key={field.fieldId} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="font-medium">{field.label}</span>
                    <span className="text-sm text-muted-foreground">
                      {fieldTypes[field.type]?.label ?? field.type} · <code className="text-xs">{field.key}</code>
                    </span>
                    {field.visibleWhen && (
                      <span className="text-sm text-accent-foreground">{describeRule(field.visibleWhen, fields)}</span>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    <label className="mr-2 flex h-11 cursor-pointer items-center gap-2 text-sm md:h-8">
                      <Switch
                        checked={field.isRequired}
                        disabled={pending}
                        onCheckedChange={(isRequired) => run("PATCH", `${base}/fields/${field.fieldId}`, { isRequired })}
                      />
                      Required
                    </label>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-11 md:size-8"
                      aria-label={`Move ${field.label} up`}
                      disabled={pending || index === 0}
                      onClick={() => move(index, -1)}
                    >
                      <ArrowUp />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-11 md:size-8"
                      aria-label={`Move ${field.label} down`}
                      disabled={pending || index === fields.length - 1}
                      onClick={() => move(index, 1)}
                    >
                      <ArrowDown />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-11 text-destructive hover:text-destructive md:size-8"
                      aria-label={`Remove ${field.label}`}
                      disabled={pending}
                      onClick={() => run("DELETE", `${base}/fields/${field.fieldId}`)}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ))
      )}
    </section>
  );
}
