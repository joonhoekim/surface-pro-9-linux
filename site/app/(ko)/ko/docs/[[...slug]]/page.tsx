// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Joonhoe Kim
// The Korean documents: /ko/docs/ is README.ko.md, the rest are /ko/ and the English route.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import DocPage from "@/components/DocPage";
import { findDocBySlug, getDocs } from "@/lib/docs";
import { STRINGS } from "@/lib/lang";

export const dynamicParams = false;

export function generateStaticParams() {
  return getDocs()
    .filter((d) => d.lang === "ko")
    .map((d) => ({ slug: d.slug }));
}

type Props = { params: Promise<{ slug?: string[] }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const entry = findDocBySlug((await params).slug ?? [], "ko");
  if (!entry) return {};
  return { title: entry.slug.length ? entry.title : STRINGS.ko.overview };
}

export default async function Doc({ params }: Props) {
  const entry = findDocBySlug((await params).slug ?? [], "ko");
  if (!entry) notFound();
  return <DocPage entry={entry} />;
}
