"use client";

import { useRef, useState, useSyncExternalStore, type FormEvent, type ReactNode } from "react";
import {
  addSharedClip,
  deleteSharedClip,
  feedServerSnapshot,
  feedSnapshot,
  subscribeFeed,
} from "@/lib/clip-feed";
import type { FeedClip } from "@/lib/feed-clip";
import { parseYouTubeId } from "@/lib/youtube-id";
import type { Subject } from "@/lib/types";
import { SubjectIcon } from "@/components/subject-icons";

const LOOK: Record<string, { ring: string; icon: string; pill: string }> = {
  math: {
    ring: "border-cyan-400/90 shadow-[0_0_18px_rgba(34,211,238,0.28)]",
    icon: "text-cyan-300",
    pill: "bg-cyan-400/20 text-cyan-100",
  },
  science: {
    ring: "border-emerald-400/90 shadow-[0_0_18px_rgba(52,211,153,0.28)]",
    icon: "text-emerald-300",
    pill: "bg-emerald-400/20 text-emerald-100",
  },
  computing: {
    ring: "border-sky-400/90 shadow-[0_0_18px_rgba(56,189,248,0.28)]",
    icon: "text-sky-300",
    pill: "bg-sky-400/20 text-sky-100",
  },
  "design-tech": {
    ring: "border-fuchsia-400/90 shadow-[0_0_18px_rgba(232,121,249,0.28)]",
    icon: "text-fuchsia-300",
    pill: "bg-fuchsia-400/20 text-fuchsia-100",
  },
  thai: {
    ring: "border-rose-400/90 shadow-[0_0_18px_rgba(251,113,133,0.28)]",
    icon: "text-rose-300",
    pill: "bg-rose-400/20 text-rose-100",
  },
  english: {
    ring: "border-violet-400/90 shadow-[0_0_18px_rgba(167,139,250,0.32)]",
    icon: "text-violet-300",
    pill: "bg-violet-400/20 text-violet-100",
  },
  social: {
    ring: "border-teal-400/90 shadow-[0_0_18px_rgba(45,212,191,0.28)]",
    icon: "text-teal-300",
    pill: "bg-teal-400/20 text-teal-100",
  },
  history: {
    ring: "border-orange-400/90 shadow-[0_0_18px_rgba(251,146,60,0.32)]",
    icon: "text-orange-300",
    pill: "bg-orange-500/25 text-orange-100",
  },
  civics: {
    ring: "border-indigo-400/90 shadow-[0_0_18px_rgba(129,140,248,0.28)]",
    icon: "text-indigo-300",
    pill: "bg-indigo-400/20 text-indigo-100",
  },
  health: {
    ring: "border-pink-400/90 shadow-[0_0_18px_rgba(244,114,182,0.28)]",
    icon: "text-pink-300",
    pill: "bg-pink-400/20 text-pink-100",
  },
  pe: {
    ring: "border-lime-400/90 shadow-[0_0_18px_rgba(163,230,53,0.28)]",
    icon: "text-lime-300",
    pill: "bg-lime-400/20 text-lime-100",
  },
  "visual-art": {
    ring: "border-amber-400/90 shadow-[0_0_18px_rgba(251,191,36,0.28)]",
    icon: "text-amber-300",
    pill: "bg-amber-500/25 text-amber-100",
  },
  music: {
    ring: "border-yellow-300/90 shadow-[0_0_18px_rgba(253,224,71,0.24)]",
    icon: "text-yellow-200",
    pill: "bg-yellow-400/20 text-yellow-100",
  },
  dance: {
    ring: "border-purple-400/90 shadow-[0_0_18px_rgba(192,132,252,0.28)]",
    icon: "text-purple-300",
    pill: "bg-purple-400/20 text-purple-100",
  },
  career: {
    ring: "border-cyan-300/90 shadow-[0_0_18px_rgba(103,232,249,0.28)]",
    icon: "text-cyan-200",
    pill: "bg-cyan-300/15 text-cyan-50",
  },
};

function subscribeOnline(onStoreChange: () => void) {
  window.addEventListener("online", onStoreChange);
  window.addEventListener("offline", onStoreChange);
  return () => {
    window.removeEventListener("online", onStoreChange);
    window.removeEventListener("offline", onStoreChange);
  };
}

function onlineSnapshot() {
  return navigator.onLine;
}

function onlineServerSnapshot() {
  return true;
}

function lookFor(id: string) {
  return (
    LOOK[id] ?? {
      ring: "border-cyan-400/80",
      icon: "text-cyan-300",
      pill: "bg-cyan-400/20 text-cyan-100",
    }
  );
}

type Tab = "home" | "courses" | "inbox" | "profile";

export function Hub({ subjects }: { subjects: Subject[] }) {
  const listRef = useRef<HTMLElement>(null);
  const [tab, setTab] = useState<Tab>("home");
  const [selectedSubjectId, setSelectedSubjectId] = useState<string | null>(null);
  const [activeClipId, setActiveClipId] = useState<string | null>(null);
  const [reloadKeys, setReloadKeys] = useState<Record<string, number>>({});
  const [adminOpen, setAdminOpen] = useState(false);
  const [adminSubjectId, setAdminSubjectId] = useState(subjects[0]?.id ?? "");
  const [title, setTitle] = useState("");
  const [source, setSource] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const online = useSyncExternalStore(subscribeOnline, onlineSnapshot, onlineServerSnapshot);
  const feed = useSyncExternalStore(subscribeFeed, feedSnapshot, feedServerSnapshot);

  const selected = subjects.find((subject) => subject.id === selectedSubjectId) ?? null;
  const selectedClips = selected
    ? feed.clips.filter((clip) => clip.subjectId === selected.id)
    : [];

  function toggleAdmin() {
    if (adminOpen) {
      setAdminOpen(false);
      return;
    }
    setAdminSubjectId(selectedSubjectId ?? subjects[0]?.id ?? "");
    setFormError(null);
    setAdminOpen(true);
  }

  function showHome() {
    setSelectedSubjectId(null);
    setActiveClipId(null);
    setTab("home");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function showCourses() {
    setSelectedSubjectId(null);
    setActiveClipId(null);
    setTab("courses");
    window.setTimeout(() => {
      listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 0);
  }

  function focusClip(clipId: string) {
    setActiveClipId(clipId);
    window.setTimeout(() => {
      document.getElementById(`clip-${clipId}`)?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }, 0);
  }

  function embedClip(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setFormError("ใส่ชื่อคลิปก่อนฝัง");
      setStatusMessage(null);
      return;
    }

    const youtubeId = parseYouTubeId(source);
    if (!youtubeId) {
      setFormError(
        "ไม่พบรหัสคลิปจากลิงก์หรือโค้ดที่วางมา ลองวางลิงก์ YouTube หรือโค้ด iframe อีกครั้ง",
      );
      setStatusMessage(null);
      return;
    }

    const subject = subjects.find((item) => item.id === adminSubjectId);
    if (!subject) {
      setFormError("เลือกวิชาก่อนฝังคลิป");
      return;
    }

    void addSharedClip({
      subjectId: subject.id,
      title: trimmedTitle,
      youtubeId,
    })
      .then((clip) => {
        setTitle("");
        setSource("");
        setFormError(null);
        setAdminOpen(false);
        setSelectedSubjectId(subject.id);
        setActiveClipId(clip.id);
        setStatusMessage(
          clip.sample
            ? `เก็บ "${clip.title}" เป็นตัวอย่างบนเครื่องนี้ ยังไม่ได้แชร์`
            : `ฝังคลิปใน${subject.name}แล้ว`,
        );
        window.setTimeout(() => {
          document.getElementById(`clip-${clip.id}`)?.scrollIntoView({
            behavior: "smooth",
            block: "center",
          });
        }, 60);
      })
      .catch((error: unknown) => {
        setFormError(error instanceof Error ? error.message : "ฝังคลิปไม่สำเร็จ");
      });
  }

  function deleteClip(clip: FeedClip) {
    const confirmed = window.confirm(
      clip.sample ? `ลบตัวอย่าง "${clip.title}" จากเครื่องนี้?` : `ลบ "${clip.title}"?`,
    );
    if (!confirmed) return;
    void deleteSharedClip(clip)
      .then(() => {
        if (activeClipId === clip.id) setActiveClipId(null);
        setStatusMessage(clip.sample ? "ลบคลิปตัวอย่างแล้ว" : "ลบคลิปแล้ว");
      })
      .catch((error: unknown) => {
        setStatusMessage(error instanceof Error ? error.message : "ลบคลิปไม่สำเร็จ");
      });
  }

  const showGrid = !selected && (tab === "home" || tab === "courses");

  return (
    <div className="mx-auto flex min-h-full w-full max-w-md flex-col">
      {selected ? (
        <SubjectScreen
          subject={selected}
          clips={selectedClips}
          activeClipId={activeClipId}
          reloadKeys={reloadKeys}
          adminOpen={adminOpen}
          online={online}
          onBack={showHome}
          onToggleAdmin={toggleAdmin}
          onFocus={focusClip}
          onRetry={(clipId) =>
            setReloadKeys((current) => ({ ...current, [clipId]: (current[clipId] ?? 0) + 1 }))
          }
          onDelete={deleteClip}
          sampleMode={feed.mode === "sample" && feed.status === "ready"}
          admin={
            <AdminPanel
              open={adminOpen}
              subjects={subjects}
              adminSubjectId={adminSubjectId}
              title={title}
              source={source}
              formError={formError}
              onSubject={setAdminSubjectId}
              onTitle={setTitle}
              onSource={setSource}
              onSubmit={embedClip}
            />
          }
          statusMessage={statusMessage}
        />
      ) : (
        <>
          <header className="sticky top-0 z-20 bg-[#07111f]/90 px-4 pb-3 pt-4 backdrop-blur">
            <div className="flex items-center justify-between gap-3">
              <h1
                className="bg-gradient-to-r from-white to-cyan-300 bg-clip-text text-[1.85rem] font-extrabold leading-none tracking-tight text-transparent"
                style={{ fontFamily: "var(--font-display), sans-serif" }}
              >
                Achirawarit
              </h1>
              <button
                type="button"
                className="min-h-11 shrink-0 rounded-full bg-gradient-to-r from-violet-600 to-purple-500 px-4 text-sm font-semibold text-white shadow-[0_8px_20px_rgba(124,58,237,0.45)]"
                aria-expanded={adminOpen}
                onClick={toggleAdmin}
              >
                + Admin
              </button>
            </div>
            {!online ? <OfflineBanner /> : null}
            {feed.mode === "sample" && feed.status === "ready" ? <SampleNotice /> : null}
            <AdminPanel
              open={adminOpen}
              subjects={subjects}
              adminSubjectId={adminSubjectId}
              title={title}
              source={source}
              formError={formError}
              onSubject={setAdminSubjectId}
              onTitle={setTitle}
              onSource={setSource}
              onSubmit={embedClip}
            />
            {statusMessage ? (
              <p role="status" className="mt-3 text-sm font-semibold text-cyan-200">
                {statusMessage}
              </p>
            ) : null}
          </header>

          <main className="flex-1 px-4 pb-28">
            {showGrid ? (
              <section ref={listRef} aria-label="วิชาเรียนทั้งหมด" className="pt-3">
                  <ul className="grid grid-cols-2 gap-3">
                    {subjects.map((subject) => {
                      const count = feed.clips.filter((clip) => clip.subjectId === subject.id).length;
                      const look = lookFor(subject.id);
                      return (
                        <li key={subject.id}>
                          <button
                            type="button"
                            className={`flex min-h-44 w-full flex-col items-center rounded-3xl border bg-[#0c1830] px-3 py-4 text-center ${look.ring}`}
                            onClick={() => {
                              setSelectedSubjectId(subject.id);
                              setActiveClipId(null);
                              window.scrollTo({ top: 0 });
                            }}
                          >
                            <SubjectIcon id={subject.id} className={`h-14 w-14 ${look.icon}`} />
                            <span className="mt-3 text-[15px] font-semibold leading-snug">
                              {subject.name}
                            </span>
                            <span className={`mt-3 rounded-full px-3 py-1 text-xs font-semibold ${look.pill}`}>
                              {count} วิดีโอ
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
              </section>
            ) : null}

            {tab === "inbox" ? (
              <EmptyPanel title="Inbox" message="ยังไม่มีข้อความในกล่องขาเข้า" />
            ) : null}
            {tab === "profile" ? (
              <EmptyPanel title="Profile" message="ยังไม่มีข้อมูลโปรไฟล์" />
            ) : null}
          </main>

          <TabBar
            tab={tab}
            onHome={showHome}
            onCourses={showCourses}
            onInbox={() => {
              setSelectedSubjectId(null);
              setTab("inbox");
            }}
            onProfile={() => {
              setSelectedSubjectId(null);
              setTab("profile");
            }}
          />
        </>
      )}
    </div>
  );
}

function SubjectScreen({
  subject,
  clips,
  activeClipId,
  reloadKeys,
  adminOpen,
  online,
  onBack,
  onToggleAdmin,
  onFocus,
  onRetry,
  onDelete,
  admin,
  statusMessage,
  sampleMode,
}: {
  subject: Subject;
  clips: FeedClip[];
  activeClipId: string | null;
  reloadKeys: Record<string, number>;
  adminOpen: boolean;
  online: boolean;
  onBack: () => void;
  onToggleAdmin: () => void;
  onFocus: (clipId: string) => void;
  onRetry: (clipId: string) => void;
  onDelete: (clip: FeedClip) => void;
  admin: ReactNode;
  statusMessage: string | null;
  sampleMode: boolean;
}) {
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
            <ArrowLeft />
          </button>
          <h1 className="min-w-0 flex-1 truncate rounded-full border border-white/15 bg-white/5 px-3 py-2 text-center text-sm font-semibold">
            {subject.name}
          </h1>
          <button
            type="button"
            className="min-h-11 shrink-0 rounded-full border border-white/20 bg-white/5 px-3 text-sm font-semibold text-white"
            aria-expanded={adminOpen}
            onClick={onToggleAdmin}
          >
            + Admin
          </button>
        </div>
        {!online ? <OfflineBanner /> : null}
        {sampleMode ? <SampleNotice /> : null}
        {admin}
        {statusMessage ? (
          <p role="status" className="mt-3 px-1 text-sm font-semibold text-cyan-200">
            {statusMessage}
          </p>
        ) : null}
      </header>
      <div className="flex flex-col gap-6 px-4 py-4 pb-10">
        {clips.length === 0 ? (
          <p className="rounded-3xl border border-dashed border-white/15 bg-card px-4 py-10 text-center text-lg font-semibold">
            ยังไม่ได้ใส่ลิงก์คลิป
          </p>
        ) : (
          clips.map((clip) => {
            const playing = activeClipId === clip.id;
            const reload = reloadKeys[clip.id] ?? 0;
            return (
              <article key={clip.id} id={`clip-${clip.id}`} className="scroll-mt-24">
                {clip.youtubeId ? (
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
                ) : (
                  <p className="rounded-2xl border border-dashed border-white/15 bg-card px-4 py-10 text-center text-base font-semibold">
                    ยังไม่ได้ใส่ลิงก์คลิป
                  </p>
                )}
                <div className="mt-3 flex items-start justify-between gap-3">
                  <button
                    type="button"
                    className="text-left text-lg font-semibold leading-snug"
                    onClick={() => onFocus(clip.id)}
                  >
                    {clip.title}
                  </button>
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
                {clip.youtubeId ? (
                  <button
                    type="button"
                    className="mt-1 min-h-11 text-sm font-semibold text-slate-400"
                    onClick={() => onRetry(clip.id)}
                  >
                    ลองโหลดใหม่
                  </button>
                ) : null}
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}

function AdminPanel({
  open,
  subjects,
  adminSubjectId,
  title,
  source,
  formError,
  onSubject,
  onTitle,
  onSource,
  onSubmit,
}: {
  open: boolean;
  subjects: Subject[];
  adminSubjectId: string;
  title: string;
  source: string;
  formError: string | null;
  onSubject: (value: string) => void;
  onTitle: (value: string) => void;
  onSource: (value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  if (!open) return null;
  return (
    <form
      className="mt-3 flex flex-col gap-3 rounded-3xl border border-white/10 bg-[#0c1830] p-4"
      onSubmit={onSubmit}
    >
      <p className="text-sm leading-6 text-slate-400">
        คลิปที่ฝังจะต่อท้ายวิชาที่เลือก ถ้าต่อ Neon แล้วจะแชร์ให้ทุกคน ถ้ายังไม่มีฐานข้อมูลจะเก็บเป็นตัวอย่างบนเครื่องนี้
      </p>
      <label className="flex flex-col gap-2 text-sm font-semibold" htmlFor="admin-subject">
        วิชา
        <select
          id="admin-subject"
          className="min-h-12 rounded-2xl border border-white/10 bg-[#07111f] px-3 text-base font-medium text-white"
          value={adminSubjectId}
          onChange={(event) => onSubject(event.target.value)}
        >
          {subjects.map((subject) => (
            <option key={subject.id} value={subject.id}>
              {subject.name}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-2 text-sm font-semibold" htmlFor="admin-title">
        ชื่อคลิป
        <input
          id="admin-title"
          value={title}
          onChange={(event) => onTitle(event.target.value)}
          className="min-h-12 rounded-2xl border border-white/10 bg-[#07111f] px-3 text-base font-medium text-white"
          placeholder="เช่น บทที่ 1"
          autoComplete="off"
        />
      </label>
      <label className="flex flex-col gap-2 text-sm font-semibold" htmlFor="admin-source">
        ลิงก์ YouTube หรือโค้ด iframe
        <textarea
          id="admin-source"
          value={source}
          onChange={(event) => onSource(event.target.value)}
          rows={4}
          className="rounded-2xl border border-white/10 bg-[#07111f] px-3 py-3 text-base font-medium text-white"
          placeholder="วางลิงก์ watch, youtu.be, shorts หรือโค้ดฝัง"
        />
      </label>
      {formError ? (
        <p role="alert" className="text-sm font-semibold text-warn">
          {formError}
        </p>
      ) : null}
      <button
        type="submit"
        className="min-h-12 rounded-full bg-gradient-to-r from-violet-600 to-purple-500 text-base font-semibold text-white"
      >
        ฝังคลิป
      </button>
    </form>
  );
}

function SampleNotice() {
  return (
    <p className="mt-3 rounded-2xl border border-amber-300/30 bg-amber-400/10 px-4 py-3 text-sm font-semibold text-amber-100">
      ตัวอย่าง — ยังไม่ได้ต่อ Neon คลิปนี้ยังไม่แชร์ข้ามเครื่อง
    </p>
  );
}

function OfflineBanner() {
  return (
    <p role="status" className="mt-3 rounded-2xl bg-warn-bg px-4 py-3 text-sm font-semibold text-warn">
      ออฟไลน์อยู่ — ยังไม่ได้เชื่อมต่ออินเทอร์เน็ต คลิปจะเล่นไม่ได้จนกว่าจะกลับมาออนไลน์
    </p>
  );
}

function EmptyPanel({ title, message }: { title: string; message: string }) {
  return (
    <section className="pt-10 text-center">
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="mt-2 text-base text-slate-400">{message}</p>
    </section>
  );
}

function TabBar({
  tab,
  onHome,
  onCourses,
  onInbox,
  onProfile,
}: {
  tab: Tab;
  onHome: () => void;
  onCourses: () => void;
  onInbox: () => void;
  onProfile: () => void;
}) {
  const items = [
    { id: "home" as const, label: "Home", icon: <HomeIcon />, onClick: onHome },
    { id: "courses" as const, label: "Courses", icon: <BookIcon />, onClick: onCourses },
    { id: "inbox" as const, label: "Inbox", icon: <MailIcon />, onClick: onInbox },
    { id: "profile" as const, label: "Profile", icon: <UserIcon />, onClick: onProfile },
  ];
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-[#0b1224]/95 backdrop-blur">
      <div className="mx-auto grid max-w-md grid-cols-4 px-2 pb-[max(0.4rem,env(safe-area-inset-bottom))] pt-1">
        {items.map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              className={`flex min-h-14 flex-col items-center justify-center gap-1 text-[11px] font-medium ${
                active ? "text-white" : "text-slate-500"
              }`}
              aria-current={active ? "page" : undefined}
              onClick={item.onClick}
            >
              {item.icon}
              {item.label}
            </button>
          );
        })}
      </div>
    </nav>
  );
}

function ArrowLeft() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M15 5 8 12l7 7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function HomeIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1v-8Z" />
    </svg>
  );
}

function BookIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M5 5.5A2.5 2.5 0 0 1 7.5 3H20v16H7.5A2.5 2.5 0 0 0 5 21.5V5.5Z" />
      <path d="M5 19.5A2.5 2.5 0 0 1 7.5 17H20" />
    </svg>
  );
}

function MailIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m4 7 8 6 8-6" />
    </svg>
  );
}

function UserIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <circle cx="12" cy="8" r="3" />
      <path d="M5 19c1.5-3 4-4.5 7-4.5S17.5 16 19 19" />
    </svg>
  );
}
