"use client";

import { useT } from "@/lib/site-prefs";
import { card, primaryBtn, secondaryBtn } from "@/lib/ui";
import { PlayCircle, X } from "lucide-react";
import { useEffect, useState } from "react";

export type PublicTutorial = { id: string; youtubeId: string; titleBn: string; titleEn: string };

/** The public how-to video list; a tap plays the video on the page. */
export function TutorialGrid({ tutorials, channel }: { tutorials: PublicTutorial[]; channel: string }) {
  const t = useT();
  const [playing, setPlaying] = useState<PublicTutorial | null>(null);
  const title = (v: PublicTutorial) => t(v.titleBn, v.titleEn || v.titleBn);

  useEffect(() => {
    if (!playing) return;
    const close = (event: KeyboardEvent) => event.key === "Escape" && setPlaying(null);
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [playing]);

  return (
    <>
      <p className="text-sm font-semibold text-emerald">{t("ভিডিও টিউটোরিয়াল", "Video tutorials")}</p>
      <h1 className="mt-2 text-[1.9rem] font-semibold leading-snug tracking-tight sm:text-4xl">{t("SalesRescue কীভাবে ব্যবহার করবেন", "How to use SalesRescue")}</h1>
      <p className="mt-4 max-w-2xl text-base leading-8 text-muted sm:text-lg">
        {t("ছোট ছোট বাংলা ভিডিওতে দেখুন কোন কাজ কীভাবে করবেন: ঝুঁকি চেক, অর্ডার, কুরিয়ার বুকিং আর আরও অনেক কিছু।", "Short Bangla videos showing how to do each job: risk check, orders, courier booking and more.")}
      </p>
      {tutorials.length === 0 ? <p className="mt-10 text-muted">{t("শীঘ্রই ভিডিও আসছে।", "Videos are coming soon.")}</p> : null}
      <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {tutorials.map((v) => (
          <button key={v.id} type="button" onClick={() => setPlaying(v)} className={`${card} group overflow-hidden text-left transition hover:-translate-y-0.5`}>
            <span className="relative block aspect-video bg-black/5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`https://i.ytimg.com/vi/${v.youtubeId}/hqdefault.jpg`} alt="" loading="lazy" className="h-full w-full object-cover" />
              <span className="absolute inset-0 grid place-items-center bg-black/5 transition group-hover:bg-black/25">
                <PlayCircle className="h-14 w-14 text-white drop-shadow-lg" aria-hidden="true" />
              </span>
            </span>
            <span className="block p-4 text-base font-semibold leading-7">{title(v)}</span>
          </button>
        ))}
      </div>
      <div className="mt-12 flex flex-wrap gap-3">
        <a href="/signup" className={primaryBtn}>{t("১৪ দিন ফ্রি শুরু করুন", "Start 14-day free trial")}</a>
        <a href={channel} target="_blank" rel="noopener noreferrer" className={secondaryBtn}>{t("ইউটিউব চ্যানেলে সাবস্ক্রাইব করুন", "Subscribe on YouTube")}</a>
      </div>

      {playing ? (
        <div className="fixed inset-0 z-[80] grid place-items-center bg-black/80 p-3" role="dialog" aria-modal="true" aria-label={title(playing)} onClick={() => setPlaying(null)}>
          <div className="w-full max-w-4xl" onClick={(event) => event.stopPropagation()}>
            <div className="mb-2 flex items-center justify-between gap-3">
              <p className="text-sm font-semibold text-white">{title(playing)}</p>
              <button type="button" onClick={() => setPlaying(null)} className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/15 text-white" aria-label={t("বন্ধ করুন", "Close")}>
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <div className="aspect-video overflow-hidden rounded-xl bg-black">
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${playing.youtubeId}?autoplay=1&rel=0`}
                title={title(playing)}
                allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                allowFullScreen
                className="h-full w-full"
              />
            </div>
            <a href={`https://www.youtube.com/watch?v=${playing.youtubeId}`} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-sm text-white/75 underline">
              {t("ভিডিও না চললে ইউটিউবে খুলুন", "Not playing? Open on YouTube")}
            </a>
          </div>
        </div>
      ) : null}
    </>
  );
}
