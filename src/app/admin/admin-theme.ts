import { Archivo, IBM_Plex_Mono } from "next/font/google";
import { cn } from "@/lib/utils";

// The admin's fonts, loaded only by admin pages.
const archivo = Archivo({ variable: "--font-archivo", subsets: ["latin"], weight: ["400", "500", "600", "700"] });
const plexMono = IBM_Plex_Mono({ variable: "--font-plex-mono", subsets: ["latin"], weight: ["400", "500"] });

// The admin look: put it on the admin layout, and on anything rendered outside
// it (dialogs render in a portal at the end of <body>).
export const adminTheme = cn("theme-admin", archivo.variable, plexMono.variable);
