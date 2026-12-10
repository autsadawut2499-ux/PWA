"use client";

import { useEffect, useState, type ReactNode } from "react";
import { DocumentsView } from "@/components/documents-view";
import { HomeworkView } from "@/components/homework-view";
import { PersonalNotesView } from "@/components/personal-notes-view";
import { TimetableView } from "@/components/timetable-view";
import { APP_CONFIG } from "@/lib/config";

export type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

type ProfilePanelProps = {
  installPrompt: BeforeInstallPromptEvent | null;
  isInstalled: boolean;
  onInstalled: () => void;
  onPromptUsed: () => void;
  adminOpen: boolean;
  onToggleAdmin: () => void;
  adminPanel: ReactNode;
  onDetailChange?: (open: boolean) => void;
};

export function ProfilePanel({
  installPrompt,
  isInstalled,
  onInstalled,
  onPromptUsed,
  adminOpen,
  onToggleAdmin,
  adminPanel,
  onDetailChange,
}: ProfilePanelProps) {
  const [installHint, setInstallHint] = useState<string | null>(null);
  const [subView, setSubView] = useState<
    "timetable" | "homework" | "notes" | "documents" | null
  >(null);

  useEffect(() => {
    const isChatPage = subView !== null;
    onDetailChange?.(isChatPage);
    return () => onDetailChange?.(false);
  }, [subView, onDetailChange]);

  if (subView === "timetable") {
    return <TimetableView onBack={() => setSubView(null)} />;
  }
  if (subView === "homework") {
    return <HomeworkView onBack={() => setSubView(null)} />;
  }
  if (subView === "notes") {
    return <PersonalNotesView onBack={() => setSubView(null)} />;
  }
  if (subView === "documents") {
    return <DocumentsView onBack={() => setSubView(null)} />;
  }

  async function handleInstall() {
    if (installPrompt) {
      setInstallHint(null);
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice.outcome === "accepted") {
        onInstalled();
      } else {
        onPromptUsed();
      }
      return;
    }

    const ua = window.navigator.userAgent;
    const isIos =
      /iPad|iPhone|iPod/.test(ua) ||
      (window.navigator.platform === "MacIntel" && window.navigator.maxTouchPoints > 1);

    if (isIos) {
      setInstallHint(
        'บน iOS Safari: กดปุ่ม Share (แชร์) ด้านล่างหน้าจอ แล้วเลือก "Add to Home Screen" (เพิ่มไปยังหน้าจอโฮม)',
      );
    } else {
      setInstallHint(
        'เปิดเมนูของเบราว์เซอร์ (จุด 3 จุด) แล้วเลือก "Install app" หรือ "เพิ่มไปยังหน้าจอโฮม"',
      );
    }
  }

  return (
    <section aria-label="โปรไฟล์" className="pt-6">
      <div className="flex flex-col items-center rounded-3xl border border-cyan-400/40 bg-[#0c1830] px-5 py-8 text-center shadow-[0_0_24px_rgba(34,211,238,0.16)]">
        <div className="h-36 w-36 overflow-hidden rounded-full border-2 border-cyan-400/80 shadow-[0_0_20px_rgba(34,211,238,0.3)]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={APP_CONFIG.profileImage}
            alt={APP_CONFIG.name}
            className="h-full w-full object-cover object-top"
          />
        </div>
        <h2
          className="mt-5 bg-gradient-to-r from-white to-cyan-300 bg-clip-text text-2xl font-extrabold tracking-tight text-transparent"
          style={{ fontFamily: "var(--font-display), sans-serif" }}
        >
          {APP_CONFIG.name}
        </h2>
        <p className="mt-2 rounded-full bg-cyan-400/15 px-4 py-1.5 text-sm font-semibold text-cyan-100">
          {APP_CONFIG.school}
        </p>

        <div className="mt-6 flex w-full flex-col gap-3">
          {isInstalled ? (
            <p className="rounded-full border border-emerald-400/35 bg-emerald-400/15 px-4 py-2.5 text-sm font-semibold text-emerald-200">
              ติดตั้งแอปบนเครื่องแล้ว
            </p>
          ) : (
            <button
              type="button"
              className="min-h-12 w-full rounded-full bg-gradient-to-r from-cyan-500 to-sky-500 px-5 text-base font-semibold text-[#041018] shadow-[0_8px_20px_rgba(34,211,238,0.3)]"
              onClick={() => void handleInstall()}
            >
              ติดตั้งแอปลงมือถือ
            </button>
          )}
          <button
            type="button"
            className="min-h-12 w-full rounded-full bg-gradient-to-r from-violet-600 to-purple-500 px-5 text-base font-semibold text-white shadow-[0_8px_20px_rgba(124,58,237,0.45)]"
            aria-expanded={adminOpen}
            onClick={onToggleAdmin}
          >
            สร้างคลังวิดีโอ
          </button>
          {installHint ? (
            <p className="rounded-2xl border border-white/10 bg-[#07111f] px-4 py-3 text-left text-sm leading-relaxed text-slate-200">
              {installHint}
            </p>
          ) : null}
        </div>
      </div>
      {adminPanel}

      <div className="mt-4 grid grid-cols-2 gap-3 pb-16">
        <button
          type="button"
          className="flex min-h-28 cursor-pointer flex-col items-center justify-center gap-2 rounded-3xl border border-cyan-400/50 bg-[#0c1830] px-3 py-4 text-center shadow-[0_0_16px_rgba(34,211,238,0.16)] transition-transform active:scale-[0.98]"
          onClick={() => setSubView("timetable")}
        >
          <TimetableIcon />
          <span className="text-sm font-semibold text-white">ตารางเรียน</span>
        </button>
        <button
          type="button"
          className="flex min-h-28 cursor-pointer flex-col items-center justify-center gap-2 rounded-3xl border border-violet-400/50 bg-[#0c1830] px-3 py-4 text-center shadow-[0_0_16px_rgba(167,139,250,0.18)] transition-transform active:scale-[0.98]"
          onClick={() => setSubView("homework")}
        >
          <HomeworkIcon />
          <span className="text-sm font-semibold text-white">บันทึกส่งงาน</span>
        </button>
        <button
          type="button"
          className="flex min-h-28 cursor-pointer flex-col items-center justify-center gap-2 rounded-3xl border border-emerald-400/50 bg-[#0c1830] px-3 py-4 text-center shadow-[0_0_16px_rgba(52,211,153,0.16)] transition-transform active:scale-[0.98]"
          onClick={() => setSubView("notes")}
        >
          <PersonalNoteIcon />
          <span className="text-sm font-semibold text-white">บันทึกส่วนตัว</span>
        </button>
        <button
          type="button"
          className="flex min-h-28 cursor-pointer flex-col items-center justify-center gap-2 rounded-3xl border border-amber-400/50 bg-[#0c1830] px-3 py-4 text-center shadow-[0_0_16px_rgba(251,191,36,0.16)] transition-transform active:scale-[0.98]"
          onClick={() => setSubView("documents")}
        >
          <DocumentVaultIcon />
          <span className="text-sm font-semibold text-white">ที่เก็บเอกสาร</span>
        </button>
      </div>
    </section>
  );
}

function DocumentVaultIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-8 w-8 text-amber-300"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6Z" />
      <path d="M8 13h8M8 16h5" />
    </svg>
  );
}

function PersonalNoteIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-8 w-8 text-emerald-300"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M5 4h11l3 3v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Z" />
      <path d="M8 10h8M8 14h8M8 18h5" />
    </svg>
  );
}

function HomeworkIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-8 w-8 text-violet-300"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M9 4h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z" />
      <path d="M9 2h6v4H9V2Z" />
      <path d="m10 12 1.5 1.5L14.5 10M10 17h4" />
    </svg>
  );
}

function TimetableIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-8 w-8 text-cyan-300"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="4" width="18" height="17" rx="3" />
      <path d="M8 2v4M16 2v4M3 10h18M9 10v11M15 10v11M3 15.5h18" />
    </svg>
  );
}
