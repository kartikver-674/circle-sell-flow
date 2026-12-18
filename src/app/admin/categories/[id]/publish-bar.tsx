"use client";

import { Upload } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { adminTheme } from "../../admin-theme";
import { useAdminAction } from "../../use-admin-action";

// Publish turns the draft into the next immutable version. It is offered only
// when there is something to publish and nothing blocking it.
export function PublishBar({
  categoryId,
  categoryName,
  latestVersion,
  hasUnpublishedChanges,
  problemCount,
  listingCount,
}: {
  categoryId: number;
  categoryName: string;
  latestVersion: number | null;
  hasUnpublishedChanges: boolean;
  problemCount: number;
  listingCount: number;
}) {
  const [open, setOpen] = useState(false);
  const { run, pending, error, clearError } = useAdminAction();
  const next = (latestVersion ?? 0) + 1;

  const blockedBy =
    problemCount > 0
      ? `Fix ${problemCount === 1 ? "1 problem" : `${problemCount} problems`} first`
      : !hasUnpublishedChanges
        ? "No changes to publish"
        : null;

  async function publish() {
    const result = await run("POST", `/api/admin/categories/${categoryId}/publish`);
    if (result.ok) setOpen(false);
  }

  return (
    <div className="flex flex-col items-start gap-1 sm:items-end">
      <Button
        className="h-10 gap-2 px-[18px] font-semibold"
        disabled={Boolean(blockedBy) || pending}
        aria-describedby="publish-hint"
        onClick={() => {
          clearError();
          setOpen(true);
        }}
      >
        <Upload aria-hidden />
        Publish v{next}
      </Button>
      <p id="publish-hint" className="text-xs text-muted-foreground">
        {blockedBy ?? (latestVersion === null ? "Sellers see it once it is published" : `Existing listings keep v${latestVersion}`)}
      </p>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className={adminTheme}>
          <DialogHeader>
            <DialogTitle>
              Publish {categoryName} v{next}?
            </DialogTitle>
            <DialogDescription>
              {latestVersion === null
                ? `${categoryName} will appear in the sell flow, with this form.`
                : "Sellers get this form straight away."}
            </DialogDescription>
          </DialogHeader>
          {latestVersion !== null && (
            <p className="text-sm">
              {listingCount === 0
                ? "No listings use this category yet."
                : `The ${listingCount === 1 ? "1 existing listing keeps" : `${listingCount} existing listings keep`} the version ${listingCount === 1 ? "it was" : "they were"} created with, so ${listingCount === 1 ? "it looks" : "they look"} exactly as before.`}
            </p>
          )}
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button variant="outline" className="h-9" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button className="h-9" disabled={pending} onClick={publish}>
              {pending ? "Publishing…" : `Publish v${next}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
