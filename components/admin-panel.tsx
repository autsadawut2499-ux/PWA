"use client";

import type { FormEvent } from "react";
import type { Subject } from "@/lib/types";

type AdminPanelProps = {
  open: boolean;
  subjects: Subject[];
  adminSubjectId: string;
  title: string;
  description: string;
  source: string;
  formError: string | null;
  onSubject: (value: string) => void;
  onTitle: (value: string) => void;
  onDescription: (value: string) => void;
  onSource: (value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
};

export function AdminPanel({
  open,
  subjects,
  adminSubjectId,
  title,
  description,
  source,
  formError,
  onSubject,
  onTitle,
  onDescription,
  onSource,
  onSubmit,
}: AdminPanelProps) {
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
      <label className="flex flex-col gap-2 text-sm font-semibold" htmlFor="admin-source">
        ลิงก์วิดีโอ YouTube
        <textarea
          id="admin-source"
          value={source}
          onChange={(event) => onSource(event.target.value)}
          rows={3}
          className="rounded-2xl border border-white/10 bg-[#07111f] px-3 py-3 text-base font-medium text-white"
          placeholder="วางลิงก์ YouTube (watch, youtu.be, shorts) หรือโค้ด iframe"
        />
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
      <label className="flex flex-col gap-2 text-sm font-semibold" htmlFor="admin-description">
        คำอธิบายสั้นๆ
        <textarea
          id="admin-description"
          value={description}
          onChange={(event) => onDescription(event.target.value)}
          rows={2}
          maxLength={500}
          className="rounded-2xl border border-white/10 bg-[#07111f] px-3 py-3 text-base font-medium text-white"
          placeholder="สรุปเนื้อหาสั้นๆ (ไม่บังคับ)"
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
        บันทึกและฝังคลิป
      </button>
    </form>
  );
}
