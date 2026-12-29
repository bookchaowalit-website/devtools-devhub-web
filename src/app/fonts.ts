import { preload } from "react-dom";
import "./fonts.css";

// The font files are in public/fonts, their CSS in fonts.css. The classes set the --font-* variables.
// IBM Plex Sans for text, IBM Plex Mono for labels and code: the developer-portal identity, see DESIGN.md.
export const plexSans = {
  variable: "ff-plex-sans",
  preload: ["/fonts/ibm-plex-sans-latin.056e4e24.woff2"],
};

export const plexMono = {
  variable: "ff-plex-mono",
  preload: [
    "/fonts/ibm-plex-mono-400-latin.52de7009.woff2",
    "/fonts/ibm-plex-mono-500-latin.f17f5194.woff2",
    "/fonts/ibm-plex-mono-600-latin.5b771639.woff2",
  ],
};

/** Asks for the main files before the CSS is read. Call it in the layout with the fonts the page uses. */
export function preloadFonts(...fonts: { readonly preload: readonly string[] }[]) {
  for (const href of fonts.flatMap((font) => font.preload)) {
    preload(href, { as: "font", type: "font/woff2", crossOrigin: "anonymous" });
  }
}
