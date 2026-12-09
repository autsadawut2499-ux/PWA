"use client";

import type { FormEvent } from "react";
import type { FeedClip } from "@/lib/feed-clip";

type MusicPanelProps = {
  clips: FeedClip[];
  activeClipId: string | null;
  reloadKeys: Record<string, number>;
  formOpen: boolean;
  source: string;
  formError: string | null;
  onToggleForm: () => void;
  onSource: (value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onRetry: (clipId: string) => void;
  onDelete: (clip: FeedClip) => void;
};

export function MusicPanel({
  clips,
  activeClipId,
  reloadKeys,
  formOpen,
  source,
  formError,
  onToggleForm,
  onSource,
  onSubmit,
  onRetry,
  onDelete,
}: MusicPanelProps) {
  return (
    <section aria-label="Music" className="pt-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-white">Music</h2>
        <button
          type="button"
          className="min-h-11 shrink-0 rounded-full border border-cyan-400/50 bg-cyan-400/15 px-4 text-sm font-semibold text-cyan-100"
          aria-expanded={formOpen}
          onClick={onToggleForm}
        >
          + เพิ่มเพลง
        </button>
      </div>

      {formOpen ? (
        <form
          className="mt-3 flex flex-col gap-3 rounded-3xl border border-white/10 bg-[#0c1830] p-4"
          onSubmit={onSubmit}
        >
          <label className="flex flex-col gap-2 text-sm font-semibold" htmlFor="music-source">
            ลิงก์วิดีโอ YouTube หรือโค้ดฝัง (embed)
            <textarea
              id="music-source"
              value={source}
              onChange={(event) => onSource(event.target.value)}
              rows={3}
              className="rounded-2xl border border-white/10 bg-[#07111f] px-3 py-3 text-base font-medium text-white"
              placeholder="วางลิงก์ YouTube (watch, youtu.be, shorts) หรือโค้ด iframe"
            />
          </label>
          {formError ? (
            <p role="alert" className="text-sm font-semibold text-warn">
              {formError}
            </p>
          ) : null}
          <button
            type="submit"
            className="min-h-12 rounded-full bg-gradient-to-r from-cyan-500 to-sky-500 text-base font-semibold text-[#041018]"
          >
            บันทึกและฝังเพลง
          </button>
        </form>
      ) : null}

      <div className="mt-4 flex flex-col gap-6 pb-4">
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
                  <div className="mt-2 flex items-center justify-between gap-3">
                    <button
                      type="button"
                      className="min-h-11 text-sm font-semibold text-slate-400"
                      onClick={() => onRetry(clip.id)}
                    >
                      ลองโหลดใหม่
                    </button>
                    {clip.deletable ? (
                      <button
                        type="button"
                        className="min-h-11 shrink-0 rounded-full px-3 text-sm font-semibold text-rose-300"
                        aria-label="ลบเพลง"
                        onClick={() => onDelete(clip)}
                      >
                        ลบ
                      </button>
                    ) : null}
                  </div>
                </article>
              );
            })}
      </div>
    </section>
  );
}
