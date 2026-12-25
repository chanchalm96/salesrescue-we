import { landingMetadata, LandingRoute } from "@/components/landing/landing-route";
import { findDomainByHost } from "@/lib/landing/domains";
import { findDomainPage } from "@/lib/landing/pages";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";

/** A shop's own domain (the proxy rewrites order.myshop.com/x to /d/order.myshop.com/x). */
export const instant = false;

type Params = { params: Promise<{ host: string; path?: string[] }> };

async function load(params: Params["params"]) {
  const { host, path } = await params;
  if (path && path.length > 1) return null;
  const link = await findDomainByHost(decodeURIComponent(host));
  if (!link) return null;
  return { host: decodeURIComponent(host), found: await findDomainPage(link.storeId, link.pageId, path?.[0] ?? null) };
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  await connection();
  const loaded = await load(params).catch(() => null);
  return landingMetadata(loaded?.found ?? null, loaded ? `https://${loaded.host}` : undefined);
}

export default async function ShopDomainRoute({ params }: Params) {
  await connection();
  const loaded = await load(params);
  if (!loaded?.found) notFound();
  return <LandingRoute store={loaded.found.store} page={loaded.found.page} preview={false} />;
}
