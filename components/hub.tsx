"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { AdminPanel } from "@/components/admin-panel";
import { AiChatDock } from "@/components/ai-chat-dock";
import { InboxPanel } from "@/components/inbox-panel";
import { MusicPanel } from "@/components/music-panel";
import { ProfilePanel, type BeforeInstallPromptEvent } from "@/components/profile-panel";
import { OfflineBanner, SampleNotice } from "@/components/status-banners";
import { SubjectIcon } from "@/components/subject-icons";
import { SubjectScreen } from "@/components/subject-screen";
import { TabBar, type AppTab } from "@/components/tab-bar";
import {
  addSharedClip,
  deleteSharedClip,
  feedServerSnapshot,
  feedSnapshot,
  subscribeFeed,
  updateSharedClip,
} from "@/lib/clip-feed";
import { APP_CONFIG, getSubjectStyle } from "@/lib/config";
import type { FeedClip } from "@/lib/feed-clip";
import type { Subject } from "@/lib/types";
import { parseYouTubeId } from "@/lib/youtube-id";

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

function subscribeStandalone(onStoreChange: () => void) {
  const media = window.matchMedia("(display-mode: standalone)");
  media.addEventListener("change", onStoreChange);
  return () => media.removeEventListener("change", onStoreChange);
}

function standaloneSnapshot() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function standaloneServerSnapshot() {
  return false;
}

export function Hub({ subjects }: { subjects: Subject[] }) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [tab, setTab] = useState<AppTab>("profile");
  const [profileDetailOpen, setProfileDetailOpen] = useState(false);
  const [selectedSubjectId, setSelectedSubjectId] = useState<string | null>(null);
  const [activeClipId, setActiveClipId] = useState<string | null>(null);
  const [reloadKeys, setReloadKeys] = useState<Record<string, number>>({});
  const [adminOpen, setAdminOpen] = useState(false);
  const [adminSubjectId, setAdminSubjectId] = useState(subjects[0]?.id ?? "");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [source, setSource] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [musicFormOpen, setMusicFormOpen] = useState(false);
  const [musicSource, setMusicSource] = useState("");
  const [musicFormError, setMusicFormError] = useState<string | null>(null);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installedNow, setInstalledNow] = useState(false);

  const standalone = useSyncExternalStore(
    subscribeStandalone,
    standaloneSnapshot,
    standaloneServerSnapshot,
  );
  const isInstalled = standalone || installedNow;
  const online = useSyncExternalStore(subscribeOnline, onlineSnapshot, onlineServerSnapshot);
  const feed = useSyncExternalStore(subscribeFeed, feedSnapshot, feedServerSnapshot);

  useEffect(() => {
    function onBeforeInstallPrompt(event: Event) {
      event.preventDefault();
      setInstallPrompt(event as BeforeInstallPromptEvent);
    }

    function onAppInstalled() {
      setInstalledNow(true);
      setInstallPrompt(null);
    }

    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    window.addEventListener("appinstalled", onAppInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  const selected = subjects.find((subject) => subject.id === selectedSubjectId) ?? null;
  const selectedClips = selected
    ? feed.clips
        .filter((clip) => clip.subjectId === selected.id)
        .sort((left, right) => left.sortOrder - right.sortOrder)
    : [];
  const musicClips = feed.clips
    .filter((clip) => clip.subjectId === APP_CONFIG.musicSubjectId)
    .sort((left, right) => left.sortOrder - right.sortOrder);

  function scrollTop(behavior: ScrollBehavior = "smooth") {
    scrollRef.current?.scrollTo({ top: 0, behavior });
    window.scrollTo({ top: 0, behavior });
  }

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
    scrollTop("smooth");
  }

  function showMusic() {
    setSelectedSubjectId(null);
    setActiveClipId(null);
    setTab("music");
    scrollTop("smooth");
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

  function retryClip(clipId: string) {
    setReloadKeys((current) => ({ ...current, [clipId]: (current[clipId] ?? 0) + 1 }));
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
      description: description.trim(),
      youtubeId,
    })
      .then((clip) => {
        setTitle("");
        setDescription("");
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

  function embedMusic(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const youtubeId = parseYouTubeId(musicSource);
    if (!youtubeId) {
      setMusicFormError(
        "ไม่พบรหัสวิดีโอจากลิงก์หรือโค้ดที่วางมา ลองวางลิงก์ YouTube หรือโค้ด iframe อีกครั้ง",
      );
      setStatusMessage(null);
      return;
    }

    void addSharedClip({
      subjectId: APP_CONFIG.musicSubjectId,
      title: "Music",
      description: "",
      youtubeId,
    })
      .then((clip) => {
        setMusicSource("");
        setMusicFormError(null);
        setMusicFormOpen(false);
        setActiveClipId(clip.id);
        setStatusMessage(
          clip.sample ? "เก็บเพลงเป็นตัวอย่างบนเครื่องนี้ ยังไม่ได้แชร์" : "เพิ่มเพลงแล้ว",
        );
        window.setTimeout(() => {
          document.getElementById(`clip-${clip.id}`)?.scrollIntoView({
            behavior: "smooth",
            block: "center",
          });
        }, 60);
      })
      .catch((error: unknown) => {
        setMusicFormError(error instanceof Error ? error.message : "เพิ่มเพลงไม่สำเร็จ");
      });
  }

  async function updateClip(
    clip: FeedClip,
    input: { title: string; description: string; youtubeId: string },
  ) {
    await updateSharedClip(clip, input);
    setStatusMessage(clip.sample ? "แก้ไขคลิปตัวอย่างแล้ว" : "บันทึกการแก้ไขคลิปแล้ว");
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

  const adminPanelNode = (
    <AdminPanel
      open={adminOpen}
      subjects={subjects}
      adminSubjectId={adminSubjectId}
      title={title}
      description={description}
      source={source}
      formError={formError}
      onSubject={setAdminSubjectId}
      onTitle={setTitle}
      onDescription={setDescription}
      onSource={setSource}
      onSubmit={embedClip}
    />
  );

  return (
    <div className="min-h-dvh w-full sm:flex sm:items-center sm:justify-center sm:px-4 sm:py-5">
      <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col sm:h-[min(852px,calc(100dvh-2.5rem))] sm:min-h-0 sm:w-[393px] sm:max-w-none sm:overflow-hidden sm:rounded-[3rem] sm:border-[10px] sm:border-[#182235] sm:bg-[#07111f] sm:shadow-[0_24px_80px_rgba(0,0,0,0.65),0_0_0_1px_rgba(255,255,255,0.12)]">
        <div
          className="hidden shrink-0 items-center justify-center bg-[#07111f] pb-1 pt-2.5 sm:flex"
          aria-hidden="true"
        >
          <div className="h-5 w-24 rounded-full bg-black/80 ring-1 ring-white/10" />
        </div>

        <div ref={scrollRef} className="flex flex-1 flex-col sm:overflow-y-auto">
          {selected ? (
            <SubjectScreen
              subject={selected}
              clips={selectedClips}
              activeClipId={activeClipId}
              reloadKeys={reloadKeys}
              online={online}
              onBack={showHome}
              onFocus={focusClip}
              onRetry={retryClip}
              onUpdate={updateClip}
              onDelete={deleteClip}
              sampleMode={feed.mode === "sample" && feed.status === "ready"}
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
                    {APP_CONFIG.name}
                  </h1>
                </div>
                {!online ? <OfflineBanner /> : null}
                {feed.mode === "sample" && feed.status === "ready" ? <SampleNotice /> : null}
                {statusMessage ? (
                  <p role="status" className="mt-3 text-sm font-semibold text-cyan-200">
                    {statusMessage}
                  </p>
                ) : null}
              </header>

              <main className="flex-1 px-4 pb-28 sm:pb-6">
                {tab === "home" ? (
                  <section aria-label="วิชาเรียนทั้งหมด" className="pt-3">
                    <ul className="grid grid-cols-2 gap-3">
                      {subjects.map((subject) => {
                        const count = feed.clips.filter(
                          (clip) => clip.subjectId === subject.id,
                        ).length;
                        const look = getSubjectStyle(subject.id);
                        return (
                          <li key={subject.id}>
                            <button
                              type="button"
                              className={`flex min-h-44 w-full cursor-pointer flex-col items-center rounded-3xl border bg-[#0c1830] px-3 py-4 text-center transition-transform active:scale-[0.98] ${look.ring}`}
                              onClick={() => {
                                setSelectedSubjectId(subject.id);
                                setActiveClipId(null);
                                scrollTop("auto");
                              }}
                            >
                              <SubjectIcon id={subject.id} className={`h-14 w-14 ${look.icon}`} />
                              <span className="mt-3 text-[15px] font-semibold leading-snug">
                                {subject.name}
                              </span>
                              <span
                                className={`mt-3 rounded-full px-3 py-1 text-xs font-semibold ${look.pill}`}
                              >
                                {count} วิดีโอ
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                ) : null}

                {tab === "music" ? (
                  <MusicPanel
                    clips={musicClips}
                    activeClipId={activeClipId}
                    reloadKeys={reloadKeys}
                    formOpen={musicFormOpen}
                    source={musicSource}
                    formError={musicFormError}
                    onToggleForm={() => {
                      setMusicFormError(null);
                      setMusicFormOpen((open) => !open);
                    }}
                    onSource={setMusicSource}
                    onSubmit={embedMusic}
                    onRetry={retryClip}
                    onDelete={deleteClip}
                  />
                ) : null}

                {tab === "inbox" ? <InboxPanel /> : null}

                {tab === "profile" ? (
                  <ProfilePanel
                    installPrompt={installPrompt}
                    isInstalled={isInstalled}
                    onInstalled={() => {
                      setInstalledNow(true);
                      setInstallPrompt(null);
                    }}
                    onPromptUsed={() => setInstallPrompt(null)}
                    adminOpen={adminOpen}
                    onToggleAdmin={toggleAdmin}
                    adminPanel={adminPanelNode}
                    onDetailChange={setProfileDetailOpen}
                  />
                ) : null}
              </main>
            </>
          )}
        </div>

        {tab === "profile" && profileDetailOpen && !selected ? <AiChatDock /> : null}

        {!selected ? (
          <TabBar
            tab={tab}
            onHome={showHome}
            onMusic={showMusic}
            onInbox={() => {
              setSelectedSubjectId(null);
              setTab("inbox");
            }}
            onProfile={() => {
              setSelectedSubjectId(null);
              setTab("profile");
            }}
          />
        ) : null}
      </div>
    </div>
  );
}
