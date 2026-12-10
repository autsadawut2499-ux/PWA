"use client";

import { useEffect, useState, type ChangeEvent } from "react";
import { deleteTimetable, fetchTimetable, saveTimetable } from "@/lib/timetable-api";

type TimetableViewProps = {
  onBack: () => void;
};

function compressTimetableImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("อ่านไฟล์รูปไม่สำเร็จ"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("ไฟล์รูปภาพไม่ถูกต้อง"));
      img.onload = () => {
        const maxSide = 1800;
        const longest = Math.max(img.width, img.height);
        const scale = longest > maxSide ? maxSide / longest : 1;
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("ประมวลผลรูปไม่สำเร็จ"));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", 0.88));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function TimetableView({ onBack }: TimetableViewProps) {
  const [imageData, setImageData] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    let active = true;
    void fetchTimetable()
      .then((data) => {
        if (active) setImageData(data);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("กรุณาเลือกไฟล์รูปภาพเท่านั้น");
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const compressed = await compressTimetableImage(file);
      const saved = await saveTimetable(compressed);
      setImageData(saved);
      setZoom(1);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "บันทึกรูปตารางเรียนไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    const confirmed = window.confirm("ลบรูปตารางเรียนนี้?");
    if (!confirmed) return;
    setBusy(true);
    setError(null);
    try {
      await deleteTimetable();
      setImageData(null);
      setZoom(1);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "ลบรูปตารางเรียนไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-label="ตารางเรียน" className="pt-3 pb-6">
      <div className="flex items-center gap-2">
        <button
          type="button"
          className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/10 bg-[#0c1830] text-white"
          aria-label="กลับหน้าโปรไฟล์"
          onClick={onBack}
        >
          <svg
            viewBox="0 0 24 24"
            className="h-5 w-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <path d="M15 5 8 12l7 7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <h2 className="min-w-0 flex-1 truncate rounded-full border border-white/15 bg-white/5 px-3 py-2 text-center text-sm font-semibold text-white">
          ตารางเรียน
        </h2>
        <div className="h-10 w-10 shrink-0" aria-hidden="true" />
      </div>

      {error ? (
        <p role="alert" className="mt-3 text-center text-xs font-semibold text-warn">
          {error}
        </p>
      ) : null}

      {loading ? (
        <div className="mt-4 aspect-[3/4] w-full animate-pulse rounded-3xl border border-white/10 bg-[#0c1830]" />
      ) : imageData ? (
        <div className="mt-4 flex flex-col gap-3">
          <div className="flex items-center justify-end gap-1.5">
            <button
              type="button"
              className="grid h-8 w-8 place-items-center rounded-full border border-white/15 bg-[#0c1830] text-sm font-bold text-white disabled:opacity-40"
              aria-label="ย่อ"
              disabled={zoom <= 1}
              onClick={() => setZoom((z) => Math.max(1, Number((z - 0.5).toFixed(1))))}
            >
              −
            </button>
            <button
              type="button"
              className="min-w-12 rounded-full border border-white/15 bg-[#0c1830] px-2.5 py-1 text-xs font-semibold text-cyan-200"
              onClick={() => setZoom((z) => (z === 1 ? 2 : 1))}
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              className="grid h-8 w-8 place-items-center rounded-full border border-white/15 bg-[#0c1830] text-sm font-bold text-white disabled:opacity-40"
              aria-label="ขยาย"
              disabled={zoom >= 3}
              onClick={() => setZoom((z) => Math.min(3, Number((z + 0.5).toFixed(1))))}
            >
              +
            </button>
          </div>

          <div
            className={`w-full overflow-auto rounded-3xl border border-cyan-400/35 bg-[#0c1830] shadow-[0_0_20px_rgba(34,211,238,0.14)] ${
              zoom > 1 ? "max-h-[75dvh]" : ""
            }`}
            style={{ touchAction: "pinch-zoom pan-x pan-y" }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={imageData}
              alt="ตารางเรียน"
              className={`block h-auto select-none object-contain ${
                zoom > 1 ? "max-w-none cursor-zoom-out" : "w-full cursor-zoom-in"
              }`}
              style={zoom > 1 ? { width: `${zoom * 100}%` } : undefined}
              onClick={() => setZoom((z) => (z === 1 ? 2 : 1))}
            />
          </div>

          <div className="flex gap-2">
            <label className="flex min-h-11 flex-1 cursor-pointer items-center justify-center rounded-full bg-gradient-to-r from-cyan-500 to-sky-500 text-sm font-semibold text-[#041018]">
              {busy ? "กำลังบันทึก..." : "แก้ไข"}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                disabled={busy}
                onChange={(event) => void handleFileChange(event)}
              />
            </label>
            <button
              type="button"
              disabled={busy}
              className="min-h-11 rounded-full border border-rose-400/35 bg-rose-500/10 px-5 text-sm font-semibold text-rose-300 disabled:opacity-50"
              onClick={() => void handleDelete()}
            >
              ลบ
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-4 flex aspect-[3/4] w-full items-center justify-center rounded-3xl border border-dashed border-cyan-400/40 bg-[#0c1830] p-6">
          <label className="flex min-h-12 w-full cursor-pointer items-center justify-center rounded-full bg-gradient-to-r from-cyan-500 to-sky-500 px-5 text-sm font-semibold text-[#041018] shadow-[0_8px_20px_rgba(34,211,238,0.3)]">
            {busy ? "กำลังอัปโหลด..." : "อัปโหลดรูปภาพตารางเรียน"}
            <input
              type="file"
              accept="image/*"
              className="hidden"
              disabled={busy}
              onChange={(event) => void handleFileChange(event)}
            />
          </label>
        </div>
      )}
    </section>
  );
}
