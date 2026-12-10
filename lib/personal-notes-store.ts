export type PersonalNote = {
  id: string;
  title: string;
  content: string;
  createdAt: string; // ISO string
  updatedAt?: string; // ISO string
};

const STORAGE_KEY = "achirawarit9-personal-notes-v1";

const THAI_MONTHS_SHORT = [
  "ม.ค.",
  "ก.พ.",
  "มี.ค.",
  "เม.ย.",
  "พ.ค.",
  "มิ.ย.",
  "ก.ค.",
  "ส.ค.",
  "ก.ย.",
  "ต.ค.",
  "พ.ย.",
  "ธ.ค.",
] as const;

const THAI_MONTHS_FULL = [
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
] as const;

export function loadPersonalNotes(): PersonalNote[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is PersonalNote =>
          item &&
          typeof item.id === "string" &&
          typeof item.title === "string" &&
          typeof item.content === "string" &&
          typeof item.createdAt === "string",
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch {
    return [];
  }
}

export function savePersonalNotes(notes: PersonalNote[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
  } catch {
    // ignore quota errors
  }
}

export async function fetchPersonalNotes(): Promise<{
  mode: "neon" | "sample";
  notes: PersonalNote[];
}> {
  const response = await fetch("/api/personal-notes", { cache: "no-store" });
  if (!response.ok) {
    throw new Error("โหลดบันทึกส่วนตัวไม่สำเร็จ");
  }
  const data = (await response.json()) as {
    mode?: "neon" | "sample";
    notes?: PersonalNote[];
  };
  const notes = Array.isArray(data.notes) ? data.notes : [];
  if (data.mode === "neon") {
    savePersonalNotes(notes);
  }
  return { mode: data.mode === "neon" ? "neon" : "sample", notes };
}

export async function createPersonalNote(input: {
  title: string;
  content: string;
}): Promise<PersonalNote> {
  const response = await fetch("/api/personal-notes", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = (await response.json().catch(() => ({}))) as {
    note?: PersonalNote;
    error?: string;
  };
  if (!response.ok || !data.note) {
    throw new Error(data.error ?? "บันทึกส่วนตัวไม่สำเร็จ");
  }
  return data.note;
}

export async function updatePersonalNote(
  id: string,
  input: { title: string; content: string },
): Promise<PersonalNote> {
  const response = await fetch(`/api/personal-notes/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = (await response.json().catch(() => ({}))) as {
    note?: PersonalNote;
    error?: string;
  };
  if (!response.ok || !data.note) {
    throw new Error(data.error ?? "แก้ไขบันทึกส่วนตัวไม่สำเร็จ");
  }
  return data.note;
}

export async function deletePersonalNote(id: string): Promise<void> {
  const response = await fetch(`/api/personal-notes/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
  if (!response.ok) {
    const data = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(data.error ?? "ลบบันทึกส่วนตัวไม่สำเร็จ");
  }
}

export function formatThaiDateShort(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  const day = date.getDate();
  const month = THAI_MONTHS_SHORT[date.getMonth()] ?? "";
  const yearBE = date.getFullYear() + 543;
  return `${day} ${month} ${yearBE}`;
}

export function formatThaiDateFull(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  const day = date.getDate();
  const month = THAI_MONTHS_FULL[date.getMonth()] ?? "";
  const yearBE = date.getFullYear() + 543;
  return `${day} ${month} ${yearBE}`;
}
