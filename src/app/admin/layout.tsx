import { BRAND } from "@/lib/brand";
import type { Metadata } from "next";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { LogoMark } from "@/components/logo";
import { adminTheme } from "./admin-theme";

// The admin is open in this demo (no login); keep it out of search results.
export const metadata: Metadata = { title: `Admin · ${BRAND}`, robots: { index: false } };

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className={`${adminTheme} flex flex-1 flex-col text-sm`}>
      <header className="bg-nav text-nav-foreground">
        <nav className="mx-auto flex h-[52px] w-full max-w-[1240px] items-center gap-4 px-4 md:px-6">
          <Link href="/admin" className="flex items-center gap-2 text-[15px] font-bold text-white">
            <LogoMark className="size-[22px]" ring="var(--nav-foreground)" />
            {BRAND} <span className="font-medium text-[#a9ada8]">admin</span>
          </Link>
          <div className="ml-3 flex flex-1 gap-1">
            <Link
              href="/admin"
              className="inline-flex h-9 items-center rounded-lg bg-nav-active px-3 font-medium text-white"
              aria-current="page"
            >
              Categories
            </Link>
          </div>
          <Link
            href="/"
            className="inline-flex h-9 min-w-9 shrink-0 items-center justify-center gap-2 rounded-lg border border-[#3a3d3b] px-3 text-[13px] font-medium text-nav-foreground hover:bg-nav-active"
          >
            <span className="max-sm:sr-only">View site</span>
            <ExternalLink className="size-3.5" aria-hidden />
          </Link>
        </nav>
      </header>
      {children}
    </div>
  );
}
