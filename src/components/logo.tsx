import { BRAND } from "@/lib/brand";
import { cn } from "@/lib/utils";

// The ring logo: a green ring (white on dark backgrounds) with a lime dot.
export function LogoMark({ className, ring = "var(--primary)" }: { className?: string; ring?: string }) {
  return (
    <svg viewBox="0 0 30 30" className={cn("size-[30px] shrink-0", className)} aria-hidden>
      <circle cx="15" cy="15" r="11" fill="none" stroke={ring} strokeWidth="4" />
      <circle cx="24" cy="7" r="4" fill="var(--lime, #c9ea5a)" />
    </svg>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return <span className={cn("font-heading text-2xl font-bold tracking-[-0.03em]", className)}>{BRAND}</span>;
}
