"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Plus } from "lucide-react";

// "Sell an item", hidden while the seller is already selling.
export function SellLink() {
  if (usePathname().startsWith("/sell")) return null;
  return (
    <Link
      href="/sell"
      className="inline-flex h-11 items-center gap-2 rounded-full whitespace-nowrap bg-primary px-4 text-[15px] font-semibold text-primary-foreground transition-colors hover:bg-primary/90 md:px-5"
    >
      <Plus className="size-[18px]" strokeWidth={2.2} aria-hidden />
      Sell an item
    </Link>
  );
}
