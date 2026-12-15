// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Joonhoe Kim
// The metadata the root layout of each language exports.
import type { Metadata, Viewport } from "next";
import { SITE_NAME } from "./config";
import { STRINGS, type Lang } from "./lang";

export function siteMetadata(lang: Lang): Metadata {
  return {
    title: { default: `${SITE_NAME} — ${STRINGS[lang].tagline}`, template: `%s · ${SITE_NAME}` },
    description: STRINGS[lang].description,
    robots: { index: true, follow: true },
  };
}

export const siteViewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0e1413" },
  ],
};
