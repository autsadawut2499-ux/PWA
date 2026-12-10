"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  createPersonalNote,
  deletePersonalNote,
  fetchPersonalNotes,
  formatThaiDateFull,
  formatThaiDateShort,
  loadPersonalNotes,
  savePersonalNotes,
  updatePersonalNote,
  type PersonalNote,
} from "@/lib/personal-notes-store";

type PersonalNotesViewProps = {
  onBack: () => void;
};

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const paragraphs = text.replace(/\r\n/g, "\n").split("\n");
  const lines: string[] = [];

  for (const paragraph of paragraphs) {
    if (paragraph.trim() === "") {
      lines.push("");
      continue;
    }

    let current = "";
    const chars = Array.from(paragraph);
    for (const ch of chars) {
      const test = current + ch;
      if (ctx.measureText(test).width > maxWidth && current.length > 0) {
        lines.push(current);
        current = ch === " " ? "" : ch;
      } else {
        current = test;
      }
    }
    if (current.length > 0) {
      lines.push(current);
    }
  }

  return lines.length > 0 ? lines : [""];
}

function exportNoteToPng(note: PersonalNote) {
  const width = 1080;
  const padX = 96;
  const padTop = 96;
  const padBottom = 108;
  const contentWidth = width - padX * 2;
  const fontFamily =
    '"Sarabun", "Noto Sans Thai", "Tahoma", system-ui, -apple-system, sans-serif';

  const measureCanvas = document.createElement("canvas");
  const mctx = measureCanvas.getContext("2d");
  if (!mctx) return;

  mctx.font = `700 44px ${fontFamily}`;
  const titleLines = wrapCanvasText(mctx, note.title || "บันทึกส่วนตัว", contentWidth);

  mctx.font = `400 32px ${fontFamily}`;
  const bodyLines = wrapCanvasText(mctx, note.content || "", contentWidth);

  const titleLineHeight = 60;
  const bodyLineHeight = 54;
  const dateBlockHeight = 54;
  const headerGap = 36;
  const minBodyLines = Math.max(bodyLines.length, 6);

  const height = Math.max(
    1350,
    padTop +
      dateBlockHeight +
      titleLines.length * titleLineHeight +
      headerGap +
      minBodyLines * bodyLineHeight +
      padBottom,
  );

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Soft outer backdrop
  ctx.fillStyle = "#eef2f7";
  ctx.fillRect(0, 0, width, height);

  // White letter paper card
  const paperMargin = 36;
  const paperX = paperMargin;
  const paperY = paperMargin;
  const paperW = width - paperMargin * 2;
  const paperH = height - paperMargin * 2;

  ctx.save();
  ctx.shadowColor = "rgba(15, 23, 42, 0.12)";
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  ctx.fillStyle = "#fffdf9";
  ctx.beginPath();
  ctx.roundRect(paperX, paperY, paperW, paperH, 28);
  ctx.fill();
  ctx.restore();

  // Subtle paper border
  ctx.strokeStyle = "#e2e8f0";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(paperX, paperY, paperW, paperH, 28);
  ctx.stroke();

  // Date (top-right, Thai BE)
  let y = padTop + 12;
  ctx.fillStyle = "#64748b";
  ctx.font = `500 26px ${fontFamily}`;
  ctx.textAlign = "right";
  ctx.fillText(`วันที่ ${formatThaiDateFull(note.createdAt)}`, width - padX, y);

  // Title
  y += dateBlockHeight;
  ctx.textAlign = "left";
  ctx.fillStyle = "#0f172a";
  ctx.font = `700 44px ${fontFamily}`;
  for (const line of titleLines) {
    ctx.fillText(line, padX, y);
    y += titleLineHeight;
  }

  // Divider line under title
  y += 6;
  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(padX, y);
  ctx.lineTo(width - padX, y);
  ctx.stroke();

  // Body lines with subtle stationery ruled lines
  y += headerGap + 24;
  ctx.font = `400 32px ${fontFamily}`;
  for (let i = 0; i < minBodyLines; i += 1) {
    const lineY = y + i * bodyLineHeight;
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(padX, lineY + 14);
    ctx.lineTo(width - padX, lineY + 14);
    ctx.stroke();

    const text = bodyLines[i];
    if (text) {
      ctx.fillStyle = "#1e293b";
      ctx.fillText(text, padX, lineY);
    }
  }

  const safeTitle = (note.title || "personal-note")
    .trim()
    .replace(/[\\/:*?"<>|]+/g, "")
    .slice(0, 40);
  const link = document.createElement("a");
  link.download = `${safeTitle || "personal-note"}.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
}

export function PersonalNotesView({ onBack }: PersonalNotesViewProps) {
  const [notes, setNotes] = useState<PersonalNote[]>(() => loadPersonalNotes());
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editContent, setEditContent] = useState("");
  const [editError, setEditError] = useState<string | null>(null);
  const [exportStatus, setExportStatus] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchPersonalNotes()
      .then((res) => {
        if (!active) return;
        if (res.mode === "neon") {
          setNotes(res.notes);
          savePersonalNotes(res.notes);
        }
      })
      .catch(() => {
        // fallback to cached localStorage notes
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  function persist(next: PersonalNote[]) {
    setNotes(next);
    savePersonalNotes(next);
  }

  async function handleAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanTitle = title.trim();
    const cleanContent = content.trim();
    if (!cleanTitle) {
      setFormError("กรุณาใส่ชื่อเรื่องก่อนบันทึก");
      return;
    }
    if (!cleanContent) {
      setFormError("กรุณาเขียนโน้ตก่อนบันทึก");
      return;
    }

    setBusy(true);
    setFormError(null);
    try {
      const created = await createPersonalNote({
        title: cleanTitle,
        content: cleanContent,
      });
      persist([created, ...notes]);
      setTitle("");
      setContent("");
      setFormOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "บันทึกส่วนตัวไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  }

  function openDetail(note: PersonalNote) {
    setSelectedId(note.id);
    setEditing(false);
    setEditError(null);
    setExportStatus(null);
  }

  function startEdit(note: PersonalNote) {
    setEditTitle(note.title);
    setEditContent(note.content);
    setEditError(null);
    setExportStatus(null);
    setEditing(true);
  }

  async function handleSaveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedId) return;
    const cleanTitle = editTitle.trim();
    const cleanContent = editContent.trim();
    if (!cleanTitle) {
      setEditError("กรุณาใส่ชื่อเรื่องก่อนบันทึก");
      return;
    }
    if (!cleanContent) {
      setEditError("กรุณาเขียนโน้ตก่อนบันทึก");
      return;
    }

    setBusy(true);
    setEditError(null);
    try {
      const updated = await updatePersonalNote(selectedId, {
        title: cleanTitle,
        content: cleanContent,
      });
      persist(notes.map((item) => (item.id === selectedId ? updated : item)));
      setEditing(false);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : "แก้ไขบันทึกส่วนตัวไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(note: PersonalNote) {
    const confirmed = window.confirm(`ลบบันทึก "${note.title}"?`);
    if (!confirmed) return;
    setBusy(true);
    try {
      await deletePersonalNote(note.id);
      persist(notes.filter((item) => item.id !== note.id));
      setSelectedId(null);
      setEditing(false);
      setExportStatus(null);
    } catch {
      // ignore
    } finally {
      setBusy(false);
    }
  }

  function handleExport(note: PersonalNote) {
    exportNoteToPng(note);
    setExportStatus("ส่งออกไฟล์รูปภาพ (PNG) เรียบร้อยแล้ว");
  }

  const selected = selectedId ? notes.find((item) => item.id === selectedId) ?? null : null;

  if (selected) {
    return (
      <section aria-label="อ่านบันทึกส่วนตัว" className="pt-3 pb-6">
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/10 bg-[#0c1830] text-white"
            aria-label="กลับรายการบันทึกส่วนตัว"
            onClick={() => {
              setSelectedId(null);
              setEditing(false);
              setExportStatus(null);
            }}
          >
            <BackIcon />
          </button>
          <h2 className="min-w-0 flex-1 truncate rounded-full border border-white/15 bg-white/5 px-3 py-2 text-center text-sm font-semibold text-white">
            บันทึกส่วนตัว
          </h2>
          <div className="h-10 w-10 shrink-0" aria-hidden="true" />
        </div>

        {editing ? (
          <form
            className="mt-4 flex flex-col gap-3 rounded-3xl border border-emerald-400/35 bg-[#0c1830] p-4"
            onSubmit={handleSaveEdit}
          >
            <label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-300">
              ชื่อเรื่อง
              <input
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="min-h-11 rounded-2xl border border-white/10 bg-[#07111f] px-3 text-sm font-medium text-white"
                autoComplete="off"
              />
            </label>
            <label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-300">
              โน้ต
              <textarea
                value={editContent}
                onChange={(e) => setEditContent(e.target.value)}
                rows={8}
                className="rounded-2xl border border-white/10 bg-[#07111f] px-3 py-2.5 text-sm leading-relaxed font-medium text-white"
              />
            </label>
            {editError ? (
              <p role="alert" className="text-xs font-semibold text-warn">
                {editError}
              </p>
            ) : null}
            <div className="flex gap-2 pt-1">
              <button
                type="submit"
                className="min-h-11 flex-1 rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 text-sm font-semibold text-[#041018]"
              >
                บันทึก
              </button>
              <button
                type="button"
                className="min-h-11 rounded-full border border-white/15 px-4 text-sm font-semibold text-slate-300"
                onClick={() => setEditing(false)}
              >
                ยกเลิก
              </button>
            </div>
          </form>
        ) : (
          <div className="mt-4 flex flex-col gap-4">
            <article
              aria-label="กระดาษจดหมายบันทึกส่วนตัว"
              className="rounded-2xl border border-slate-200 bg-[#fffdf9] px-5 py-6 text-slate-900 shadow-[0_14px_32px_rgba(0,0,0,0.35)]"
            >
              <p className="text-right text-xs font-medium text-slate-500">
                วันที่ {formatThaiDateFull(selected.createdAt)}
              </p>
              <h3 className="mt-2 border-b border-slate-200 pb-3 text-lg font-bold leading-snug text-slate-900 break-words">
                {selected.title}
              </h3>
              <div
                className="mt-4 min-h-48 whitespace-pre-wrap break-words text-sm leading-8 text-slate-800"
                style={{
                  backgroundImage:
                    "repeating-linear-gradient(to bottom, transparent 0, transparent 31px, #e2e8f0 31px, #e2e8f0 32px)",
                }}
              >
                {selected.content}
              </div>
            </article>

            {exportStatus ? (
              <p className="text-center text-xs font-semibold text-emerald-300">
                {exportStatus}
              </p>
            ) : null}

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                className="flex min-h-11 w-full items-center justify-center rounded-full border border-cyan-400/45 bg-[#0c1830] px-3 text-sm font-semibold text-cyan-200"
                onClick={() => startEdit(selected)}
              >
                แก้ไข
              </button>
              <button
                type="button"
                className="flex min-h-11 w-full items-center justify-center rounded-full border border-rose-400/40 bg-rose-500/10 px-3 text-sm font-semibold text-rose-300"
                onClick={() => handleDelete(selected)}
              >
                ลบ
              </button>
              <button
                type="button"
                className="flex min-h-11 w-full items-center justify-center rounded-full border border-white/15 bg-white/10 px-3 text-sm font-semibold text-white"
                onClick={() => {
                  setSelectedId(null);
                  setEditing(false);
                  setExportStatus(null);
                }}
              >
                ตกลง
              </button>
            </div>

            <button
              type="button"
              className="flex min-h-11 w-full items-center justify-center rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 px-4 text-sm font-semibold text-[#041018] shadow-[0_8px_20px_rgba(16,185,129,0.28)]"
              onClick={() => handleExport(selected)}
            >
              ส่งออกเป็นไฟล์รูปภาพ
            </button>
          </div>
        )}
      </section>
    );
  }

  return (
    <section aria-label="บันทึกส่วนตัว" className="pt-3 pb-6">
      <div className="flex items-center gap-2">
        <button
          type="button"
          className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/10 bg-[#0c1830] text-white"
          aria-label="กลับหน้าโปรไฟล์"
          onClick={onBack}
        >
          <BackIcon />
        </button>
        <h2 className="min-w-0 flex-1 truncate rounded-full border border-white/15 bg-white/5 px-3 py-2 text-center text-sm font-semibold text-white">
          บันทึกส่วนตัว
        </h2>
        <button
          type="button"
          className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-emerald-400/45 bg-emerald-400/10 text-xl font-semibold text-emerald-200"
          aria-label="สร้างบันทึกใหม่"
          aria-expanded={formOpen}
          onClick={() => {
            setFormOpen((open) => !open);
            setFormError(null);
          }}
        >
          {formOpen ? "×" : "+"}
        </button>
      </div>

      {formOpen ? (
        <form
          className="mt-3 flex flex-col gap-3 rounded-3xl border border-white/10 bg-[#0c1830] p-4"
          onSubmit={handleAdd}
        >
          <label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-300">
            ชื่อเรื่อง
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="min-h-11 rounded-2xl border border-white/10 bg-[#07111f] px-3 text-sm font-medium text-white"
              placeholder="ชื่อเรื่อง"
              autoComplete="off"
              autoFocus
            />
          </label>
          <label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-300">
            โน้ต
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={6}
              className="rounded-2xl border border-white/10 bg-[#07111f] px-3 py-2.5 text-sm leading-relaxed font-medium text-white"
              placeholder="เขียนบันทึกของคุณที่นี่..."
            />
          </label>
          {formError ? (
            <p role="alert" className="text-xs font-semibold text-warn">
              {formError}
            </p>
          ) : null}
          <div className="flex gap-2 pt-1">
            <button
              type="submit"
              disabled={busy}
              className="min-h-11 flex-1 rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 text-sm font-semibold text-[#041018] disabled:opacity-60"
            >
              {busy ? "กำลังบันทึก..." : "บันทึก"}
            </button>
            <button
              type="button"
              className="min-h-11 rounded-full border border-white/15 px-4 text-sm font-semibold text-slate-300"
              onClick={() => {
                setFormOpen(false);
                setFormError(null);
              }}
            >
              ยกเลิก
            </button>
          </div>
        </form>
      ) : null}

      {notes.length > 0 ? (
        <div className="mt-3 overflow-hidden rounded-xl border border-white/10 bg-[#0c1830]">
          <div className="grid grid-cols-[1fr_auto] items-center border-b border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs font-semibold text-slate-400">
            <span>ชื่อเรื่อง / โน้ต</span>
            <span>วันที่</span>
          </div>
          <ul className="divide-y divide-white/10">
            {notes.map((note) => (
              <li key={note.id}>
                <button
                  type="button"
                  className="grid w-full grid-cols-[1fr_auto] items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-white/[0.03] active:bg-white/[0.05]"
                  onClick={() => openDetail(note)}
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold leading-snug text-white">
                      {note.title}
                    </p>
                    <p className="mt-0.5 truncate text-xs leading-snug text-slate-400">
                      {note.content}
                    </p>
                  </div>
                  <span className="shrink-0 whitespace-nowrap rounded-full bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-emerald-200">
                    {formatThaiDateShort(note.createdAt)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : loading ? (
        <div className="mt-4 rounded-2xl border border-white/10 bg-[#0c1830] px-4 py-8 text-center text-xs text-slate-400">
          กำลังโหลดบันทึกส่วนตัว...
        </div>
      ) : (
        <div className="mt-4 rounded-2xl border border-white/10 bg-[#0c1830] px-4 py-8 text-center text-xs text-slate-400">
          ยังไม่มีบันทึกส่วนตัว กดปุ่ม + ด้านบนเพื่อเริ่มเขียน
        </div>
      )}
    </section>
  );
}

function BackIcon() {
  return (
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
  );
}
