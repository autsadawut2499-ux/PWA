"use client";

import { useState } from "react";
import { formatDueDate } from "@/lib/homework-store";

type ThaiDatePickerProps = {
  value: string; // YYYY-MM-DD
  onChange: (isoDate: string) => void;
};

const THAI_FULL_MONTHS = [
  "มกราคม",
  "กุมภาพันธ์",
  "มีนาคม",
  "เมษายน",
  "พฤษภาคม",
  "มิถุนายน",
  "กรกฎาคม",
  "สิงหาคม",
  "กันยายน",
  "ตุลาคม",
  "พฤศจิกายน",
  "ธันวาคม",
];

const THAI_WEEKDAYS = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];

function parseIso(value: string): { year: number; month: number; day: number } | null {
  const parts = value.split("-").map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return null;
  return { year: parts[0], month: parts[1] - 1, day: parts[2] };
}

function toIso(year: number, month: number, day: number): string {
  const m = String(month + 1).padStart(2, "0");
  const d = String(day).padStart(2, "0");
  return `${year}-${m}-${d}`;
}

export function ThaiDatePicker({ value, onChange }: ThaiDatePickerProps) {
  const now = new Date();
  const initial = parseIso(value);
  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState(initial?.year ?? now.getFullYear());
  const [viewMonth, setViewMonth] = useState(initial?.month ?? now.getMonth());

  const todayIso = toIso(now.getFullYear(), now.getMonth(), now.getDate());
  const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  const cells: Array<number | null> = [
    ...Array.from({ length: firstDayOfWeek }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  function prevMonth() {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  }

  function nextMonth() {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  }

  function selectDay(day: number) {
    onChange(toIso(viewYear, viewMonth, day));
    setOpen(false);
  }

  return (
    <div className="relative">
      <button
        type="button"
        className="flex min-h-11 w-full items-center justify-between rounded-2xl border border-white/10 bg-[#07111f] px-3 text-left text-sm font-medium text-white"
        aria-expanded={open}
        onClick={() => {
          const parsed = parseIso(value);
          if (parsed) {
            setViewYear(parsed.year);
            setViewMonth(parsed.month);
          }
          setOpen((v) => !v);
        }}
      >
        <span className={value ? "text-white" : "text-slate-500"}>
          {value ? formatDueDate(value) : "เลือกวันที่ส่ง"}
        </span>
        <svg
          viewBox="0 0 24 24"
          className="h-4 w-4 shrink-0 text-cyan-300"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          aria-hidden="true"
        >
          <rect x="3" y="4" width="18" height="17" rx="3" />
          <path d="M8 2v4M16 2v4M3 10h18" />
        </svg>
      </button>

      {open ? (
        <div className="mt-2 rounded-2xl border border-cyan-400/35 bg-[#07111f] p-3 shadow-[0_12px_32px_rgba(0,0,0,0.5)]">
          <div className="flex items-center justify-between gap-2 pb-2">
            <button
              type="button"
              className="grid h-8 w-8 place-items-center rounded-full border border-white/10 bg-[#0c1830] text-sm font-bold text-white"
              aria-label="เดือนก่อนหน้า"
              onClick={prevMonth}
            >
              ‹
            </button>
            <span className="text-sm font-semibold text-white">
              {THAI_FULL_MONTHS[viewMonth]} {viewYear + 543}
            </span>
            <button
              type="button"
              className="grid h-8 w-8 place-items-center rounded-full border border-white/10 bg-[#0c1830] text-sm font-bold text-white"
              aria-label="เดือนถัดไป"
              onClick={nextMonth}
            >
              ›
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-slate-400">
            {THAI_WEEKDAYS.map((day) => (
              <span key={day} className="py-1">
                {day}
              </span>
            ))}
          </div>

          <div className="mt-1 grid grid-cols-7 gap-1 text-center">
            {cells.map((day, index) => {
              if (day === null) {
                return <span key={`empty-${index}`} className="h-9" />;
              }
              const iso = toIso(viewYear, viewMonth, day);
              const isSelected = iso === value;
              const isToday = iso === todayIso;
              return (
                <button
                  key={iso}
                  type="button"
                  className={`grid h-9 w-full place-items-center rounded-xl text-xs font-semibold transition-colors ${
                    isSelected
                      ? "bg-cyan-400 text-[#041018]"
                      : isToday
                        ? "border border-cyan-400/60 bg-cyan-400/15 text-cyan-200"
                        : "text-slate-200 hover:bg-white/10"
                  }`}
                  onClick={() => selectDay(day)}
                >
                  {day}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}
