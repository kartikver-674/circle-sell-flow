import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

// Draft (never published), Live · vN, plus a note when the draft differs from what sellers see.
export function CategoryStatus({
  latestVersion,
  hasUnpublishedChanges,
  className,
}: {
  latestVersion: number | null;
  hasUnpublishedChanges: boolean;
  className?: string;
}) {
  if (latestVersion === null) return <Badge variant="secondary" className={className}>Draft</Badge>;
  return (
    <span className={cn("flex flex-col items-end gap-1 sm:flex-row sm:items-center", className)}>
      <Badge>Live · v{latestVersion}</Badge>
      {hasUnpublishedChanges && <Badge variant="outline">Unpublished changes</Badge>}
    </span>
  );
}
