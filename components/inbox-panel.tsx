"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  createInboxLink,
  deleteInboxLink,
  fetchInboxLinks,
  type InboxLink,
} from "@/lib/inbox-api";

function getDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./i, "");
  } catch {
    return url;
  }
}

function getInitial(title: string, url: string): string {
  const source = title.trim() || getDomain(url);
  return source.charAt(0).toUpperCase() || "L";
}

export function InboxPanel() {
  const [links, setLinks] = useState<InboxLink[]>([]);
  const [formOpen, setFormOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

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
    const trimmedUrl = url.trim();
    if (!trimmedUrl) {
      setError("กรุณาวาง URL");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const link = await createInboxLink({ url: trimmedUrl });
      setLinks((current) => [link, ...current]);
      setUrl("");
      setFormOpen(false);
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
      <div className="rounded-3xl border border-white/10 bg-[#0c1830] p-2">
        <button
          type="button"
          className="grid min-h-12 w-full cursor-pointer place-items-center rounded-2xl bg-[#07111f] text-2xl font-light text-cyan-300 transition-colors hover:bg-white/5"
          aria-label="เพิ่มลิงก์"
          aria-expanded={formOpen}
          onClick={() => {
            setError(null);
            setFormOpen((open) => !open);
          }}
        >
          +
        </button>

        {formOpen ? (
          <form
            className="mt-2 flex flex-col gap-2.5 px-1 pb-1"
            onSubmit={(event) => void handleSubmit(event)}
          >
            <input
              id="inbox-url"
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              className="min-h-11 rounded-2xl border border-white/10 bg-[#07111f] px-3 text-sm font-medium text-white"
              placeholder="https://..."
              autoComplete="off"
              autoFocus
            />
            {error ? (
              <p role="alert" className="text-xs font-semibold text-warn">
                {error}
              </p>
            ) : null}
            <button
              type="submit"
              disabled={saving}
              className="min-h-11 rounded-full bg-gradient-to-r from-cyan-500 to-sky-500 text-sm font-semibold text-[#041018] disabled:opacity-60"
            >
              {saving ? "กำลังดึงข้อมูล..." : "บันทึก"}
            </button>
          </form>
        ) : null}
      </div>

      {links.length > 0 ? (
        <ul className="mt-3 grid grid-cols-2 gap-3 pb-4">
          {links.map((item) => {
            const showImage = Boolean(item.imageUrl) && !brokenImages[item.id];
            const domain = getDomain(item.url);
            return (
              <li
                key={item.id}
                className="relative flex min-h-44 flex-col overflow-hidden rounded-3xl border border-cyan-400/45 bg-[#0c1830] shadow-[0_0_16px_rgba(34,211,238,0.16)] transition-transform active:scale-[0.98]"
              >
                <button
                  type="button"
                  className="absolute right-2 top-2 z-10 grid h-7 w-7 place-items-center rounded-full bg-[#07111f]/80 text-xs font-bold text-slate-300 backdrop-blur hover:text-rose-300"
                  aria-label={`ลบ ${item.title}`}
                  onClick={() => void handleDelete(item)}
                >
                  ×
                </button>
                <a
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex flex-1 flex-col"
                >
                  <div className="relative flex aspect-[16/10] w-full items-center justify-center overflow-hidden bg-[#07111f]">
                    {showImage ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        className="h-full w-full object-cover"
                        loading="lazy"
                        onError={() =>
                          setBrokenImages((current) => ({ ...current, [item.id]: true }))
                        }
                      />
                    ) : (
                      <div className="grid h-12 w-12 place-items-center rounded-2xl border border-cyan-400/40 bg-cyan-400/10 text-lg font-extrabold text-cyan-300">
                        {getInitial(item.title, item.url)}
                      </div>
                    )}
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-3">
                    <p className="line-clamp-2 text-xs font-semibold leading-snug text-white">
                      {item.title}
                    </p>
                    <p className="mt-1.5 truncate text-[10px] text-cyan-300/75">{domain}</p>
                  </div>
                </a>
              </li>
            );
          })}
        </ul>
      ) : null}
    </section>
  );
}
