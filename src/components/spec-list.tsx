// A listing's category-specific details, for the product page and the review
// step. It walks the fields of the definition the listing was validated
// against, so an admin's later changes never alter how an existing listing
// reads. A field with no stored value (hidden, or left empty) has no row.

import { ShieldCheck } from "lucide-react";
import { fieldTypes } from "@/domain/field-types";
import type { Attributes } from "@/domain/listing";
import type { CategoryDefinition, FieldDefinition } from "@/domain/types";

export function SpecList({ definition, attributes }: { definition: CategoryDefinition; attributes: Attributes }) {
  const sections: { title: string; fields: FieldDefinition[] }[] = [];
  for (const field of definition.fields) {
    if (attributes[field.key] === undefined) continue;
    const last = sections.at(-1);
    if (last?.title === field.section) last.fields.push(field);
    else sections.push({ title: field.section, fields: [field] });
  }
  if (sections.length === 0) return <p className="text-sm text-muted-foreground">No details given.</p>;

  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(300px,100%),1fr))] gap-4">
      {sections.map((section, i) => (
        <div key={`${section.title}-${i}`} className="rounded-[20px] bg-card px-5 pt-2 pb-3">
          <h3 className="mt-3 mb-1 text-[13px] font-semibold tracking-[0.04em] text-muted-foreground uppercase">
            {section.title}
          </h3>
          <dl>
            {section.fields.map((field) => (
              <div key={field.key} className="flex items-center justify-between gap-3 border-t border-[#efece4] py-[11px]">
                <dt className="text-[15px] text-muted-foreground">{field.label}</dt>
                <dd className="inline-flex items-center gap-1.5 text-right text-[15px] font-semibold">
                  {field.verifyAtPickup && (
                    <ShieldCheck className="size-[15px] shrink-0 text-primary" strokeWidth={2.2} role="img" aria-label="Checked at pickup" />
                  )}
                  {fieldTypes[field.type]?.format(attributes[field.key], field) ?? String(attributes[field.key])}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      ))}
    </div>
  );
}
