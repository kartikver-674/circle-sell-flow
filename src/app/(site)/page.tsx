import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

// Placeholder until the homepage is built (build plan step 17).
// It exists to show the theme: accent, radius and type scale.
export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-4 py-10">
      <header className="flex flex-col gap-1">
        <h1>Sell flow</h1>
        <p className="text-muted-foreground">Theme check. The real homepage comes later.</p>
      </header>

      <Card>
        <CardHeader>
          <CardTitle>
            <h2>Apple iPhone 13, 128 GB</h2>
          </CardTitle>
          <CardDescription>Bengaluru · Mobile Phone</CardDescription>
        </CardHeader>
        <CardContent className="flex items-center justify-between">
          <span className="text-xl font-semibold">₹31,500</span>
          <Badge variant="secondary">Good</Badge>
        </CardContent>
        <CardFooter className="gap-2">
          <Button>Sell an item</Button>
          <Button variant="outline">Browse</Button>
        </CardFooter>
      </Card>
    </main>
  );
}
