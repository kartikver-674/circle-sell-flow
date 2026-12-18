"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { LibraryField } from "@/db/fields";
import { fieldTypes } from "@/domain/field-types";
import { adminTheme } from "../../admin-theme";
import { useAdminAction } from "../../use-admin-action";

// Pick a field from the shared library. A field already used by other
// categories keeps its key, so "ram = 8 GB" means the same thing everywhere.
export function AddFieldDialog({
  categoryId,
  library,
  section,
  onCreateNew,
}: {
  categoryId: number;
  library: LibraryField[]; // fields not yet in this category
  section: string; // new fields join the last section; the admin can change it
  onCreateNew: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const { run, pending, error } = useAdminAction();

  const q = query.trim().toLowerCase();
  const matches = library.filter((f) => !q || f.label.toLowerCase().includes(q) || f.key.includes(q));

  async function add(fieldId: number) {
    const result = await run("POST", `/api/admin/categories/${categoryId}/fields`, { fieldId, section });
    if (result.ok) setOpen(false);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setQuery("");
      }}
    >
      <DialogTrigger asChild>
        <Button id="add-field" variant="outline" className="h-9 gap-1.5 bg-card px-3 font-medium">
          <Plus aria-hidden />
          Add field
        </Button>
      </DialogTrigger>
      <DialogContent className={`${adminTheme} flex max-h-[85dvh] flex-col`}>
        <DialogHeader>
          <DialogTitle>Add a field</DialogTitle>
          <DialogDescription>
            Fields are shared: the same field can be used by several categories. It joins the &ldquo;{section}&rdquo;
            section at the end of the list.
          </DialogDescription>
        </DialogHeader>
        <Input
          className="h-9 shrink-0"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search fields"
          aria-label="Search fields"
        />
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <ul className="-mx-2 flex min-h-0 flex-col overflow-y-auto">
          {matches.length === 0 && (
            <li className="p-4 text-center text-sm text-muted-foreground">
              {library.length === 0 ? "Every field in the library is already in this category." : "No field matches."}
            </li>
          )}
          {matches.map((field) => (
            <li key={field.id} className="flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-muted">
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="font-medium">{field.label}</span>
                <span className="text-sm text-muted-foreground">
                  {fieldTypes[field.type]?.label ?? field.type} ·{" "}
                  {field.usedIn.length ? `Used in ${field.usedIn.join(", ")}` : "Not used yet"}
                </span>
              </div>
              <Button
                variant="outline"
                className="h-8"
                disabled={pending}
                aria-label={`Add ${field.label}`}
                onClick={() => add(field.id)}
              >
                Add
              </Button>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-4">
          <span className="text-sm text-muted-foreground">Not in the library?</span>
          <Button
            variant="outline"
            className="h-9"
            onClick={() => {
              setOpen(false);
              setQuery("");
              onCreateNew();
            }}
          >
            <Plus aria-hidden />
            Create a new field
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
