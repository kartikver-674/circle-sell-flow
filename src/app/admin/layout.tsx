import { BRAND } from "@/lib/brand";
import type { Metadata } from "next";
import Link from "next/link";

// The admin is open in this demo (no login); keep it out of search results.
export const metadata: Metadata = { title: `Admin · ${BRAND}`, robots: { index: false } };

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b bg-card">
        <nav className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between px-4">
          <Link href="/admin" className="flex h-11 items-center font-semibold">
            Admin
          </Link>
          <Link href="/" className="flex h-11 items-center text-sm text-muted-foreground hover:text-foreground">
            View site
          </Link>
        </nav>
      </header>
      {children}
    </div>
  );
}
