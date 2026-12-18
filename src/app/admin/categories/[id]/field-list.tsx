"use client";

import { ArrowDown, ArrowUp, Eye, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { fieldInputs } from "@/components/form/field-inputs";
import { Switch } from "@/components/ui/switch";
import { describeRule, type AttachedField } from "@/domain/definition";
import { fieldTypes } from "@/domain/field-types";
import type { LibraryField } from "@/db/fields";
import { useAdminAction } from "../../use-admin-action";
import { AddFieldDialog } from "./add-field-dialog";
import { FieldDialog, type DialogMode } from "./field-dialog";

// The category's draft: its fields in order, grouped by section. Every change
// is saved straight away and the page re-reads from the server; nothing
// reaches sellers until the category is published.
export function FieldList({
  categoryId,
  categoryName,
  fields,
  library,
}: {
  categoryId: number;
  categoryName: string;
  fields: AttachedField[];
  library: LibraryField[];
}) {
  const { run, pending, error } = useAdminAction();
  const [dialog, setDialog] = useState<DialogMode | null>(null);
  // The dialog is opened from the list, not by a Radix trigger, so remember
  // what opened it and give focus back there when it closes.
  const [opener, setOpener] = useState<HTMLElement | null>(null);
  const openDialog = (mode: DialogMode) => {
    setOpener(document.activeElement as HTMLElement | null);
    setDialog(mode);
  };
  const returnFocus = () => {
    const target = opener?.isConnected ? opener : document.getElementById("add-field");
    target?.focus();
  };
  const lastSection = fields.at(-1)?.section ?? "Details";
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
    <section className="flex flex-col gap-3.5" aria-labelledby="fields-heading">
      {error && (
        <p role="alert" className="rounded-[12px] border border-destructive/30 bg-error-bg px-3.5 py-2.5 text-[13px] text-destructive">
          {error}
        </p>
      )}

      <div className="overflow-hidden rounded-[12px] border bg-card">
        <div className="flex items-center gap-2.5 border-b px-3.5 py-3">
          <h2 id="fields-heading" className="text-[14.5px]">
            Fields
          </h2>
          <span className="rounded-full bg-band px-2 font-mono text-xs text-text-2">{fields.length}</span>
          <span className="flex-1" />
          <AddFieldDialog
            categoryId={categoryId}
            library={library.filter((l) => !fields.some((f) => f.fieldId === l.id))}
            section={lastSection}
            onCreateNew={() => openDialog({ kind: "create" })}
          />
        </div>

        {fields.length === 0 ? (
          <p className="p-8 text-center text-muted-foreground">No fields yet. Add the first one from the library.</p>
        ) : (
          groups.map((group, g) => (
            <div key={`${group.title}-${g}`}>
              <h3 className="bg-band px-3.5 py-[7px] text-[12.5px] font-semibold tracking-[0.06em] text-text-2 uppercase">
                {group.title}
              </h3>
              <ul>
                {group.items.map(({ field, index }) => {
                  const Glyph = fieldInputs[field.type]?.icon;
                  return (
                    <li key={field.fieldId} className="flex flex-wrap items-center gap-3 border-t border-divider px-3.5 py-2.5 sm:flex-nowrap">
                      <span className="flex size-[34px] shrink-0 items-center justify-center rounded-lg bg-band text-text-2" aria-hidden>
                        {Glyph && <Glyph className="size-4" strokeWidth={1.8} />}
                      </span>
                      <div className="flex min-w-0 flex-1 flex-col">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            className="text-left font-semibold underline-offset-4 hover:underline"
                            onClick={() => openDialog({ kind: "edit", field })}
                          >
                            {field.label}
                          </button>
                          {field.verifyAtPickup && (
                            <span className="rounded-full bg-band px-[7px] text-xs text-text-2">Checked at pickup</span>
                          )}
                        </div>
                        <span className="text-xs text-muted-foreground">
                          {fieldTypes[field.type]?.label ?? field.type} · <span className="font-mono">{field.key}</span>
                        </span>
                        {field.visibleWhen && (
                          <span className="mt-1.5 inline-flex items-center gap-1.5 self-start rounded-full bg-success-tint px-[9px] py-0.5 text-xs text-success-ink">
                            <Eye className="size-3" aria-hidden />
                            {describeRule(field.visibleWhen, fields)}
                          </span>
                        )}
                      </div>
                      <label className="flex h-9 cursor-pointer items-center gap-2 text-[13px] text-text-2">
                        <Switch
                          checked={field.isRequired}
                          disabled={pending}
                          onCheckedChange={(isRequired) => run("PATCH", `${base}/fields/${field.fieldId}`, { isRequired })}
                        />
                        Required
                      </label>
                      <span className="flex gap-0.5">
                        <IconButton label={`Move ${field.label} up`} disabled={pending || index === 0} onClick={() => move(index, -1)}>
                          <ArrowUp />
                        </IconButton>
                        <IconButton
                          label={`Move ${field.label} down`}
                          disabled={pending || index === fields.length - 1}
                          onClick={() => move(index, 1)}
                        >
                          <ArrowDown />
                        </IconButton>
                        <IconButton label={`Edit ${field.label}`} onClick={() => openDialog({ kind: "edit", field })}>
                          <Pencil />
                        </IconButton>
                        <IconButton
                          label={`Remove ${field.label}`}
                          disabled={pending}
                          danger
                          onClick={() => run("DELETE", `${base}/fields/${field.fieldId}`)}
                        >
                          <Trash2 />
                        </IconButton>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))
        )}
      </div>
      <FieldDialog
        mode={dialog}
        onClose={() => setDialog(null)}
        returnFocus={returnFocus}
        categoryId={categoryId}
        categoryName={categoryName}
        fields={fields}
        library={library}
        defaultSection={lastSection}
      />
    </section>
  );
}

// The admin's 36px icon buttons.
function IconButton({
  label,
  disabled,
  danger,
  onClick,
  children,
}: {
  label: string;
  disabled?: boolean;
  danger?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={`size-9 rounded-lg text-text-2 hover:bg-band [&_svg:not([class*='size-'])]:size-4 ${danger ? "text-destructive hover:text-destructive" : ""}`}
    >
      {children}
    </Button>
  );
}
