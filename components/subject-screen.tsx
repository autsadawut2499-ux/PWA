"use client";

import { useState, type FormEvent } from "react";
import { OfflineBanner, SampleNotice } from "@/components/status-banners";
import type { FeedClip } from "@/lib/feed-clip";
import type { Subject } from "@/lib/types";
import { parseYouTubeId } from "@/lib/youtube-id";

type SubjectScreenProps = {
  subject: Subject;
  clips: FeedClip[];
  activeClipId: string | null;
  reloadKeys: Record<string, number>;
  online: boolean;
  onBack: () => void;
  onFocus: (clipId: string) => void;
  onRetry: (clipId: string) => void;
  onUpdate: (
    clip: FeedClip,
    input: { title: string; description: string; youtubeId: string },
  ) => Promise<void>;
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
  onUpdate,
  onDelete,
  statusMessage,
  sampleMode,
}: SubjectScreenProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editSource, setEditSource] = useState("");
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editError, setEditError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function startEdit(clip: FeedClip) {
    setEditingId(clip.id);
    setEditSource(`https://youtu.be/${clip.youtubeId}`);
    setEditTitle(clip.title);
    setEditDescription(clip.description);
    setEditError(null);
  }

  function cancelEdit() {
    setEditingId(null);
    setEditError(null);
  }

  async function saveEdit(event: FormEvent<HTMLFormElement>, clip: FeedClip) {
    event.preventDefault();
    const trimmedTitle = editTitle.trim();
    if (!trimmedTitle) {
      setEditError("ใส่ชื่อคลิปก่อนบันทึก");
      return;
    }

    const youtubeId = parseYouTubeId(editSource);
    if (!youtubeId) {
      setEditError(
        "ไม่พบรหัสคลิปจากลิงก์หรือโค้ดที่วางมา ลองวางลิงก์ YouTube หรือโค้ด iframe อีกครั้ง",
      );
      return;
    }

    setSaving(true);
    setEditError(null);
    try {
      await onUpdate(clip, {
        title: trimmedTitle,
        description: editDescription.trim(),
        youtubeId,
      });
      setEditingId(null);
    } catch (error: unknown) {
      setEditError(error instanceof Error ? error.message : "แก้ไขคลิปไม่สำเร็จ");
    } finally {
      setSaving(false);
    }
  }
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
                  <div className="mt-2 flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        className="text-left text-xs font-semibold leading-snug"
                        onClick={() => onFocus(clip.id)}
                      >
                        {clip.title}
                      </button>
                      {clip.description ? (
                        <p className="mt-0.5 text-[10px] leading-relaxed text-slate-400">
                          {clip.description}
                        </p>
                      ) : null}
                    </div>
                    {clip.deletable ? (
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          className="min-h-8 rounded-full px-2.5 text-[11px] font-semibold text-cyan-300"
                          aria-label={`แก้ไข ${clip.title}`}
                          onClick={() => (editingId === clip.id ? cancelEdit() : startEdit(clip))}
                        >
                          แก้ไข
                        </button>
                        <button
                          type="button"
                          className="min-h-8 rounded-full px-2.5 text-[11px] font-semibold text-rose-300"
                          aria-label={`ลบ ${clip.title}`}
                          onClick={() => onDelete(clip)}
                        >
                          ลบ
                        </button>
                      </div>
                    ) : null}
                  </div>
                  {editingId === clip.id ? (
                    <form
                      className="mt-3 flex flex-col gap-3 rounded-3xl border border-white/10 bg-[#0c1830] p-4"
                      onSubmit={(event) => void saveEdit(event, clip)}
                    >
                      <label
                        className="flex flex-col gap-2 text-sm font-semibold"
                        htmlFor={`edit-source-${clip.id}`}
                      >
                        ลิงก์วิดีโอ YouTube หรือโค้ด iframe
                        <textarea
                          id={`edit-source-${clip.id}`}
                          value={editSource}
                          onChange={(event) => setEditSource(event.target.value)}
                          rows={2}
                          className="rounded-2xl border border-white/10 bg-[#07111f] px-3 py-2.5 text-base font-medium text-white"
                        />
                      </label>
                      <label
                        className="flex flex-col gap-2 text-sm font-semibold"
                        htmlFor={`edit-title-${clip.id}`}
                      >
                        ชื่อคลิป
                        <input
                          id={`edit-title-${clip.id}`}
                          value={editTitle}
                          onChange={(event) => setEditTitle(event.target.value)}
                          className="min-h-12 rounded-2xl border border-white/10 bg-[#07111f] px-3 text-base font-medium text-white"
                          autoComplete="off"
                        />
                      </label>
                      <label
                        className="flex flex-col gap-2 text-sm font-semibold"
                        htmlFor={`edit-desc-${clip.id}`}
                      >
                        คำอธิบายสั้นๆ
                        <textarea
                          id={`edit-desc-${clip.id}`}
                          value={editDescription}
                          onChange={(event) => setEditDescription(event.target.value)}
                          rows={2}
                          maxLength={500}
                          className="rounded-2xl border border-white/10 bg-[#07111f] px-3 py-2.5 text-base font-medium text-white"
                        />
                      </label>
                      {editError ? (
                        <p role="alert" className="text-sm font-semibold text-warn">
                          {editError}
                        </p>
                      ) : null}
                      <div className="flex gap-2">
                        <button
                          type="submit"
                          disabled={saving}
                          className="min-h-11 flex-1 rounded-full bg-gradient-to-r from-cyan-500 to-sky-500 text-sm font-semibold text-[#041018] disabled:opacity-60"
                        >
                          {saving ? "กำลังบันทึก..." : "บันทึกการแก้ไข"}
                        </button>
                        <button
                          type="button"
                          className="min-h-11 rounded-full border border-white/15 px-4 text-sm font-semibold text-slate-300"
                          onClick={cancelEdit}
                        >
                          ยกเลิก
                        </button>
                      </div>
                    </form>
                  ) : null}
                  <button
                    type="button"
                    className="mt-0.5 min-h-8 text-[11px] font-semibold text-slate-400"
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
