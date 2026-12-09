"use client";

import { OfflineBanner, SampleNotice } from "@/components/status-banners";
import type { FeedClip } from "@/lib/feed-clip";
import type { Subject } from "@/lib/types";

type SubjectScreenProps = {
  subject: Subject;
  clips: FeedClip[];
  activeClipId: string | null;
  reloadKeys: Record<string, number>;
  online: boolean;
  onBack: () => void;
  onFocus: (clipId: string) => void;
  onRetry: (clipId: string) => void;
  onDelete: (clip: FeedClip) => void;
  statusMessage: string | null;
  sampleMode: boolean;
};

export function SubjectScreen({
  subject,
  clips,
  activeClipId,
  reloadKeys,
  online,
  onBack,
  onFocus,
  onRetry,
  onDelete,
  statusMessage,
  sampleMode,
}: SubjectScreenProps) {
  return (
    <div className="flex min-h-full flex-col">
      <header className="sticky top-0 z-20 bg-[#07111f]/92 px-3 py-3 backdrop-blur">
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-white"
            aria-label="กลับหน้ารายวิชา"
            onClick={onBack}
          >
            <ArrowLeftIcon />
          </button>
          <h1 className="min-w-0 flex-1 truncate rounded-full border border-white/15 bg-white/5 px-3 py-2 text-center text-sm font-semibold">
            {subject.name}
          </h1>
          <div className="h-11 w-11 shrink-0" aria-hidden="true" />
        </div>
        {!online ? <OfflineBanner /> : null}
        {sampleMode ? <SampleNotice /> : null}
        {statusMessage ? (
          <p role="status" className="mt-3 px-1 text-sm font-semibold text-cyan-200">
            {statusMessage}
          </p>
        ) : null}
      </header>

      <div className="flex flex-1 flex-col gap-6 px-4 py-4 pb-10">
        {clips.length === 0
          ? null
          : clips.map((clip) => {
              const playing = activeClipId === clip.id;
              const reload = reloadKeys[clip.id] ?? 0;
              return (
                <article key={clip.id} id={`clip-${clip.id}`} className="scroll-mt-24">
                  <div className="aspect-video overflow-hidden rounded-2xl bg-black shadow-[0_12px_30px_rgba(0,0,0,0.35)]">
                    <iframe
                      key={`${clip.id}-${reload}-${playing ? "play" : "still"}`}
                      className="h-full w-full"
                      src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(clip.youtubeId)}${playing ? "?autoplay=1" : ""}`}
                      title={clip.title}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      allowFullScreen
                      referrerPolicy="strict-origin-when-cross-origin"
                    />
                  </div>
                  <div className="mt-3 flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        className="text-left text-lg font-semibold leading-snug"
                        onClick={() => onFocus(clip.id)}
                      >
                        {clip.title}
                      </button>
                      {clip.description ? (
                        <p className="mt-1 text-sm leading-relaxed text-slate-400">
                          {clip.description}
                        </p>
                      ) : null}
                    </div>
                    {clip.deletable ? (
                      <button
                        type="button"
                        className="min-h-11 shrink-0 rounded-full px-3 text-sm font-semibold text-rose-300"
                        aria-label={`ลบ ${clip.title}`}
                        onClick={() => onDelete(clip)}
                      >
                        ลบ
                      </button>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    className="mt-1 min-h-11 text-sm font-semibold text-slate-400"
                    onClick={() => onRetry(clip.id)}
                  >
                    ลองโหลดใหม่
                  </button>
                </article>
              );
            })}
      </div>
    </div>
  );
}

function ArrowLeftIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-6 w-6"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden="true"
    >
      <path d="M15 5 8 12l7 7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
