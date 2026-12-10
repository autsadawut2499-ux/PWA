"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  formatDueDate,
  getHomeworkStatus,
  readHomeworkItems,
} from "@/lib/homework-store";
import { loadPersonalNotes } from "@/lib/personal-notes-store";

type ChatLinkItem = {
  title: string;
  folderPath: string;
  pageLabel: string;
  r2Key?: string;
  viewUrl: string;
  downloadUrl?: string;
};

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources?: string[];
  links?: ChatLinkItem[];
};

const QUICK_PROMPTS = [
  "มีงานอะไรต้องส่งเร็วๆ นี้",
  "สรุปบันทึกส่วนตัวให้หน่อย",
  "มีไฟล์อะไรในที่เก็บเอกสารบ้าง",
  "เช็กตารางเรียนให้หน่อย",
];

export function AiChatDock() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const seqRef = useRef(1);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/ai-chat", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { messages?: ChatMessage[] } | null) => {
        if (!active || !data || !Array.isArray(data.messages)) return;
        setMessages(data.messages);
      })
      .catch(() => {
        // ignore load errors
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (open) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, loading, open]);

  async function handleClearChat() {
    if (clearing || messages.length === 0) return;
    const confirmed = window.confirm("ล้างประวัติแชททั้งหมด?");
    if (!confirmed) return;
    setClearing(true);
    setError(null);
    try {
      const res = await fetch("/api/ai-chat", { method: "DELETE" });
      if (!res.ok) {
        throw new Error("ล้างประวัติแชทไม่สำเร็จ");
      }
      setMessages([]);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "ล้างประวัติแชทไม่สำเร็จ");
    } finally {
      setClearing(false);
    }
  }

  async function sendQuestion(text: string) {
    const clean = text.trim();
    if (!clean || loading) return;

    const userMsg: ChatMessage = {
      id: `u-${seqRef.current++}`,
      role: "user",
      content: clean,
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput("");
    setOpen(true);
    setLoading(true);
    setError(null);

    try {
      const homework = readHomeworkItems().map((item) => ({
        id: item.id,
        title: item.title,
        subject: item.subject,
        dueDate: formatDueDate(item.dueDate),
        details: item.details,
        submitted: item.submitted,
        statusLabel: getHomeworkStatus(item.dueDate, item.submitted).label,
      }));
      const notes = loadPersonalNotes();

      const res = await fetch("/api/ai-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: clean,
          history: nextHistory.slice(-6).map((m) => ({
            role: m.role,
            content: m.content,
          })),
          homework,
          notes,
        }),
      });

      const data = (await res.json()) as {
        reply?: string;
        sources?: string[];
        links?: ChatLinkItem[];
        error?: string;
      };
      if (!res.ok || !data.reply) {
        throw new Error(data.error || "ผู้ช่วย AI ตอบกลับไม่สำเร็จ");
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${seqRef.current++}`,
          role: "assistant",
          content: data.reply!,
          sources: data.sources,
          links: data.links,
        },
      ]);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "เชื่อมต่อผู้ช่วย AI ไม่สำเร็จ");
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendQuestion(input);
  }

  if (open) {
    return (
      <section
        aria-label="แชทผู้ช่วย AI"
        className="fixed inset-x-0 top-0 bottom-[calc(3.75rem+env(safe-area-inset-bottom))] z-30 flex w-full flex-col bg-[#07111f] sm:absolute sm:inset-x-0 sm:top-0 sm:bottom-[64px]"
      >
        {/* Full-screen Chat Header */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/10 bg-[#0b152a] px-4 py-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="truncate text-sm font-bold text-white">ผู้ช่วย AI</h2>
              <span className="shrink-0 rounded-full bg-white/5 px-2 py-0.5 text-[10px] font-medium text-slate-300">
                เก็บประวัติแชท 30 วัน
              </span>
            </div>
            <p className="truncate text-[11px] text-cyan-300">
              ค้นหาครบ 4 ส่วน: ตารางเรียน · ส่งงาน · บันทึก · เอกสาร R2
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {messages.length > 0 ? (
              <button
                type="button"
                disabled={clearing || loading}
                className="rounded-full border border-rose-400/35 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-200 disabled:opacity-50"
                onClick={() => void handleClearChat()}
              >
                {clearing ? "กำลังล้าง..." : "ล้างแชท"}
              </button>
            ) : null}
            <button
              type="button"
              aria-label="ย่อหน้าต่างแชท AI"
              className="rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-slate-200"
              onClick={() => setOpen(false)}
            >
              ย่อลง
            </button>
          </div>
        </div>

        {/* Full-Height Messages Area */}
        <div className="flex-1 overflow-y-auto px-4 py-4">
          {messages.length === 0 ? (
            <div className="flex flex-col gap-3">
              <div className="rounded-2xl border border-white/10 bg-[#0c1830] p-4 text-sm leading-relaxed text-slate-200">
                สวัสดีครับ! ถามข้อมูลจากทั้ง 4 ส่วนได้เลย ทั้ง <strong>ตารางเรียน</strong>,{" "}
                <strong>บันทึกส่งงาน</strong>, <strong>บันทึกส่วนตัว</strong> และ{" "}
                <strong>ที่เก็บเอกสาร (Neon + Cloudflare R2)</strong>
              </div>
              <div className="flex flex-wrap gap-2">
                {QUICK_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    disabled={loading}
                    className="rounded-full border border-cyan-400/35 bg-[#0c1830] px-3 py-1.5 text-xs font-semibold text-cyan-200"
                    onClick={() => void sendQuestion(prompt)}
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col gap-1 ${
                    msg.role === "user" ? "items-end" : "items-start"
                  }`}
                >
                  <div
                    className={`max-w-[90%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                      msg.role === "user"
                        ? "bg-gradient-to-r from-cyan-500 to-sky-500 font-medium text-[#041018]"
                        : "border border-white/10 bg-[#0c1830] text-slate-100"
                    }`}
                  >
                    {msg.content}
                  </div>
                  {msg.links && msg.links.length > 0 ? (
                    <div className="flex w-full max-w-[90%] flex-col gap-1.5 pt-0.5">
                      {msg.links
                        .filter((link) => link.viewUrl.startsWith("/"))
                        .map((link) => (
                          <div
                            key={link.viewUrl}
                            className="flex items-center justify-between gap-2 rounded-xl border border-amber-400/30 bg-[#0c1830] px-3 py-2 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-white">{link.title}</p>
                              <p className="truncate text-[10px] text-slate-400">
                                {link.pageLabel} · โฟลเดอร์: {link.folderPath}
                              </p>
                            </div>
                            <div className="flex shrink-0 items-center gap-1.5">
                              <a
                                href={link.viewUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="rounded-full border border-cyan-400/40 bg-cyan-400/10 px-2.5 py-1 text-[11px] font-semibold text-cyan-200"
                              >
                                เปิดดู
                              </a>
                              {link.downloadUrl && link.downloadUrl.startsWith("/") ? (
                                <a
                                  href={link.downloadUrl}
                                  download
                                  className="rounded-full border border-amber-400/40 bg-amber-400/10 px-2.5 py-1 text-[11px] font-semibold text-amber-200"
                                >
                                  โหลด
                                </a>
                              ) : null}
                            </div>
                          </div>
                        ))}
                    </div>
                  ) : null}
                  {msg.sources && msg.sources.length > 0 ? (
                    <div className="flex flex-wrap gap-1 px-1">
                      {msg.sources.map((src) => (
                        <span
                          key={src}
                          className="rounded-full bg-white/5 px-2 py-0.5 text-[10px] text-cyan-300"
                        >
                          {src}
                        </span>
                      ))}
                    </div>
                  ) : null}
                </div>
              ))}
              {loading ? (
                <p className="text-xs font-medium text-cyan-200">
                  น้องเก้ารอสักครู่นะครับ...
                </p>
              ) : null}
              {error ? (
                <p role="alert" className="text-xs font-semibold text-warn">
                  {error}
                </p>
              ) : null}
              <div ref={bottomRef} />
            </div>
          )}
        </div>

        {/* Full-Width Bottom Input Bar */}
        <form
          className="flex shrink-0 items-center gap-2 border-t border-cyan-400/30 bg-[#0b152a] px-3 py-2.5"
          onSubmit={handleSubmit}
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="ถาม AI ในคลังข้อมูลของคุณ..."
            className="min-h-10 min-w-0 flex-1 rounded-full border border-white/15 bg-[#07111f] px-4 text-sm text-white placeholder:text-slate-400"
            autoComplete="off"
            disabled={loading}
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="min-h-10 shrink-0 rounded-full bg-gradient-to-r from-cyan-500 to-sky-500 px-5 text-sm font-semibold text-[#041018] disabled:opacity-50"
          >
            ส่ง
          </button>
        </form>
      </section>
    );
  }

  return (
    <div className="fixed inset-x-0 bottom-[calc(3.75rem+env(safe-area-inset-bottom))] z-30 w-full sm:static sm:z-auto sm:w-full sm:shrink-0">
      <div className="w-full border-t border-cyan-400/35 bg-[#0b152a]/95 shadow-[0_-6px_20px_rgba(0,0,0,0.35)] backdrop-blur">
        <form className="flex w-full items-center gap-2 px-3 py-2" onSubmit={handleSubmit}>
          <button
            type="button"
            aria-label="ขยายแชท AI เต็มหน้าจอ"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-cyan-400/40 bg-cyan-400/15 text-xs font-bold text-cyan-200"
            onClick={() => setOpen(true)}
          >
            AI
          </button>
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="ถาม AI ในคลังข้อมูลของคุณ..."
            className="min-h-9 min-w-0 flex-1 rounded-full border border-white/15 bg-[#07111f] px-3.5 text-xs text-white placeholder:text-slate-400"
            autoComplete="off"
            disabled={loading}
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="min-h-9 shrink-0 rounded-full bg-gradient-to-r from-cyan-500 to-sky-500 px-4 text-xs font-semibold text-[#041018] disabled:opacity-50"
          >
            ส่ง
          </button>
        </form>
      </div>
    </div>
  );
}
