// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Joonhoe Kim
import SiteFooter from "./SiteFooter";
import { STRINGS, type Lang } from "@/lib/lang";
import "@/app/globals.css";

// Applies a saved light/dark choice before the first paint (no flash).
// Also the docs panel choices (components/PanelToggles.tsx).
const themeScript = `try{var d=document.documentElement,t=localStorage.getItem("theme");if(t==="light"||t==="dark")d.dataset.theme=t;if(localStorage.getItem("hide-nav"))d.dataset.navHidden="";if(localStorage.getItem("hide-toc"))d.dataset.tocHidden=""}catch(e){}`;

/**
 * The document every page is in: the root layout of each language (app/(en)/, app/(ko)/ko/)
 * and the page for an address that is not there. A page puts its own SiteHeader first, since
 * the header's language switch goes to that page in the other language.
 */
export default function Frame({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  return (
    <html lang={lang} data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <a href="#main" className="skip-link">
          {STRINGS[lang].skip}
        </a>
        {children}
        <SiteFooter lang={lang} />
      </body>
    </html>
  );
}
