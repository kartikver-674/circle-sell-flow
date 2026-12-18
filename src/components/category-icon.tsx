// Category icons are data: the admin picks one of these names for a category
// and the `icon` column stores the name. Anything unknown shows `package`.

import {
  Bike,
  Book,
  Camera,
  Gamepad2,
  Headphones,
  Laptop,
  Package,
  Shirt,
  Smartphone,
  Sofa,
  Tv,
  Watch,
  type LucideIcon,
} from "lucide-react";

export const CATEGORY_ICONS: Record<string, LucideIcon> = {
  smartphone: Smartphone,
  laptop: Laptop,
  sofa: Sofa,
  camera: Camera,
  watch: Watch,
  headphones: Headphones,
  bike: Bike,
  tv: Tv,
  "gamepad-2": Gamepad2,
  shirt: Shirt,
  book: Book,
  package: Package,
};

export const CATEGORY_ICON_NAMES = Object.keys(CATEGORY_ICONS);

export function CategoryIcon({ name, className, strokeWidth }: { name: string | null; className?: string; strokeWidth?: number }) {
  const Icon = (name && CATEGORY_ICONS[name]) || Package;
  return <Icon className={className} strokeWidth={strokeWidth} aria-hidden />;
}
