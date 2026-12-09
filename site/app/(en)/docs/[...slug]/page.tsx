// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Joonhoe Kim
// The English documents.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import DocPage from "@/components/DocPage";
import { findDocBySlug, getDocs } from "@/lib/docs";

export const dynamicParams = false;

export function generateStaticParams() {
  return getDocs()
    .filter((d) => d.lang === "en" && d.slug.length > 0)
    .map((d) => ({ slug: d.slug }));
}

type Props = { params: Promise<{ slug: string[] }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const entry = findDocBySlug((await params).slug, "en");
  return entry ? { title: entry.title } : {};
}

export default async function Doc({ params }: Props) {
  const entry = findDocBySlug((await params).slug, "en");
  if (!entry) notFound();
  return <DocPage entry={entry} />;
}
