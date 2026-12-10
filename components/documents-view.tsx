"use client";

import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import {
  createDocFolder,
  deleteDocFile,
  deleteDocFolder,
  fetchDocuments,
  formatFileSize,
  loadCachedDocuments,
  renameDocFile,
  renameDocFolder,
  saveCachedDocuments,
  uploadDocFile,
  type DocFile,
  type DocFolder,
} from "@/lib/documents-store";
import { formatThaiDateShort } from "@/lib/personal-notes-store";

type DocumentsViewProps = {
  onBack: () => void;
};

type MenuTarget =
  | { kind: "folder"; folder: DocFolder }
  | { kind: "file"; file: DocFile };

function isImageFile(file: DocFile): boolean {
  return (
    file.mimeType.startsWith("image/") ||
    /\.(png|jpe?g|jfif|webp|gif|avif|bmp|heic|heif)$/i.test(file.fileName)
  );
}

function isRawImageFile(file: File): boolean {
  return (
    file.type.startsWith("image/") ||
    /\.(png|jpe?g|jfif|webp|gif|avif|bmp|heic|heif)$/i.test(file.name)
  );
}

/**
 * Automatically resizes and compresses large images client-side before upload
 * so mobile photos stay well under Vercel's 4.5 MB request limit and load quickly.
 */
async function optimizeImageForUpload(file: File): Promise<File> {
  if (!isRawImageFile(file)) return file;
  // Keep small animated GIFs or already-compact PNG/WebP/JPEG under 1.2 MB as-is
  if (file.size <= 1_200_000 && /^image\/(png|jpeg|webp|gif)$/i.test(file.type)) {
    return file;
  }

  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const maxSide = 2000;
        const longest = Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height);
        const scale = longest > maxSide ? maxSide / longest : 1;
        const width = Math.max(1, Math.round((img.naturalWidth || img.width) * scale));
        const height = Math.max(1, Math.round((img.naturalHeight || img.height) * scale));

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          resolve(file);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob(
          (blob) => {
            URL.revokeObjectURL(objectUrl);
            if (!blob || blob.size >= file.size) {
              resolve(file);
              return;
            }
            const baseName = file.name.replace(/\.[^.]+$/, "") || "image";
            resolve(new File([blob], `${baseName}.jpg`, { type: "image/jpeg" }));
          },
          "image/jpeg",
          0.85,
        );
      } catch {
        URL.revokeObjectURL(objectUrl);
        resolve(file);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };
    img.src = objectUrl;
  });
}

function isPdfFile(file: DocFile): boolean {
  return file.mimeType === "application/pdf" || /\.pdf$/i.test(file.fileName);
}

export function DocumentsView({ onBack }: DocumentsViewProps) {
  const cached = useMemo(() => loadCachedDocuments(), []);
  const [folders, setFolders] = useState<DocFolder[]>(cached.folders);
  const [files, setFiles] = useState<DocFile[]>(cached.files);
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [r2Configured, setR2Configured] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Create folder form
  const [folderFormOpen, setFolderFormOpen] = useState(false);
  const [folderName, setFolderName] = useState("");

  // Upload file form
  const [uploadFormOpen, setUploadFormOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileTitle, setFileTitle] = useState("");

  // Action menu for folder or file
  const [menuTarget, setMenuTarget] = useState<MenuTarget | null>(null);
  const [renameTarget, setRenameTarget] = useState<MenuTarget | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void fetchDocuments()
      .then((data) => {
        if (!active) return;
        setFolders(data.folders);
        setFiles(data.files);
        setR2Configured(data.r2Configured);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "โหลดที่เก็บเอกสารไม่สำเร็จ");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  function syncLocal(nextFolders: DocFolder[], nextFiles: DocFile[]) {
    setFolders(nextFolders);
    setFiles(nextFiles);
    saveCachedDocuments(nextFolders, nextFiles);
  }

  // Build breadcrumb path from root to currentFolderId
  const breadcrumbs = useMemo(() => {
    const byId = new Map(folders.map((f) => [f.id, f]));
    const chain: DocFolder[] = [];
    let cursor = currentFolderId;
    const seen = new Set<string>();
    while (cursor && !seen.has(cursor)) {
      seen.add(cursor);
      const found = byId.get(cursor);
      if (!found) break;
      chain.unshift(found);
      cursor = found.parentId;
    }
    return chain;
  }, [folders, currentFolderId]);

  const currentFolder = breadcrumbs[breadcrumbs.length - 1] ?? null;

  const visibleFolders = useMemo(
    () =>
      folders
        .filter((f) => f.parentId === currentFolderId)
        .sort((a, b) => a.name.localeCompare(b.name, "th")),
    [folders, currentFolderId],
  );

  const visibleFiles = useMemo(
    () =>
      files
        .filter((f) => f.folderId === currentFolderId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [files, currentFolderId],
  );

  async function handleCreateFolder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const clean = folderName.trim();
    if (!clean) {
      setError("กรุณาใส่ชื่อโฟลเดอร์");
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const created = await createDocFolder(clean, currentFolderId);
      syncLocal([...folders, created], files);
      setFolderName("");
      setFolderFormOpen(false);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "สร้างโฟลเดอร์ไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  }

  async function handleDownloadFolder(folder: DocFolder) {
    setMenuTarget(null);
    setNotice(null);
    setError(null);

    const folderIds = new Set<string>([folder.id]);
    let added = true;
    while (added) {
      added = false;
      for (const f of folders) {
        if (f.parentId && folderIds.has(f.parentId) && !folderIds.has(f.id)) {
          folderIds.add(f.id);
          added = true;
        }
      }
    }

    const folderFiles = files.filter((f) => f.folderId && folderIds.has(f.folderId));
    if (folderFiles.length === 0) {
      setNotice(`โฟลเดอร์ "${folder.name}" ยังไม่มีไฟล์สำหรับดาวน์โหลด`);
      return;
    }

    for (const file of folderFiles) {
      const link = document.createElement("a");
      link.href = `/api/documents/files/${encodeURIComponent(file.id)}?download=1`;
      link.download = file.fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
    }
    setNotice(`เริ่มดาวน์โหลด ${folderFiles.length} ไฟล์จากโฟลเดอร์ "${folder.name}" แล้ว`);
  }

  async function handleShareFolder(folder: DocFolder) {
    setMenuTarget(null);
    setError(null);
    setNotice(null);

    if (typeof navigator === "undefined" || typeof navigator.share !== "function") {
      return;
    }

    const url =
      typeof window !== "undefined"
        ? `${window.location.origin}${window.location.pathname}?folder=${encodeURIComponent(folder.id)}`
        : "";

    try {
      await navigator.share({
        title: folder.name,
        text: `โฟลเดอร์: ${folder.name}`,
        url,
      });
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return;
      }
      if (err instanceof Error && err.name === "AbortError") {
        return;
      }
    }
  }

  async function handleShareFile(file: DocFile) {
    setMenuTarget(null);
    setError(null);
    setNotice(null);

    if (typeof navigator === "undefined" || typeof navigator.share !== "function") {
      return;
    }

    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const fileUrl = `${origin}/api/documents/files/${encodeURIComponent(file.id)}`;

    try {
      if (typeof navigator.canShare === "function") {
        try {
          const res = await fetch(fileUrl);
          if (res.ok) {
            const blob = await res.blob();
            const shareFile = new File([blob], file.fileName, {
              type: file.mimeType || blob.type || "application/octet-stream",
            });
            if (navigator.canShare({ files: [shareFile] })) {
              await navigator.share({
                title: file.title,
                text: file.title,
                files: [shareFile],
              });
              return;
            }
          }
        } catch (err: unknown) {
          if (
            (err instanceof DOMException || err instanceof Error) &&
            err.name === "AbortError"
          ) {
            return;
          }
          // Fall through to URL share if file fetch/attach is not supported
        }
      }

      await navigator.share({
        title: file.title,
        text: file.title,
        url: fileUrl,
      });
    } catch (err: unknown) {
      if (
        (err instanceof DOMException || err instanceof Error) &&
        err.name === "AbortError"
      ) {
        return;
      }
    }
  }

  function openRenameModal(target: MenuTarget) {
    setMenuTarget(null);
    setNotice(null);
    setError(null);
    setRenameTarget(target);
    setRenameValue(target.kind === "folder" ? target.folder.name : target.file.title);
  }

  async function handleSubmitRename(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!renameTarget) return;
    const clean = renameValue.trim();
    if (!clean) {
      setError(
        renameTarget.kind === "folder"
          ? "กรุณาใส่ชื่อโฟลเดอร์ใหม่"
          : "กรุณาใส่ชื่อเอกสารใหม่",
      );
      return;
    }

    const currentName =
      renameTarget.kind === "folder" ? renameTarget.folder.name : renameTarget.file.title;
    if (clean === currentName) {
      setRenameTarget(null);
      return;
    }

    setBusy(true);
    setError(null);
    try {
      if (renameTarget.kind === "folder") {
        const updated = await renameDocFolder(renameTarget.folder.id, clean);
        syncLocal(
          folders.map((item) => (item.id === updated.id ? updated : item)),
          files,
        );
        setNotice(`เปลี่ยนชื่อโฟลเดอร์เป็น "${updated.name}" แล้ว`);
      } else {
        const updated = await renameDocFile(renameTarget.file.id, clean);
        syncLocal(
          folders,
          files.map((item) => (item.id === updated.id ? updated : item)),
        );
        setNotice(`เปลี่ยนชื่อเอกสารเป็น "${updated.title}" แล้ว`);
      }
      setRenameTarget(null);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : renameTarget.kind === "folder"
            ? "เปลี่ยนชื่อโฟลเดอร์ไม่สำเร็จ"
            : "เปลี่ยนชื่อเอกสารไม่สำเร็จ",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteFolder(folder: DocFolder) {
    setMenuTarget(null);
    setNotice(null);
    const confirmed = window.confirm(
      `ลบโฟลเดอร์ "${folder.name}" พร้อมโฟลเดอร์ย่อยและไฟล์ทั้งหมดภายใน?`,
    );
    if (!confirmed) return;

    setBusy(true);
    setError(null);
    try {
      await deleteDocFolder(folder.id);
      const toRemove = new Set<string>([folder.id]);
      let added = true;
      while (added) {
        added = false;
        for (const f of folders) {
          if (f.parentId && toRemove.has(f.parentId) && !toRemove.has(f.id)) {
            toRemove.add(f.id);
            added = true;
          }
        }
      }
      const nextFolders = folders.filter((f) => !toRemove.has(f.id));
      const nextFiles = files.filter((f) => !f.folderId || !toRemove.has(f.folderId));
      syncLocal(nextFolders, nextFiles);
      if (currentFolderId && toRemove.has(currentFolderId)) {
        setCurrentFolderId(folder.parentId);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "ลบโฟลเดอร์ไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  }

  function handleFilePick(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    setSelectedFile(file);
    if (file && !fileTitle.trim()) {
      setFileTitle(file.name.replace(/\.[^.]+$/, ""));
    }
  }

  async function handleUploadFile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedFile) {
      setError("กรุณาเลือกไฟล์เอกสารก่อนอัปโหลด");
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const fileToUpload = await optimizeImageForUpload(selectedFile);
      if (fileToUpload.size > 4_400_000) {
        throw new Error(
          "ไฟล์มีขนาดใหญ่เกิน 4.4 MB สำหรับการอัปโหลดบนเว็บ กรุณาลดขนาดไฟล์หรือแปลงเป็น JPG/PDF ก่อนอัปโหลด",
        );
      }
      const uploaded = await uploadDocFile({
        file: fileToUpload,
        title: fileTitle.trim() || selectedFile.name,
        subject: "",
        folderId: currentFolderId,
      });
      syncLocal(folders, [uploaded, ...files]);
      setSelectedFile(null);
      setFileTitle("");
      setUploadFormOpen(false);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "อัปโหลดเอกสารไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteFile(file: DocFile) {
    setMenuTarget(null);
    setNotice(null);
    const confirmed = window.confirm(`ลบเอกสาร "${file.title}"?`);
    if (!confirmed) return;

    setBusy(true);
    setError(null);
    try {
      await deleteDocFile(file.id);
      syncLocal(
        folders,
        files.filter((item) => item.id !== file.id),
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "ลบเอกสารไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  }

  function handleDownloadFile(file: DocFile) {
    setMenuTarget(null);
    const link = document.createElement("a");
    link.href = `/api/documents/files/${encodeURIComponent(file.id)}?download=1`;
    link.download = file.fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  return (
    <section aria-label="ที่เก็บเอกสาร" className="pt-3 pb-16">
      <div className="flex items-center gap-2">
        <button
          type="button"
          className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/10 bg-[#0c1830] text-white"
          aria-label={currentFolder ? "กลับโฟลเดอร์ก่อนหน้า" : "กลับหน้าโปรไฟล์"}
          onClick={() => {
            if (currentFolder) {
              setCurrentFolderId(currentFolder.parentId);
            } else {
              onBack();
            }
          }}
        >
          <BackIcon />
        </button>
        <h2 className="min-w-0 flex-1 truncate rounded-full border border-white/15 bg-white/5 px-3 py-2 text-center text-sm font-semibold text-white">
          ที่เก็บเอกสาร
        </h2>
        <div className="h-10 w-10 shrink-0" aria-hidden="true" />
      </div>

      {/* Breadcrumb navigation */}
      <nav
        aria-label="เส้นทางโฟลเดอร์"
        className="mt-3 flex flex-wrap items-center gap-1 rounded-2xl border border-white/10 bg-[#0c1830] px-3 py-2 text-xs"
      >
        <button
          type="button"
          className={`rounded-full px-2 py-0.5 font-semibold ${
            currentFolderId === null ? "bg-amber-400/20 text-amber-200" : "text-slate-300"
          }`}
          onClick={() => setCurrentFolderId(null)}
        >
          หน้าแรก
        </button>
        {breadcrumbs.map((crumb, idx) => (
          <span key={crumb.id} className="flex items-center gap-1">
            <span className="text-slate-500">/</span>
            <button
              type="button"
              className={`max-w-36 truncate rounded-full px-2 py-0.5 font-semibold ${
                idx === breadcrumbs.length - 1
                  ? "bg-amber-400/20 text-amber-200"
                  : "text-slate-300"
              }`}
              onClick={() => setCurrentFolderId(crumb.id)}
            >
              {crumb.name}
            </button>
          </span>
        ))}
      </nav>

      {/* Action buttons: + โฟลเดอร์ | + อัปโหลด */}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          type="button"
          className="flex min-h-10 items-center justify-center rounded-full border border-amber-400/45 bg-amber-400/10 px-3 text-xs font-semibold text-amber-200"
          onClick={() => {
            setFolderFormOpen((v) => !v);
            setUploadFormOpen(false);
            setError(null);
          }}
        >
          {folderFormOpen ? "× ปิดฟอร์มโฟลเดอร์" : "+ โฟลเดอร์"}
        </button>
        <button
          type="button"
          className="flex min-h-10 items-center justify-center rounded-full bg-gradient-to-r from-amber-400 to-orange-400 px-3 text-xs font-semibold text-[#041018]"
          onClick={() => {
            setUploadFormOpen((v) => !v);
            setFolderFormOpen(false);
            setError(null);
          }}
        >
          {uploadFormOpen ? "× ปิดฟอร์มอัปโหลด" : "+ อัปโหลด"}
        </button>
      </div>

      {!r2Configured ? (
        <p className="mt-3 rounded-2xl border border-amber-400/35 bg-amber-400/10 px-3.5 py-2.5 text-xs leading-relaxed text-amber-200">
          ยังไม่ได้ตั้งค่า Cloudflare R2 ใน Environment Variables (R2_ACCOUNT_ID,
          R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME) — สร้างโฟลเดอร์ได้ตามปกติ
          แต่ต้องตั้งค่า R2 ก่อนอัปโหลดไฟล์จริง
        </p>
      ) : null}

      {error ? (
        <p role="alert" className="mt-3 text-center text-xs font-semibold text-warn">
          {error}
        </p>
      ) : null}

      {notice ? (
        <p className="mt-3 rounded-2xl border border-emerald-400/35 bg-emerald-400/10 px-3 py-2 text-center text-xs font-semibold text-emerald-200">
          {notice}
        </p>
      ) : null}

      {/* Create Folder Form */}
      {folderFormOpen ? (
        <form
          className="mt-3 flex flex-col gap-3 rounded-3xl border border-amber-400/35 bg-[#0c1830] p-4"
          onSubmit={(e) => void handleCreateFolder(e)}
        >
          <label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-300">
            ชื่อโฟลเดอร์ใหม่
            <input
              value={folderName}
              onChange={(e) => setFolderName(e.target.value)}
              className="min-h-11 rounded-2xl border border-white/10 bg-[#07111f] px-3 text-sm font-medium text-white"
              placeholder="เช่น เอกสารสำคัญ, รูปภาพ"
              autoComplete="off"
              autoFocus
            />
          </label>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={busy}
              className="min-h-11 flex-1 rounded-full bg-gradient-to-r from-amber-400 to-orange-400 text-sm font-semibold text-[#041018] disabled:opacity-50"
            >
              {busy ? "กำลังสร้าง..." : "สร้างโฟลเดอร์"}
            </button>
            <button
              type="button"
              className="min-h-11 rounded-full border border-white/15 px-4 text-sm font-semibold text-slate-300"
              onClick={() => setFolderFormOpen(false)}
            >
              ยกเลิก
            </button>
          </div>
        </form>
      ) : null}

      {/* Upload File Form */}
      {uploadFormOpen ? (
        <form
          className="mt-3 flex flex-col gap-3 rounded-3xl border border-amber-400/35 bg-[#0c1830] p-4"
          onSubmit={(e) => void handleUploadFile(e)}
        >
          <label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-300">
            เลือกไฟล์ (PDF / เอกสาร / รูปภาพ สูงสุด 25 MB)
            <input
              type="file"
              accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,image/*"
              onChange={handleFilePick}
              className="block w-full rounded-2xl border border-white/10 bg-[#07111f] px-3 py-2.5 text-xs text-slate-200 file:mr-3 file:rounded-full file:border-0 file:bg-amber-400/20 file:px-3 file:py-1 file:text-xs file:font-semibold file:text-amber-200"
            />
          </label>
          <label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-300">
            ชื่อเอกสาร
            <input
              value={fileTitle}
              onChange={(e) => setFileTitle(e.target.value)}
              className="min-h-11 rounded-2xl border border-white/10 bg-[#07111f] px-3 text-sm font-medium text-white"
              placeholder="ชื่อเอกสาร"
              autoComplete="off"
            />
          </label>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={busy}
              className="min-h-11 flex-1 rounded-full bg-gradient-to-r from-amber-400 to-orange-400 text-sm font-semibold text-[#041018] disabled:opacity-50"
            >
              {busy ? "กำลังอัปโหลด..." : "อัปโหลด"}
            </button>
            <button
              type="button"
              className="min-h-11 rounded-full border border-white/15 px-4 text-sm font-semibold text-slate-300"
              onClick={() => setUploadFormOpen(false)}
            >
              ยกเลิก
            </button>
          </div>
        </form>
      ) : null}

      {/* Unified 2-Column Google Drive Grid (Folders + Files) */}
      {loading && folders.length === 0 && files.length === 0 ? (
        <div className="mt-4 grid grid-cols-2 gap-3">
          <div className="h-40 animate-pulse rounded-2xl border border-white/10 bg-[#0c1830]" />
          <div className="h-40 animate-pulse rounded-2xl border border-white/10 bg-[#0c1830]" />
        </div>
      ) : visibleFolders.length === 0 && visibleFiles.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-white/10 bg-[#0c1830] px-4 py-8 text-center text-xs text-slate-400">
          ยังไม่มีโฟลเดอร์หรือเอกสารในหน้านี้ กดปุ่ม + ด้านบนเพื่อสร้างโฟลเดอร์หรืออัปโหลดไฟล์
        </div>
      ) : (
        <ul className="mt-4 grid grid-cols-2 gap-3">
          {visibleFolders.map((folder) => (
            <li
              key={folder.id}
              className="flex flex-col gap-2 rounded-2xl border border-white/10 bg-[#0c1830] p-2.5 shadow-[0_6px_16px_rgba(0,0,0,0.22)] transition-colors hover:border-amber-400/40"
            >
              <div className="flex items-start gap-2">
                <button
                  type="button"
                  className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
                  onClick={() => setCurrentFolderId(folder.id)}
                  title={folder.name}
                >
                  <FolderBadgeIcon />
                  <span className="line-clamp-2 text-xs font-semibold leading-snug text-white">
                    {folder.name}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={busy}
                  aria-label={`ตัวเลือกโฟลเดอร์ ${folder.name}`}
                  title="ตัวเลือก"
                  className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-base font-bold leading-none text-slate-300 hover:bg-white/10 hover:text-white disabled:opacity-50"
                  onClick={() => setMenuTarget({ kind: "folder", folder })}
                >
                  ⋮
                </button>
              </div>
              <button
                type="button"
                className="flex aspect-[4/3] w-full items-center justify-center rounded-xl bg-[#07111f]/75 transition-colors hover:bg-[#07111f]"
                onClick={() => setCurrentFolderId(folder.id)}
                aria-label={`เปิดโฟลเดอร์ ${folder.name}`}
              >
                <FolderLargeIcon />
              </button>
            </li>
          ))}

          {visibleFiles.map((file) => {
            const imgFile = isImageFile(file);
            const pdfFile = isPdfFile(file);
            const fileUrl = `/api/documents/files/${encodeURIComponent(file.id)}`;

            return (
              <li
                key={file.id}
                className="flex flex-col gap-2 rounded-2xl border border-white/10 bg-[#0c1830] p-2.5 shadow-[0_6px_16px_rgba(0,0,0,0.22)] transition-colors hover:border-cyan-400/40"
              >
                <div className="flex items-start gap-2">
                  <a
                    href={fileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
                    title={file.title}
                  >
                    <FileTypeBadge isPdf={pdfFile} isImage={imgFile} />
                    <span className="line-clamp-2 text-xs font-semibold leading-snug text-white">
                      {file.title}
                    </span>
                  </a>
                  <button
                    type="button"
                    disabled={busy}
                    aria-label={`ตัวเลือกเอกสาร ${file.title}`}
                    title="ตัวเลือก"
                    className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-base font-bold leading-none text-slate-300 hover:bg-white/10 hover:text-white disabled:opacity-50"
                    onClick={() => setMenuTarget({ kind: "file", file })}
                  >
                    ⋮
                  </button>
                </div>

                <a
                  href={fileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block aspect-[4/3] w-full overflow-hidden rounded-xl bg-[#fffdf9]"
                  aria-label={`เปิดดูเอกสาร ${file.title}`}
                >
                  {imgFile ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={fileUrl}
                      alt={file.title}
                      className="h-full w-full object-cover"
                      loading="lazy"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col justify-between p-2.5 text-slate-700">
                      <div className="space-y-1.5">
                        <div className="h-2 w-4/5 rounded bg-slate-300" />
                        <div className="h-1.5 w-full rounded bg-slate-200" />
                        <div className="h-1.5 w-11/12 rounded bg-slate-200" />
                        <div className="h-1.5 w-3/4 rounded bg-slate-200" />
                      </div>
                      <div className="flex items-center justify-between gap-1 border-t border-slate-200 pt-1.5 text-[10px] font-semibold text-slate-500">
                        <span className="truncate">{formatThaiDateShort(file.createdAt)}</span>
                        <span className="shrink-0">{formatFileSize(file.fileSize)}</span>
                      </div>
                    </div>
                  )}
                </a>
              </li>
            );
          })}
        </ul>
      )}

      {/* Action Menu Modal (Folder or File) */}
      {menuTarget ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="เมนูตัวเลือก"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 sm:items-center"
          onClick={() => setMenuTarget(null)}
        >
          <div
            className="w-full max-w-xs rounded-3xl border border-white/15 bg-[#0c1830] p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between gap-2 border-b border-white/10 pb-2.5">
              <div className="flex min-w-0 items-center gap-2">
                {menuTarget.kind === "folder" ? (
                  <FolderBadgeIcon />
                ) : (
                  <FileTypeBadge
                    isPdf={isPdfFile(menuTarget.file)}
                    isImage={isImageFile(menuTarget.file)}
                  />
                )}
                <p className="truncate text-sm font-bold text-white">
                  {menuTarget.kind === "folder"
                    ? menuTarget.folder.name
                    : menuTarget.file.title}
                </p>
              </div>
              <button
                type="button"
                aria-label="ปิดเมนู"
                className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white/5 text-base text-slate-300"
                onClick={() => setMenuTarget(null)}
              >
                ×
              </button>
            </div>

            {menuTarget.kind === "folder" ? (
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  disabled={busy}
                  className="flex min-h-11 w-full items-center justify-center rounded-2xl border border-amber-400/35 bg-amber-400/10 text-sm font-semibold text-amber-200 disabled:opacity-50"
                  onClick={() => void handleDownloadFolder(menuTarget.folder)}
                >
                  ดาวน์โหลด
                </button>
                <button
                  type="button"
                  disabled={busy}
                  className="flex min-h-11 w-full items-center justify-center rounded-2xl border border-cyan-400/35 bg-cyan-400/10 text-sm font-semibold text-cyan-200 disabled:opacity-50"
                  onClick={() => openRenameModal(menuTarget)}
                >
                  เปลี่ยนชื่อ
                </button>
                <button
                  type="button"
                  disabled={busy}
                  className="flex min-h-11 w-full items-center justify-center rounded-2xl border border-emerald-400/35 bg-emerald-400/10 text-sm font-semibold text-emerald-200 disabled:opacity-50"
                  onClick={() => void handleShareFolder(menuTarget.folder)}
                >
                  แชร์
                </button>
                <button
                  type="button"
                  disabled={busy}
                  className="flex min-h-11 w-full items-center justify-center rounded-2xl border border-rose-400/35 bg-rose-500/10 text-sm font-semibold text-rose-300 disabled:opacity-50"
                  onClick={() => void handleDeleteFolder(menuTarget.folder)}
                >
                  ลบ
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  disabled={busy}
                  className="flex min-h-11 w-full items-center justify-center rounded-2xl border border-amber-400/35 bg-amber-400/10 text-sm font-semibold text-amber-200 disabled:opacity-50"
                  onClick={() => handleDownloadFile(menuTarget.file)}
                >
                  ดาวน์โหลด
                </button>
                <button
                  type="button"
                  disabled={busy}
                  className="flex min-h-11 w-full items-center justify-center rounded-2xl border border-cyan-400/35 bg-cyan-400/10 text-sm font-semibold text-cyan-200 disabled:opacity-50"
                  onClick={() => openRenameModal(menuTarget)}
                >
                  เปลี่ยนชื่อ
                </button>
                <button
                  type="button"
                  disabled={busy}
                  className="flex min-h-11 w-full items-center justify-center rounded-2xl border border-emerald-400/35 bg-emerald-400/10 text-sm font-semibold text-emerald-200 disabled:opacity-50"
                  onClick={() => void handleShareFile(menuTarget.file)}
                >
                  แชร์
                </button>
                <button
                  type="button"
                  disabled={busy}
                  className="flex min-h-11 w-full items-center justify-center rounded-2xl border border-rose-400/35 bg-rose-500/10 text-sm font-semibold text-rose-300 disabled:opacity-50"
                  onClick={() => void handleDeleteFile(menuTarget.file)}
                >
                  ลบ
                </button>
              </div>
            )}
          </div>
        </div>
      ) : null}
      {renameTarget ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="เปลี่ยนชื่อ"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 sm:items-center"
          onClick={() => setRenameTarget(null)}
        >
          <form
            className="flex w-full max-w-xs flex-col gap-3 rounded-3xl border border-cyan-400/35 bg-[#0c1830] p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => void handleSubmitRename(e)}
          >
            <h3 className="text-sm font-bold text-white">
              {renameTarget.kind === "folder" ? "เปลี่ยนชื่อโฟลเดอร์" : "เปลี่ยนชื่อเอกสาร"}
            </h3>
            <input
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              className="min-h-11 rounded-2xl border border-white/15 bg-[#07111f] px-3 text-sm font-medium text-white"
              placeholder={
                renameTarget.kind === "folder" ? "ชื่อโฟลเดอร์ใหม่" : "ชื่อเอกสารใหม่"
              }
              autoComplete="off"
              autoFocus
            />
            <div className="flex gap-2 pt-1">
              <button
                type="submit"
                disabled={busy}
                className="min-h-11 flex-1 rounded-full bg-gradient-to-r from-cyan-500 to-sky-500 text-sm font-semibold text-[#041018] disabled:opacity-50"
              >
                {busy ? "กำลังบันทึก..." : "บันทึก"}
              </button>
              <button
                type="button"
                disabled={busy}
                className="min-h-11 rounded-full border border-white/15 px-4 text-sm font-semibold text-slate-300"
                onClick={() => setRenameTarget(null)}
              >
                ยกเลิก
              </button>
            </div>
          </form>
        </div>
      ) : null}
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

function FolderBadgeIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-5 w-5 shrink-0 text-amber-300"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M3 6a2 2 0 0 1 2-2h4.2l2 2H19a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6Z" />
    </svg>
  );
}

function FolderLargeIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-16 w-16 shrink-0 text-amber-300"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M3 6a2 2 0 0 1 2-2h4.2l2 2H19a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6Z" />
    </svg>
  );
}

function FileTypeBadge({ isPdf, isImage }: { isPdf: boolean; isImage: boolean }) {
  if (isPdf) {
    return (
      <span className="grid h-5 w-5 shrink-0 place-items-center rounded bg-rose-600 text-[8px] font-extrabold text-white">
        PDF
      </span>
    );
  }
  if (isImage) {
    return (
      <span className="grid h-5 w-5 shrink-0 place-items-center rounded bg-emerald-600 text-[8px] font-extrabold text-white">
        IMG
      </span>
    );
  }
  return (
    <span className="grid h-5 w-5 shrink-0 place-items-center rounded bg-sky-600 text-[8px] font-extrabold text-white">
      DOC
    </span>
  );
}
