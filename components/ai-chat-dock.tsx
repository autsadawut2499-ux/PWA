"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  formatDueDate,
  getHomeworkStatus,
  readHomeworkItems,
} from "@/lib/homework-store";
import { loadPersonalNotes } from "@/lib/personal-notes-store";

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources?: string[];
};

export function AiChatDock() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const seqRef = useRef(1);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, loading, open]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const clean = input.trim();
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
        },
      ]);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "เชื่อมต่อผู้ช่วย AI ไม่สำเร็จ");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-x-0 bottom-[calc(3.75rem+env(safe-area-inset-bottom))] z-30 mx-auto max-w-md px-3 sm:static sm:z-auto sm:max-w-none sm:shrink-0 sm:px-3 sm:pb-2 sm:pt-1">
      <div className="overflow-hidden rounded-t-2xl border border-b-0 border-cyan-400/35 bg-[#0b152a]/95 shadow-[0_-8px_24px_rgba(0,0,0,0.4)] backdrop-blur">
        {open && (messages.length > 0 || loading || error) ? (
          <div className="max-h-64 overflow-y-auto border-b border-white/10 px-3 py-2.5">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[11px] font-semibold text-cyan-200">
                ผู้ช่วย AI (ค้นหาครบ 4 ส่วน)
              </span>
              <button
                type="button"
                aria-label="ย่อหน้าต่างแชท AI"
                className="rounded-full bg-white/5 px-2 py-0.5 text-[11px] font-semibold text-slate-300"
                onClick={() => setOpen(false)}
              >
                ย่อ
              </button>
            </div>

            <div className="flex flex-col gap-2">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col gap-1 ${
                    msg.role === "user" ? "items-end" : "items-start"
                  }`}
                >
                  <div
                    className={`max-w-[92%] whitespace-pre-wrap break-words rounded-2xl px-3 py-2 text-xs leading-relaxed ${
                      msg.role === "user"
                        ? "bg-gradient-to-r from-cyan-500 to-sky-500 font-medium text-[#041018]"
                        : "border border-white/10 bg-[#07111f] text-slate-100"
                    }`}
                  >
                    {msg.content}
                  </div>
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
                  กำลังค้นหาข้อมูลจากทั้ง 4 ส่วน...
                </p>
              ) : null}
              {error ? (
                <p role="alert" className="text-xs font-semibold text-warn">
                  {error}
                </p>
              ) : null}
              <div ref={bottomRef} />
            </div>
          </div>
        ) : null}

        <form className="flex items-center gap-2 px-2.5 py-2" onSubmit={handleSubmit}>
          {messages.length > 0 && !open ? (
            <button
              type="button"
              aria-label="เปิดประวัติแชท AI"
              className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-cyan-400/35 bg-cyan-400/10 text-xs font-bold text-cyan-200"
              onClick={() => setOpen(true)}
            >
              AI
            </button>
          ) : null}
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="ถาม AI (ตารางเรียน, งาน, บันทึก, เอกสาร)..."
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
