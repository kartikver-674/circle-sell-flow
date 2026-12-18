import Link from "next/link";
import { LayoutDashboard } from "lucide-react";
import { LogoMark, Wordmark } from "@/components/logo";
import { SellLink } from "./sell-link";

// The top bar of the public pages. "Admin" and "Sell an item" switch between
// the demo's two modes.
export function SiteHeader() {
  return (
    <header className="border-b border-border bg-background">
      <nav className="mx-auto flex w-full max-w-[1200px] items-center gap-2 px-4 py-2.5 md:px-8 md:py-3.5">
        <Link href="/" className="mr-auto flex h-11 items-center gap-2.5" aria-label="loop, home">
          <LogoMark />
          <Wordmark />
        </Link>
        <Link
          href="/admin"
          className="inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-full px-3 text-[15px] font-medium text-[#3f423f] transition-colors hover:bg-black/5 hover:text-primary md:px-4"
        >
          <LayoutDashboard className="size-[18px]" aria-hidden />
          {/* icon only on small phones, so "Sell an item" keeps one line */}
          <span className="max-sm:sr-only">Admin</span>
        </Link>
        <SellLink />
      </nav>
    </header>
  );
}
