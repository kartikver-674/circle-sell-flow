"use client";

// One dialog to create a field or edit one, in two parts:
//   In this category: section, required, and the rule that shows it.
//   The field itself: generated from the field-type registry, so a new type
//   brings its own settings, options editor and default-value input here.

import { ArrowDown, ArrowUp, Plus, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { fieldInputs, toFormValue } from "@/components/form/field-inputs";
import type { AttachedField } from "@/domain/definition";
import { fieldKeyFrom, optionValueFrom } from "@/domain/field-input";
import { FIELD_TYPES, fieldTypes, type FieldType, type SettingKey } from "@/domain/field-types";
import type { FieldConfig, FieldDefinition, Option, VisibleWhen } from "@/domain/types";
import type { LibraryField } from "@/db/fields";
import { useAdminAction } from "../../use-admin-action";

export type DialogMode = { kind: "create" } | { kind: "edit"; field: AttachedField };

// How the admin edits each setting. Typed by SettingKey, so a new setting in
// the registry does not compile until it has an entry here.
const SETTINGS: Record<SettingKey, { label: string; kind: "text" | "number" | "boolean" }> = {
  placeholder: { label: "Placeholder", kind: "text" },
  minLength: { label: "Minimum length", kind: "number" },
  maxLength: { label: "Maximum length", kind: "number" },
  min: { label: "Minimum", kind: "number" },
  max: { label: "Maximum", kind: "number" },
  integer: { label: "Whole numbers only", kind: "boolean" },
  unit: { label: "Unit (e.g. cm, %)", kind: "text" },
};

type DraftOption = { label: string; value: string; saved: boolean }; // saved values never change
type Draft = {
  key: string;
  keyEdited: boolean;
  type: FieldType;
  label: string;
  helpText: string;
  options: DraftOption[];
  settings: Partial<Record<SettingKey, string | boolean>>;
  defaultValue: unknown;
  verifyAtPickup: boolean;
  section: string;
  isRequired: boolean;
  rule: { field: string; value: string } | null; // value: option value, or "true"/"false"
};

type Errors = Record<string, string>;

function draftFrom(mode: DialogMode, section: string): Draft {
  if (mode.kind === "create") {
    return {
      key: "",
      keyEdited: false,
      type: "text",
      label: "",
      helpText: "",
      options: [],
      settings: {},
      defaultValue: undefined,
      verifyAtPickup: false,
      section,
      isRequired: false,
      rule: null,
    };
  }
  const f = mode.field;
  const settings: Draft["settings"] = {};
  for (const key of Object.keys(SETTINGS) as SettingKey[]) {
    const value = f.config[key];
    if (value !== undefined) settings[key] = typeof value === "boolean" ? value : String(value);
  }
  return {
    key: f.key,
    keyEdited: true,
    type: f.type,
    label: f.label,
    helpText: f.helpText ?? "",
    options: (f.options ?? []).map((o) => ({ ...o, saved: true })),
    settings,
    defaultValue: f.config.defaultValue,
    verifyAtPickup: f.verifyAtPickup,
    section: f.section,
    isRequired: f.isRequired,
    rule: f.visibleWhen ? { field: f.visibleWhen.field, value: String(f.visibleWhen.value) } : null,
  };
}

function optionsOf(draft: Draft): Option[] {
  return draft.options.map((o) => ({ label: o.label.trim(), value: o.saved ? o.value : optionValueFrom(o.label) }));
}

function answered(value: unknown): boolean {
  return value !== undefined && value !== null && value !== "" && !(Array.isArray(value) && value.length === 0);
}

// The field as the API expects it, or the errors the admin must fix first.
function fieldPayload(draft: Draft): { ok: true; body: object } | { ok: false; errors: Errors } {
  const spec = fieldTypes[draft.type];
  const config: FieldConfig = {};
  const errors: Errors = {};
  for (const key of spec.settings) {
    const raw = draft.settings[key];
    const kind = SETTINGS[key].kind;
    if (kind === "boolean") {
      if (raw === true) (config as Record<string, unknown>)[key] = true;
    } else if (typeof raw === "string" && raw.trim() !== "") {
      if (kind === "text") (config as Record<string, unknown>)[key] = raw.trim();
      else {
        const n = toFormValue(raw);
        if (typeof n === "number") (config as Record<string, unknown>)[key] = n;
        else errors[`config.${key}`] = "Enter a number";
      }
    }
  }
  if (answered(draft.defaultValue)) config.defaultValue = draft.defaultValue as FieldConfig["defaultValue"];
  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    body: {
      key: draft.key.trim(),
      type: draft.type,
      label: draft.label,
      helpText: draft.helpText.trim() || null,
      options: spec.hasOptions ? optionsOf(draft) : null,
      config,
      verifyAtPickup: draft.verifyAtPickup,
    },
  };
}

type RuleChoices = { controllers: AttachedField[]; current: AttachedField | undefined; values: Option[] };

// The fields that may control the one at `index` (Yes / No, Dropdown and
// Single choice fields above it), the one the rule names, and its answers.
function ruleChoices(fields: AttachedField[], index: number, rule: Draft["rule"]): RuleChoices {
  const controllers = fields.filter((f, i) => i < index && fieldTypes[f.type]?.canControl);
  const current = rule ? fields.find((f) => f.key === rule.field) : undefined;
  if (current && !controllers.includes(current)) controllers.push(current); // keep a stale choice visible; publish checks flag it
  const values: Option[] = !current
    ? []
    : current.type === "boolean"
      ? [
          { value: "true", label: "Yes" },
          { value: "false", label: "No" },
        ]
      : (current.options ?? []);
  return { controllers, current, values };
}

export function FieldDialog({
  mode,
  onClose,
  returnFocus,
  categoryId,
  categoryName,
  fields,
  library,
  defaultSection,
}: {
  mode: DialogMode | null; // null: closed
  onClose: () => void;
  returnFocus: () => void;
  categoryId: number;
  categoryName: string;
  fields: AttachedField[];
  library: LibraryField[];
  defaultSection: string;
}) {
  return (
    <Dialog open={mode !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl"
        // Start on Label, the first thing an admin types, rather than the first input (Section).
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          document.getElementById("f-label")?.focus();
        }}
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          returnFocus();
        }}
      >
        {mode && (
          <FieldForm
            key={mode.kind === "edit" ? mode.field.fieldId : "new"}
            mode={mode}
            onDone={onClose}
            categoryId={categoryId}
            categoryName={categoryName}
            fields={fields}
            library={library}
            defaultSection={defaultSection}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function FieldForm({
  mode,
  onDone,
  categoryId,
  categoryName,
  fields,
  library,
  defaultSection,
}: {
  mode: DialogMode;
  onDone: () => void;
  categoryId: number;
  categoryName: string;
  fields: AttachedField[];
  library: LibraryField[];
  defaultSection: string;
}) {
  const [draft, setDraft] = useState(() => draftFrom(mode, defaultSection));
  const [errors, setErrors] = useState<Errors>({});
  const { run, pending } = useAdminAction();
  const editing = mode.kind === "edit";
  const spec = fieldTypes[draft.type];
  const set = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));

  // A new field goes to the end, so every attached field is above it.
  const index = editing ? fields.findIndex((f) => f.fieldId === mode.field.fieldId) : fields.length;
  const choices = ruleChoices(fields, index, draft.rule);
  const current = choices.current;

  const usedElsewhere = editing
    ? (library.find((l) => l.id === mode.field.fieldId)?.usedIn ?? []).filter((name) => name !== categoryName)
    : [];
  const sections = [...new Set(fields.map((f) => f.section))];

  async function save() {
    const built = fieldPayload(draft);
    const ruleErrors: Errors = {};
    if (draft.rule && !draft.rule.value) ruleErrors["visibleWhen.value"] = "Choose the answer that shows this field";
    if (!built.ok || Object.keys(ruleErrors).length) {
      setErrors({ ...(built.ok ? {} : built.errors), ...ruleErrors });
      return;
    }
    setErrors({});
    const visibleWhen: VisibleWhen | null =
      draft.rule && current
        ? { field: draft.rule.field, op: "eq", value: current.type === "boolean" ? draft.rule.value === "true" : draft.rule.value }
        : null;
    const base = `/api/admin/categories/${categoryId}/fields`;
    const fail = (error: { message: string; fields?: Errors }) => setErrors(error.fields ?? { form: error.message });

    if (mode.kind === "edit") {
      const id = mode.field.fieldId;
      const saved = await run("PATCH", `/api/admin/fields/${id}`, built.body);
      if (!saved.ok) return fail(saved.error);
      const placed = await run("PATCH", `${base}/${id}`, { section: draft.section, isRequired: draft.isRequired, visibleWhen });
      if (!placed.ok) return fail(placed.error);
    } else {
      // Create the field, add it to this category, then set its rule.
      const created = await run<{ id: number }>("POST", "/api/admin/fields", built.body);
      if (!created.ok) return fail(created.error);
      const id = created.data.id;
      const added = await run("POST", base, { fieldId: id, section: draft.section, isRequired: draft.isRequired });
      if (!added.ok) return fail({ message: `The field was created but not added to ${categoryName}: ${added.error.message}` });
      if (visibleWhen) {
        const ruled = await run("PATCH", `${base}/${id}`, { visibleWhen });
        if (!ruled.ok) return fail({ message: `The field was added, but its rule was not saved: ${ruled.error.message}` });
      }
    }
    onDone();
  }

  // The default value uses the seller's own input for this type.
  const preview: FieldDefinition = {
    key: "default",
    type: draft.type,
    label: "Default value",
    section: "",
    required: false,
    config: { unit: typeof draft.settings.unit === "string" ? draft.settings.unit : undefined },
    options: optionsOf(draft).filter((o) => o.label),
  };
  const { Input: DefaultInput, group } = fieldInputs[draft.type];

  return (
    <form
      noValidate
      className="flex flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <DialogHeader>
        <DialogTitle>{editing ? `Edit “${mode.field.label}”` : "New field"}</DialogTitle>
        <DialogDescription>Changes are saved to the draft. Sellers see them after you publish.</DialogDescription>
      </DialogHeader>

      <RuleEditor
        categoryName={categoryName}
        draft={draft}
        set={set}
        errors={errors}
        sections={sections}
        choices={choices}
      />

      {/* ---- part 2: the field itself ---- */}
      <fieldset className="flex flex-col gap-4 rounded-xl border p-4">
        <legend className="px-1 text-sm font-semibold">The field</legend>
        {usedElsewhere.length > 0 && (
          <p className="rounded-lg bg-accent p-3 text-sm text-accent-foreground">
            This field is also used in {usedElsewhere.join(", ")}. Changes here apply there too, once each is published.
          </p>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Row id="f-label" label="Label" error={errors.label}>
            <Input
              id="f-label"
              className="h-11 md:h-9"
              value={draft.label}
              maxLength={60}
              onChange={(e) =>
                set(draft.keyEdited ? { label: e.target.value } : { label: e.target.value, key: fieldKeyFrom(e.target.value) })
              }
              {...invalidProps("f-label", errors.label)}
            />
          </Row>
          <Row id="f-type" label="Type" error={errors.type}>
            <select
              id="f-type"
              className={nativeSelect}
              value={draft.type}
              disabled={editing}
              onChange={(e) => set({ type: e.target.value as FieldType, defaultValue: undefined })}
            >
              {FIELD_TYPES.map((t) => (
                <option key={t} value={t}>
                  {fieldTypes[t].label}
                </option>
              ))}
            </select>
          </Row>
          <Row
            id="f-key"
            label="Key"
            error={errors.key}
            hint={editing ? "Answers are stored under this key, so it cannot change." : "Answers are stored under this key. It cannot change after saving."}
          >
            <Input
              id="f-key"
              className="h-11 font-mono md:h-9"
              value={draft.key}
              readOnly={editing}
              onChange={(e) => set({ key: e.target.value, keyEdited: true })}
              {...invalidProps("f-key", errors.key, "f-key-hint")}
            />
          </Row>
          <Row id="f-help" label="Help text" optional error={errors.helpText}>
            <Input
              id="f-help"
              className="h-11 md:h-9"
              value={draft.helpText}
              maxLength={200}
              onChange={(e) => set({ helpText: e.target.value })}
              {...invalidProps("f-help", errors.helpText)}
            />
          </Row>
        </div>

        <SettingsFields
          keys={spec.settings}
          values={draft.settings}
          onChange={(settings) => set({ settings })}
          errors={errors}
        />

        {spec.hasOptions && (
          <OptionsEditor
            options={draft.options}
            onChange={(options) => set({ options })}
            error={Object.entries(errors).find(([k]) => k === "options" || k.startsWith("options."))?.[1]}
          />
        )}

        <fieldset className="flex flex-col gap-2" aria-describedby={errors["config.defaultValue"] ? "f-default-error" : undefined}>
          <legend className="mb-2 flex items-center gap-2 text-sm font-medium">
            Default value <span className="font-normal text-muted-foreground">(optional)</span>
          </legend>
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <DefaultInput
                field={preview}
                id="f-default"
                name="defaultValue"
                value={draft.defaultValue}
                onChange={(defaultValue) => set({ defaultValue })}
                onBlur={() => {}}
                inputRef={() => {}}
                invalid={Boolean(errors["config.defaultValue"])}
                describedBy={errors["config.defaultValue"] ? "f-default-error" : undefined}
              />
            </div>
            {group && answered(draft.defaultValue) && (
              <Button type="button" variant="ghost" className="h-11 md:h-9" onClick={() => set({ defaultValue: undefined })}>
                Clear
              </Button>
            )}
          </div>
          {errors["config.defaultValue"] && (
            <p id="f-default-error" className="text-sm text-destructive">
              {errors["config.defaultValue"]}
            </p>
          )}
        </fieldset>

        <label className="flex items-start gap-3 text-sm">
          <Switch
            className="mt-0.5"
            checked={draft.verifyAtPickup}
            onCheckedChange={(verifyAtPickup) => set({ verifyAtPickup })}
          />
          <span className="flex flex-col gap-0.5">
            <span className="font-medium">Checked at pickup</span>
            <span className="text-muted-foreground">Marks what the seller declares here as something to verify.</span>
          </span>
        </label>
      </fieldset>

      {errors.form && (
        <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
          {errors.form}
        </p>
      )}
      {Object.keys(errors).length > 0 && !errors.form && (
        <p role="alert" className="text-sm text-destructive">
          Some fields need attention.
        </p>
      )}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" className="h-11 md:h-9" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" className="h-11 md:h-9" disabled={pending}>
          {pending ? "Saving…" : editing ? "Save" : "Create field"}
        </Button>
      </div>
    </form>
  );
}

// Part 1: how the field sits in this category. Section, required, and the
// rule that shows it.
function RuleEditor({
  categoryName,
  draft,
  set,
  errors,
  sections,
  choices,
}: {
  categoryName: string;
  draft: Draft;
  set: (patch: Partial<Draft>) => void;
  errors: Errors;
  sections: string[];
  choices: RuleChoices;
}) {
  return (
    <fieldset className="flex flex-col gap-4 rounded-xl border p-4">
      <legend className="px-1 text-sm font-semibold">In {categoryName}</legend>
      <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
        <Row id="f-section" label="Section" error={errors.section}>
          <Input
            id="f-section"
            list="f-sections"
            className="h-11 md:h-9"
            value={draft.section}
            onChange={(e) => set({ section: e.target.value })}
            {...invalidProps("f-section", errors.section)}
          />
          <datalist id="f-sections">
            {sections.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        </Row>
        <label className="flex h-11 items-center gap-2 text-sm md:h-9">
          <Switch checked={draft.isRequired} onCheckedChange={(isRequired) => set({ isRequired })} />
          Required
        </label>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Row id="f-rule-field" label="Show this field" error={errors["visibleWhen.field"]}>
          <select
            id="f-rule-field"
            className={nativeSelect}
            value={draft.rule?.field ?? ""}
            onChange={(e) => set({ rule: e.target.value ? { field: e.target.value, value: "" } : null })}
          >
            <option value="">Always</option>
            {choices.controllers.map((c) => (
              <option key={c.key} value={c.key}>
                When {c.label} is…
              </option>
            ))}
          </select>
        </Row>
        {draft.rule && (
          <Row id="f-rule-value" label={`${choices.current?.label ?? "That field"} is`} error={errors["visibleWhen.value"]}>
            <select
              id="f-rule-value"
              className={nativeSelect}
              value={draft.rule.value}
              onChange={(e) => set({ rule: { field: draft.rule!.field, value: e.target.value } })}
              {...invalidProps("f-rule-value", errors["visibleWhen.value"])}
            >
              <option value="">Choose…</option>
              {choices.values.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </Row>
        )}
      </div>
      {choices.controllers.length === 0 && (
        <p className="text-sm text-muted-foreground">
          To show this field only sometimes, put a Yes / No, Dropdown or Single choice field above it.
        </p>
      )}
    </fieldset>
  );
}

// The settings this field's type declares in the registry, so a new type
// brings its own settings here with no change to this file.
function SettingsFields({
  keys,
  values,
  onChange,
  errors,
}: {
  keys: readonly SettingKey[];
  values: Draft["settings"];
  onChange: (settings: Draft["settings"]) => void;
  errors: Errors;
}) {
  if (keys.length === 0) return null;
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {keys.map((key) => {
        const setting = SETTINGS[key];
        const id = `f-${key}`;
        const error = errors[`config.${key}`];
        if (setting.kind === "boolean") {
          return (
            <label key={key} className="flex h-11 items-center gap-2 self-end text-sm md:h-9">
              <Switch
                checked={values[key] === true}
                onCheckedChange={(on) => onChange({ ...values, [key]: on })}
              />
              {setting.label}
            </label>
          );
        }
        return (
          <Row key={key} id={id} label={setting.label} optional error={error}>
            <Input
              id={id}
              className="h-11 md:h-9"
              inputMode={setting.kind === "number" ? "decimal" : undefined}
              value={typeof values[key] === "string" ? (values[key] as string) : ""}
              onChange={(e) => onChange({ ...values, [key]: e.target.value })}
              {...invalidProps(id, error)}
            />
          </Row>
        );
      })}
    </div>
  );
}

const nativeSelect =
  "h-11 w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60 aria-invalid:border-destructive md:h-9 md:text-sm";

function invalidProps(id: string, error: string | undefined, hintId?: string) {
  const describedBy = [hintId, error && `${id}-error`].filter(Boolean).join(" ") || undefined;
  return { "aria-invalid": error ? true : undefined, "aria-describedby": describedBy };
}

function Row({
  id,
  label,
  optional,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  optional?: boolean;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <Label htmlFor={id}>
        {label}
        {optional && <span className="font-normal text-muted-foreground">(optional)</span>}
      </Label>
      {children}
      {hint && (
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

function OptionsEditor({
  options,
  onChange,
  error,
}: {
  options: DraftOption[];
  onChange: (options: DraftOption[]) => void;
  error?: string;
}) {
  const update = (i: number, label: string) => onChange(options.map((o, j) => (j === i ? { ...o, label } : o)));
  const move = (i: number, by: -1 | 1) => {
    const next = [...options];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    onChange(next);
  };
  return (
    <fieldset className="flex flex-col gap-2" aria-describedby={error ? "f-options-error" : undefined}>
      <legend className="mb-1 text-sm font-medium">Options</legend>
      <p className="text-xs text-muted-foreground">
        Each option&apos;s stored value is set when it is first saved and never changes, so existing listings keep their
        meaning. Labels can be renamed at any time.
      </p>
      <ul className="flex flex-col gap-2">
        {options.map((o, i) => (
          <li key={i} className="flex items-center gap-1">
            <div className="flex min-w-0 flex-1 flex-col">
              <Input
                className="h-11 md:h-9"
                value={o.label}
                maxLength={60}
                aria-label={`Option ${i + 1}`}
                onChange={(e) => update(i, e.target.value)}
              />
              <code className="mt-0.5 px-1 text-xs text-muted-foreground">
                {(o.saved ? o.value : optionValueFrom(o.label)) || "…"}
              </code>
            </div>
            <Button type="button" variant="ghost" size="icon" className="size-11 md:size-8" aria-label={`Move option ${i + 1} up`} disabled={i === 0} onClick={() => move(i, -1)}>
              <ArrowUp />
            </Button>
            <Button type="button" variant="ghost" size="icon" className="size-11 md:size-8" aria-label={`Move option ${i + 1} down`} disabled={i === options.length - 1} onClick={() => move(i, 1)}>
              <ArrowDown />
            </Button>
            <Button type="button" variant="ghost" size="icon" className="size-11 md:size-8" aria-label={`Remove option ${i + 1}`} onClick={() => onChange(options.filter((_, j) => j !== i))}>
              <X />
            </Button>
          </li>
        ))}
      </ul>
      <Button
        type="button"
        variant="outline"
        className="h-11 self-start md:h-9"
        onClick={() => onChange([...options, { label: "", value: "", saved: false }])}
      >
        <Plus aria-hidden />
        Add option
      </Button>
      {error && (
        <p id="f-options-error" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </fieldset>
  );
}
