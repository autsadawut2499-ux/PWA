export type DocFolder = {
  id: string;
  name: string;
  parentId: string | null;
  createdAt: string;
};

export type DocFile = {
  id: string;
  title: string;
  subject: string;
  folderId: string | null;
  fileName: string;
  mimeType: string;
  fileSize: number;
  r2Key: string;
  r2Url: string;
  createdAt: string;
};

export type DocumentsPayload = {
  mode: "neon" | "sample";
  r2Configured: boolean;
  folders: DocFolder[];
  files: DocFile[];
};

const STORAGE_KEY = "achirawarit9-documents-v1";

export function loadCachedDocuments(): { folders: DocFolder[]; files: DocFile[] } {
  if (typeof window === "undefined") return { folders: [], files: [] };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { folders: [], files: [] };
    const parsed = JSON.parse(raw) as Partial<{ folders: DocFolder[]; files: DocFile[] }>;
    return {
      folders: Array.isArray(parsed.folders) ? parsed.folders : [],
      files: Array.isArray(parsed.files) ? parsed.files : [],
    };
  } catch {
    return { folders: [], files: [] };
  }
}

export function saveCachedDocuments(folders: DocFolder[], files: DocFile[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ folders, files }));
  } catch {
    // ignore quota errors
  }
}

export async function fetchDocuments(): Promise<DocumentsPayload> {
  const res = await fetch("/api/documents", { cache: "no-store" });
  const data = (await res.json()) as DocumentsPayload & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || "โหลดข้อมูลคลังเอกสารไม่สำเร็จ");
  }
  saveCachedDocuments(data.folders, data.files);
  return data;
}

export async function createDocFolder(
  name: string,
  parentId: string | null,
): Promise<DocFolder> {
  const res = await fetch("/api/documents/folders", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, parentId }),
  });
  const data = (await res.json()) as { folder?: DocFolder; error?: string };
  if (!res.ok || !data.folder) {
    throw new Error(data.error || "สร้างโฟลเดอร์ไม่สำเร็จ");
  }
  return data.folder;
}

export async function renameDocFolder(id: string, name: string): Promise<DocFolder> {
  const res = await fetch(`/api/documents/folders/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name }),
  });
  const data = (await res.json()) as { folder?: DocFolder; error?: string };
  if (!res.ok || !data.folder) {
    throw new Error(data.error || "เปลี่ยนชื่อโฟลเดอร์ไม่สำเร็จ");
  }
  return data.folder;
}

export async function deleteDocFolder(id: string): Promise<void> {
  const res = await fetch(`/api/documents/folders/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(data.error || "ลบโฟลเดอร์ไม่สำเร็จ");
  }
}

export async function uploadDocFile(params: {
  file: File;
  title: string;
  subject: string;
  folderId: string | null;
}): Promise<DocFile> {
  const form = new FormData();
  form.append("file", params.file);
  form.append("title", params.title);
  form.append("subject", params.subject);
  if (params.folderId) {
    form.append("folderId", params.folderId);
  }

  const res = await fetch("/api/documents/files", {
    method: "POST",
    body: form,
  });
  const data = (await res.json()) as { file?: DocFile; error?: string };
  if (!res.ok || !data.file) {
    throw new Error(data.error || "อัปโหลดเอกสารไม่สำเร็จ");
  }
  return data.file;
}

export async function renameDocFile(id: string, title: string): Promise<DocFile> {
  const res = await fetch(`/api/documents/files/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title }),
  });
  const data = (await res.json()) as { file?: DocFile; error?: string };
  if (!res.ok || !data.file) {
    throw new Error(data.error || "เปลี่ยนชื่อเอกสารไม่สำเร็จ");
  }
  return data.file;
}

export async function deleteDocFile(id: string): Promise<void> {
  const res = await fetch(`/api/documents/files/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(data.error || "ลบเอกสารไม่สำเร็จ");
  }
}

export function formatFileSize(bytes: number): string {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
