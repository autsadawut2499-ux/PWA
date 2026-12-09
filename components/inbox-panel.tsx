"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  createInboxLink,
  deleteInboxLink,
  fetchInboxLinks,
  type InboxLink,
} from "@/lib/inbox-api";

export function InboxPanel() {
  const [links, setLinks] = useState<InboxLink[]>([]);
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    void fetchInboxLinks()
      .then((items) => {
        if (active) setLinks(items);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedTitle = title.trim();
    const trimmedUrl = url.trim();
    if (!trimmedTitle) {
      setError("ใส่ชื่อลิงก์ก่อนกดตกลง");
      return;
    }
    if (!trimmedUrl) {
      setError("วางลิงก์ก่อนกดตกลง");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const link = await createInboxLink({ title: trimmedTitle, url: trimmedUrl });
      setLinks((current) => [link, ...current]);
      setTitle("");
      setUrl("");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "บันทึกลิงก์ไม่สำเร็จ");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(item: InboxLink) {
    const confirmed = window.confirm(`ลบลิงก์ "${item.title}"?`);
    if (!confirmed) return;
    try {
      await deleteInboxLink(item.id);
      setLinks((current) => current.filter((entry) => entry.id !== item.id));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "ลบลิงก์ไม่สำเร็จ");
    }
  }

  return (
    <section aria-label="Inbox" className="pt-3">
      <h2 className="text-lg font-bold text-white">Inbox</h2>
      <form
        className="mt-3 flex flex-col gap-3 rounded-3xl border border-white/10 bg-[#0c1830] p-4"
        onSubmit={(event) => void handleSubmit(event)}
      >
        <label className="flex flex-col gap-2 text-sm font-semibold" htmlFor="inbox-title">
          ชื่อลิงก์
          <input
            id="inbox-title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            className="min-h-12 rounded-2xl border border-white/10 bg-[#07111f] px-3 text-base font-medium text-white"
            placeholder="เช่น ชีทสรุปคณิตศาสตร์"
            autoComplete="off"
          />
        </label>
        <label className="flex flex-col gap-2 text-sm font-semibold" htmlFor="inbox-url">
          ลิงก์
          <input
            id="inbox-url"
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            className="min-h-12 rounded-2xl border border-white/10 bg-[#07111f] px-3 text-base font-medium text-white"
            placeholder="วางลิงก์อะไรก็ได้ เช่น https://..."
            autoComplete="off"
          />
        </label>
        {error ? (
          <p role="alert" className="text-sm font-semibold text-warn">
            {error}
          </p>
        ) : null}
        <button
          type="submit"
          disabled={saving}
          className="min-h-12 rounded-full bg-gradient-to-r from-violet-600 to-purple-500 text-base font-semibold text-white disabled:opacity-60"
        >
          {saving ? "กำลังบันทึก..." : "ตกลง"}
        </button>
      </form>

      {links.length > 0 ? (
        <ul className="mt-4 flex flex-col gap-2.5 pb-4">
          {links.map((item) => (
            <li
              key={item.id}
              className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#0c1830] px-4 py-3"
            >
              <a
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className="min-w-0 flex-1"
              >
                <p className="truncate text-base font-semibold text-white">{item.title}</p>
                <p className="mt-0.5 truncate text-xs text-cyan-300/80">{item.url}</p>
              </a>
              <button
                type="button"
                className="min-h-10 shrink-0 rounded-full px-3 text-sm font-semibold text-rose-300"
                aria-label={`ลบ ${item.title}`}
                onClick={() => void handleDelete(item)}
              >
                ลบ
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
