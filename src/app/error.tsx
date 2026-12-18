"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";

// Shown when a page fails to load, for example when the database cannot be
// reached. The details stay in the server log, not on screen.
export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-4 px-4 py-24 text-center">
      <p className="text-5xl" aria-hidden>
        ⚠️
      </p>
      <h1>Something went wrong</h1>
      <p className="text-muted-foreground">This page could not be loaded. Please try again in a moment.</p>
      <div className="flex flex-wrap justify-center gap-2">
        <Button className="h-11 md:h-9" onClick={() => reset()}>
          Try again
        </Button>
        <Button asChild variant="outline" className="h-11 md:h-9">
          <Link href="/">Go to the homepage</Link>
        </Button>
      </div>
    </main>
  );
}
