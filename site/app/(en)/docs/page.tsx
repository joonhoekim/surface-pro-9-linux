// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Joonhoe Kim
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import DocPage from "@/components/DocPage";
import { findDocBySlug } from "@/lib/docs";
import { STRINGS } from "@/lib/lang";

export const metadata: Metadata = { title: STRINGS.en.overview };

export default function DocsIndex() {
  const entry = findDocBySlug([], "en");
  if (!entry) notFound();
  return <DocPage entry={entry} />;
}
