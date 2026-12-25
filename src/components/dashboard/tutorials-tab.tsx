"use client";

import { useI18n } from "@/components/dashboard/prefs";
import { panel, quietBtn } from "@/components/dashboard/theme";
import { api } from "@/lib/api-client";
import { PlayCircle, SquarePlay, X } from "lucide-react";
import { useEffect, useState } from "react";

type Tutorial = { id: string; youtubeId: string; titleBn: string; titleEn: string };

/** How-to videos from our YouTube channel. Tapping one plays it right here. */
export function TutorialsTab() {
  const { tr } = useI18n();
  const [list, setList] = useState<Tutorial[] | null>(null);
  const [channel, setChannel] = useState("https://www.youtube.com/@SalesRescue");
  const [error, setError] = useState("");
  const [playing, setPlaying] = useState<Tutorial | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    api<{ tutorials: Tutorial[]; channel: string }>("/api/public/tutorials", { signal: controller.signal })
      .then((data) => {
        setList(data.tutorials);
        if (data.channel) setChannel(data.channel);
      })
      .catch((caught) => {
        if (!controller.signal.aborted) setError(caught instanceof Error ? caught.message : tr("লোড হয়নি।", "Could not load."));
      });
    return () => controller.abort();
  }, [tr]);

  useEffect(() => {
    if (!playing) return;
    const close = (event: KeyboardEvent) => event.key === "Escape" && setPlaying(null);
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [playing]);

  const title = (t: Tutorial) => tr(t.titleBn, t.titleEn || t.titleBn);

  return (
    <div className="grid gap-5">
      {error ? <p className="text-sm text-[#FCA5A5]">{error}</p> : null}
      {list === null && !error ? <p className="text-sm text-white/60">{tr("লোড হচ্ছে…", "Loading…")}</p> : null}
      {list && list.length === 0 ? <p className={`${panel} p-5 text-sm text-white/70`}>{tr("শীঘ্রই ভিডিও আসছে।", "Videos are coming soon.")}</p> : null}
      {list && list.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((t) => (
            <button key={t.id} type="button" onClick={() => setPlaying(t)} className={`${panel} group overflow-hidden text-left transition hover:border-white/25`}>
              <span className="relative block aspect-video bg-black/40">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`https://i.ytimg.com/vi/${t.youtubeId}/hqdefault.jpg`} alt="" loading="lazy" className="h-full w-full object-cover" />
                <span className="absolute inset-0 grid place-items-center bg-black/10 transition group-hover:bg-black/30">
                  <PlayCircle className="h-14 w-14 text-white drop-shadow-lg" aria-hidden="true" />
                </span>
              </span>
              <span className="block p-4 text-[15px] font-semibold leading-6 text-white">{title(t)}</span>
            </button>
          ))}
        </div>
      ) : null}
      <div className={`${panel} flex flex-wrap items-center justify-between gap-3 p-5`}>
        <p className="text-sm leading-6 text-white/70">{tr("নতুন ভিডিও এলে আগে জানতে আমাদের ইউটিউব চ্যানেলে সাবস্ক্রাইব করুন।", "Subscribe to our YouTube channel to see new videos first.")}</p>
        <a href={channel} target="_blank" rel="noreferrer" className={`${quietBtn} inline-flex items-center gap-2`}>
          <SquarePlay className="h-4 w-4 text-[#EF4444]" aria-hidden="true" />
          {tr("ইউটিউব চ্যানেল", "YouTube channel")}
        </a>
      </div>

      {playing ? (
        <div className="fixed inset-0 z-[80] grid place-items-center bg-black/80 p-3" role="dialog" aria-modal="true" aria-label={title(playing)} onClick={() => setPlaying(null)}>
          <div className="w-full max-w-4xl" onClick={(event) => event.stopPropagation()}>
            <div className="mb-2 flex items-center justify-between gap-3">
              <p className="text-sm font-semibold text-white">{title(playing)}</p>
              <button type="button" onClick={() => setPlaying(null)} className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/10 text-white" aria-label={tr("বন্ধ করুন", "Close")}>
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
            <a href={`https://www.youtube.com/watch?v=${playing.youtubeId}`} target="_blank" rel="noreferrer" className="mt-2 inline-block text-sm text-white/70 underline">
              {tr("ভিডিও না চললে ইউটিউবে খুলুন", "Not playing? Open on YouTube")}
            </a>
          </div>
        </div>
      ) : null}
    </div>
  );
}
