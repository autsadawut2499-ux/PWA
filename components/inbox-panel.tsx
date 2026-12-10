"use client";

import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import {
  createInboxLink,
  deleteInboxLink,
  fetchInboxLinks,
  updateInboxLink,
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

function compressImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("อ่านไฟล์รูปไม่สำเร็จ"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("ไฟล์รูปภาพไม่ถูกต้อง"));
      img.onload = () => {
        const maxWidth = 640;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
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
        resolve(canvas.toDataURL("image/jpeg", 0.78));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function InboxPanel() {
  const [links, setLinks] = useState<InboxLink[]>([]);
  const [formOpen, setFormOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  const [editingItem, setEditingItem] = useState<InboxLink | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editUrl, setEditUrl] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editImageUrl, setEditImageUrl] = useState("");
  const [editError, setEditError] = useState<string | null>(null);
  const [updating, setUpdating] = useState(false);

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

  async function handleFileSelect(
    event: ChangeEvent<HTMLInputElement>,
    onResult: (dataUrl: string) => void,
    onError: (msg: string) => void,
  ) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      onError("กรุณาเลือกไฟล์รูปภาพเท่านั้น");
      return;
    }
    try {
      const compressed = await compressImageFile(file);
      onResult(compressed);
    } catch (err: unknown) {
      onError(err instanceof Error ? err.message : "อัปโหลดรูปไม่สำเร็จ");
    }
  }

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
      const link = await createInboxLink({
        url: trimmedUrl,
        title: title.trim() || undefined,
        description: description.trim(),
        imageUrl: imageUrl.trim() || undefined,
      });
      setLinks((current) => [link, ...current]);
      setUrl("");
      setTitle("");
      setDescription("");
      setImageUrl("");
      setFormOpen(false);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "บันทึกลิงก์ไม่สำเร็จ");
    } finally {
      setSaving(false);
    }
  }

  function startEdit(item: InboxLink) {
    setFormOpen(false);
    setEditingItem(item);
    setEditTitle(item.title);
    setEditUrl(item.url);
    setEditDescription(item.description);
    setEditImageUrl(item.imageUrl);
    setEditError(null);
  }

  function cancelEdit() {
    setEditingItem(null);
    setEditError(null);
  }

  async function handleUpdate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingItem) return;

    const trimmedTitle = editTitle.trim();
    const trimmedUrl = editUrl.trim();
    if (!trimmedTitle) {
      setEditError("ใส่ชื่อเรื่องก่อนบันทึก");
      return;
    }
    if (!trimmedUrl) {
      setEditError("กรุณาวาง URL");
      return;
    }

    setUpdating(true);
    setEditError(null);
    try {
      const updated = await updateInboxLink(editingItem.id, {
        title: trimmedTitle,
        description: editDescription.trim(),
        url: trimmedUrl,
        imageUrl: editImageUrl.trim(),
      });
      setLinks((current) =>
        current.map((entry) => (entry.id === updated.id ? updated : entry)),
      );
      setBrokenImages((current) => {
        if (!current[updated.id]) return current;
        const next = { ...current };
        delete next[updated.id];
        return next;
      });
      setEditingItem(null);
    } catch (err: unknown) {
      setEditError(err instanceof Error ? err.message : "แก้ไขลิงก์ไม่สำเร็จ");
    } finally {
      setUpdating(false);
    }
  }

  async function handleDelete(item: InboxLink) {
    const confirmed = window.confirm(`ลบลิงก์ "${item.title}"?`);
    if (!confirmed) return;
    try {
      await deleteInboxLink(item.id);
      setLinks((current) => current.filter((entry) => entry.id !== item.id));
      if (editingItem?.id === item.id) setEditingItem(null);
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
            setEditingItem(null);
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
              placeholder="วางลิงก์ (URL) เช่น https://..."
              autoComplete="off"
              autoFocus
            />
            <input
              id="inbox-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              maxLength={300}
              className="min-h-11 rounded-2xl border border-white/10 bg-[#07111f] px-3 text-sm font-medium text-white"
              placeholder="คำอธิบายสั้นๆ (ไม่บังคับ)"
              autoComplete="off"
            />
            <input
              id="inbox-title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={200}
              className="min-h-11 rounded-2xl border border-white/10 bg-[#07111f] px-3 text-sm font-medium text-white"
              placeholder="ชื่อเรื่องเอง (เว้นว่างเพื่อดึงจากเว็บอัตโนมัติ)"
              autoComplete="off"
            />
            <div className="flex items-center gap-2">
              <label className="flex min-h-10 flex-1 cursor-pointer items-center justify-center rounded-2xl border border-dashed border-cyan-400/40 bg-[#07111f] px-3 text-xs font-semibold text-cyan-200">
                {imageUrl ? "เปลี่ยนรูปหน้าปก" : "อัปโหลดรูปหน้าปก (ไม่บังคับ)"}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(event) => void handleFileSelect(event, setImageUrl, setError)}
                />
              </label>
              {imageUrl ? (
                <button
                  type="button"
                  className="min-h-10 rounded-2xl border border-white/15 px-3 text-xs font-semibold text-rose-300"
                  onClick={() => setImageUrl("")}
                >
                  ลบรูป
                </button>
              ) : null}
            </div>
            {imageUrl ? (
              <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#07111f]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={imageUrl} alt="ตัวอย่างรูปปก" className="aspect-[16/10] w-full object-cover" />
              </div>
            ) : null}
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

      {editingItem ? (
        <form
          className="mt-3 flex flex-col gap-2.5 rounded-3xl border border-cyan-400/40 bg-[#0c1830] p-4"
          onSubmit={(event) => void handleUpdate(event)}
        >
          <p className="text-xs font-semibold text-cyan-200">แก้ไขลิงก์</p>
          <input
            value={editUrl}
            onChange={(event) => setEditUrl(event.target.value)}
            className="min-h-11 rounded-2xl border border-white/10 bg-[#07111f] px-3 text-sm font-medium text-white"
            placeholder="URL"
            autoComplete="off"
          />
          <input
            value={editTitle}
            onChange={(event) => setEditTitle(event.target.value)}
            className="min-h-11 rounded-2xl border border-white/10 bg-[#07111f] px-3 text-sm font-medium text-white"
            placeholder="ชื่อเรื่อง"
            autoComplete="off"
          />
          <input
            value={editDescription}
            onChange={(event) => setEditDescription(event.target.value)}
            maxLength={300}
            className="min-h-11 rounded-2xl border border-white/10 bg-[#07111f] px-3 text-sm font-medium text-white"
            placeholder="คำอธิบายสั้นๆ"
            autoComplete="off"
          />
          <div className="flex items-center gap-2">
            <label className="flex min-h-10 flex-1 cursor-pointer items-center justify-center rounded-2xl border border-dashed border-cyan-400/40 bg-[#07111f] px-3 text-xs font-semibold text-cyan-200">
              {editImageUrl ? "เปลี่ยนรูปหน้าปก" : "เพิ่มรูปหน้าปก"}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(event) => void handleFileSelect(event, setEditImageUrl, setEditError)}
              />
            </label>
            {editImageUrl ? (
              <button
                type="button"
                className="min-h-10 rounded-2xl border border-white/15 px-3 text-xs font-semibold text-rose-300"
                onClick={() => setEditImageUrl("")}
              >
                ลบรูปปก
              </button>
            ) : null}
          </div>
          {editImageUrl ? (
            <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#07111f]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={editImageUrl} alt="ตัวอย่างรูปปก" className="aspect-[16/10] w-full object-cover" />
            </div>
          ) : null}
          {editError ? (
            <p role="alert" className="text-xs font-semibold text-warn">
              {editError}
            </p>
          ) : null}
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={updating}
              className="min-h-11 flex-1 rounded-full bg-gradient-to-r from-cyan-500 to-sky-500 text-sm font-semibold text-[#041018] disabled:opacity-60"
            >
              {updating ? "กำลังบันทึก..." : "บันทึกการแก้ไข"}
            </button>
            <button
              type="button"
              className="min-h-11 rounded-full border border-white/15 px-4 text-sm font-semibold text-slate-300"
              onClick={cancelEdit}
            >
              ยกเลิก
            </button>
          </div>
        </form>
      ) : null}

      {links.length > 0 ? (
        <ul className="mt-3 grid grid-cols-2 gap-3 pb-4">
          {links.map((item) => {
            const showImage = Boolean(item.imageUrl) && !brokenImages[item.id];
            const domain = getDomain(item.url);
            return (
              <li
                key={item.id}
                className="relative flex min-h-48 flex-col overflow-hidden rounded-3xl border border-cyan-400/45 bg-[#0c1830] shadow-[0_0_16px_rgba(34,211,238,0.16)] transition-transform active:scale-[0.98]"
              >
                <div className="absolute right-2 top-2 z-10 flex items-center gap-1">
                  <button
                    type="button"
                    className="grid h-7 w-7 place-items-center rounded-full bg-[#07111f]/80 text-xs font-bold text-cyan-300 backdrop-blur hover:text-white"
                    aria-label={`แก้ไข ${item.title}`}
                    onClick={() => startEdit(item)}
                  >
                    ✎
                  </button>
                  <button
                    type="button"
                    className="grid h-7 w-7 place-items-center rounded-full bg-[#07111f]/80 text-xs font-bold text-slate-300 backdrop-blur hover:text-rose-300"
                    aria-label={`ลบ ${item.title}`}
                    onClick={() => void handleDelete(item)}
                  >
                    ×
                  </button>
                </div>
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
                    <div>
                      <p className="line-clamp-2 text-xs font-semibold leading-snug text-white">
                        {item.title}
                      </p>
                      {item.description ? (
                        <p className="mt-1 line-clamp-2 text-[10px] leading-relaxed text-slate-300/90">
                          {item.description}
                        </p>
                      ) : null}
                    </div>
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
