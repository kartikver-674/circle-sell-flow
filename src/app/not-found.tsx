import Link from "next/link";
import { SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-4 px-4 py-24 text-center">
      <SearchX className="size-12 text-muted-foreground" strokeWidth={1.6} aria-hidden />
      <h1>Page not found</h1>
      <p className="text-muted-foreground">This listing or page does not exist, or it has been removed.</p>
      <div className="flex flex-wrap justify-center gap-2">
        <Button asChild className="h-11">
          <Link href="/">Go to the homepage</Link>
        </Button>
        <Button asChild variant="outline" className="h-11">
          <Link href="/sell">Sell an item</Link>
        </Button>
      </div>
    </main>
  );
}
