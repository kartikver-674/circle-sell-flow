// A listing's category-specific details, for the product page and the review
// step. It walks the fields of the definition the listing was validated
// against, so an admin's later changes never alter how an existing listing
// reads. A field with no stored value (hidden, or left empty) has no row.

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
    <div className="flex flex-col gap-6">
      {sections.map((section, i) => (
        <div key={`${section.title}-${i}`} className="flex flex-col gap-2">
          <h3 className="text-sm text-muted-foreground">{section.title}</h3>
          <dl className="divide-y overflow-hidden rounded-xl border bg-card">
            {section.fields.map((field) => (
              <div key={field.key} className="flex items-start justify-between gap-4 px-4 py-3">
                <dt className="text-muted-foreground">{field.label}</dt>
                <dd className="flex flex-col items-end text-right font-medium">
                  {fieldTypes[field.type]?.format(attributes[field.key], field) ?? String(attributes[field.key])}
                  {field.verifyAtPickup && (
                    <span className="text-xs font-normal text-muted-foreground">To be checked at pickup</span>
                  )}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      ))}
    </div>
  );
}
