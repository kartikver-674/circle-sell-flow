"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Errors = { name?: string; icon?: string; form?: string };

// Creates a draft category and opens its builder. Sellers see it only after
// it is published.
export function NewCategoryForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [icon, setIcon] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setErrors({});
    try {
      const response = await fetch("/api/admin/categories", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, icon }),
      });
      if (response.ok) {
        const { id } = await response.json();
        router.push(`/admin/categories/${id}`); // next: add its fields
        return;
      }
      const { error } = await response.json();
      setErrors(error.fields ?? { form: error.message });
    } catch {
      setErrors({ form: "Could not reach the server. Check your connection and try again." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4 rounded-xl border bg-card p-4">
      <h2>New category</h2>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <div className="flex flex-1 flex-col gap-2">
          <Label htmlFor="category-name">Name</Label>
          <Input
            id="category-name"
            className="h-11 md:h-9"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Camera"
            maxLength={60}
            aria-invalid={Boolean(errors.name) || undefined}
            aria-describedby={errors.name ? "category-name-error" : undefined}
          />
          {errors.name && (
            <p id="category-name-error" className="text-sm text-destructive">
              {errors.name}
            </p>
          )}
        </div>
        <div className="flex flex-col gap-2 sm:w-28">
          <Label htmlFor="category-icon">
            Icon <span className="font-normal text-muted-foreground">(optional)</span>
          </Label>
          <Input
            id="category-icon"
            className="h-11 md:h-9"
            value={icon}
            onChange={(e) => setIcon(e.target.value)}
            placeholder="📷"
            maxLength={16}
            aria-invalid={Boolean(errors.icon) || undefined}
            aria-describedby={errors.icon ? "category-icon-error" : undefined}
          />
          {errors.icon && (
            <p id="category-icon-error" className="text-sm text-destructive">
              {errors.icon}
            </p>
          )}
        </div>
        <div className="flex flex-col gap-2">
          {/* an empty line the height of a label, so the button lines up with the inputs */}
          <span aria-hidden className="hidden h-3.5 sm:block" />
          <Button type="submit" disabled={saving} className="h-11 md:h-9">
            {saving ? "Creating…" : "Create"}
          </Button>
        </div>
      </div>
      {errors.form && <p className="text-sm text-destructive">{errors.form}</p>}
    </form>
  );
}
