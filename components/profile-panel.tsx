"use client";

import { useState, type ReactNode } from "react";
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
};

export function ProfilePanel({
  installPrompt,
  isInstalled,
  onInstalled,
  onPromptUsed,
  adminOpen,
  onToggleAdmin,
  adminPanel,
}: ProfilePanelProps) {
  const [installHint, setInstallHint] = useState<string | null>(null);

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
            + Admin
          </button>
          {installHint ? (
            <p className="rounded-2xl border border-white/10 bg-[#07111f] px-4 py-3 text-left text-sm leading-relaxed text-slate-200">
              {installHint}
            </p>
          ) : null}
        </div>
      </div>
      {adminPanel}
    </section>
  );
}
