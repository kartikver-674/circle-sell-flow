import Link from "next/link";
import { Button } from "@/components/ui/button";

// The top bar of the public pages.
export function SiteHeader() {
  return (
    <header className="border-b bg-card">
      <nav className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between px-4">
        <Link href="/" className="flex h-11 items-center font-semibold">
          Sell flow
        </Link>
        <Button asChild className="h-11 md:h-9">
          <Link href="/sell">Sell an item</Link>
        </Button>
      </nav>
    </header>
  );
}
