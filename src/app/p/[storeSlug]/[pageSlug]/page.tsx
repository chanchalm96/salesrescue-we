import { landingMetadata, LandingRoute } from "@/components/landing/landing-route";
import { requireOwner } from "@/lib/auth";
import { findPublicPage } from "@/lib/landing/pages";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";

export const instant = false;

type Params = { params: Promise<{ storeSlug: string; pageSlug: string }>; searchParams: Promise<{ preview?: string; design?: string }> };

async function isOwner(storeId: string): Promise<boolean> {
  try {
    return (await requireOwner()).id === storeId;
  } catch {
    return false;
  }
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  await connection();
  const { storeSlug, pageSlug } = await params;
  return landingMetadata(await findPublicPage(storeSlug, pageSlug).catch(() => null));
}

export default async function LandingPageRoute({ params, searchParams }: Params) {
  await connection();
  const { storeSlug, pageSlug } = await params;
  const query = await searchParams;
  const found = await findPublicPage(storeSlug, pageSlug);
  if (!found) notFound();
  const { store, page } = found;
  const preview = query.preview === "1" && (await isOwner(store.id));
  if (!page.published && !preview) notFound();
  return <LandingRoute store={store} page={page} preview={preview} design={query.design} />;
}
