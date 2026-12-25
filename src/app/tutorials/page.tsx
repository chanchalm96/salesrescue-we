import { Footer } from "@/components/footer";
import { Navbar } from "@/components/navbar";
import { DocTitle } from "@/components/page-prefs";
import { SiteShell } from "@/components/site-shell";
import { TutorialGrid, type PublicTutorial } from "@/components/tutorial-grid";
import { SHARE_IMAGE, SHARE_TWITTER } from "@/lib/seo";
import { listTutorials, YOUTUBE_CHANNEL } from "@/lib/tutorials";
import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";

const title = "ভিডিও টিউটোরিয়াল — SalesRescue কীভাবে ব্যবহার করবেন";
const description = "ঝুঁকি চেক, অর্ডার, কুরিয়ার বুকিং, ল্যান্ডিং পেজসহ SalesRescue-এর প্রতিটা কাজ ছোট বাংলা ভিডিওতে।";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/tutorials" },
  openGraph: { images: [SHARE_IMAGE], title, description, url: "/tutorials", type: "website" },
  twitter: { ...SHARE_TWITTER, title, description },
};

async function Videos() {
  await connection();
  let tutorials: PublicTutorial[] = [];
  try {
    tutorials = (await listTutorials(true)).map(({ id, youtubeId, titleBn, titleEn }) => ({ id, youtubeId, titleBn, titleEn }));
  } catch {
    tutorials = [];
  }
  return <TutorialGrid tutorials={tutorials} channel={YOUTUBE_CHANNEL} />;
}

export default function TutorialsPage() {
  return (
    <SiteShell>
      <DocTitle bn={title} en="Video tutorials — how to use SalesRescue" />
      <Navbar />
      <main id="main" className="bg-ivory px-4 pb-20 pt-28 sm:px-6 sm:pt-36">
        <div className="mx-auto max-w-6xl">
          <Suspense fallback={<p className="text-muted">লোড হচ্ছে…</p>}>
            <Videos />
          </Suspense>
        </div>
      </main>
      <Footer />
    </SiteShell>
  );
}
