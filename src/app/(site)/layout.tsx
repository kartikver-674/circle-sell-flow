import { SiteHeader } from "@/components/site-header";

// The public pages: homepage, selling, product pages. (site) is a route group,
// so it shares this layout without adding to the URL.
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader />
      {children}
    </div>
  );
}
