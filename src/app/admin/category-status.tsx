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
  return (
    <span className={cn("flex flex-wrap items-center gap-1.5", className)}>
      {latestVersion === null ? (
        <Pill dot="bg-muted-foreground" className="bg-band text-text-2">
          Draft
        </Pill>
      ) : (
        <Pill dot="bg-success" className="bg-success-tint text-success-ink">
          Live · v{latestVersion}
        </Pill>
      )}
      {latestVersion !== null && hasUnpublishedChanges && (
        <Pill dot="bg-warning" className="bg-warning-tint text-warning-ink">
          Unpublished changes
        </Pill>
      )}
    </span>
  );
}

function Pill({ dot, className, children }: { dot: string; className: string; children: React.ReactNode }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-[9px] py-0.5 text-xs font-medium whitespace-nowrap", className)}>
      <span className={cn("size-1.5 rounded-full", dot)} aria-hidden />
      {children}
    </span>
  );
}
