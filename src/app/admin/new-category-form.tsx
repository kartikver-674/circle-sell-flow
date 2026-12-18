"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { control } from "@/components/form/field-inputs";
import { CATEGORY_ICON_NAMES, CategoryIcon } from "@/components/category-icon";
import { cn } from "@/lib/utils";

type Errors = { name?: string; icon?: string; form?: string };

// Creates a draft category and opens its builder. Sellers see it only after
// it is published. The icon is one of a fixed set; its name is what is stored.
export function NewCategoryForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [icon, setIcon] = useState("package");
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
    <form onSubmit={submit} noValidate className="flex flex-col gap-4 rounded-[12px] border bg-card p-4">
      <h2>New category</h2>
      <div className="flex flex-col gap-4 md:flex-row md:items-start">
        <div className="flex flex-1 flex-col gap-1.5">
          <label htmlFor="category-name" className="text-[13px] font-medium text-text-2">
            Name
          </label>
          <input
            id="category-name"
            className={control}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Camera"
            maxLength={60}
            aria-invalid={Boolean(errors.name) || undefined}
            aria-describedby={errors.name ? "category-name-error" : undefined}
          />
          {errors.name && (
            <p id="category-name-error" className="text-[13px] text-destructive">
              {errors.name}
            </p>
          )}
        </div>
        <fieldset className="flex flex-col gap-1.5" aria-describedby={errors.icon ? "category-icon-error" : undefined}>
          <legend className="mb-1.5 text-[13px] font-medium text-text-2">Icon</legend>
          <div className="flex flex-wrap gap-1">
            {CATEGORY_ICON_NAMES.map((iconName) => (
              <label
                key={iconName}
                title={iconName}
                className={cn(
                  "relative flex size-9 cursor-pointer items-center justify-center rounded-lg border text-text-2 transition-colors hover:bg-band",
                  "has-[:checked]:border-primary has-[:checked]:bg-accent has-[:checked]:text-primary has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/30",
                )}
              >
                <input
                  type="radio"
                  name="category-icon"
                  value={iconName}
                  checked={icon === iconName}
                  onChange={() => setIcon(iconName)}
                  aria-label={iconName}
                  className="absolute inset-0 size-full cursor-pointer appearance-none opacity-0"
                />
                <CategoryIcon name={iconName} className="size-[18px]" strokeWidth={1.8} />
              </label>
            ))}
          </div>
          {errors.icon && (
            <p id="category-icon-error" className="text-[13px] text-destructive">
              {errors.icon}
            </p>
          )}
        </fieldset>
        <div className="flex flex-col gap-1.5">
          {/* an empty line the height of a label, so the button lines up with the name box */}
          <span aria-hidden className="hidden h-[19.5px] md:block" />
          <Button type="submit" disabled={saving} className="h-9 gap-1.5 px-4 font-semibold">
            <Plus className="size-4" aria-hidden />
            {saving ? "Creating…" : "Create"}
          </Button>
        </div>
      </div>
      {errors.form && <p className="text-[13px] text-destructive">{errors.form}</p>}
    </form>
  );
}
