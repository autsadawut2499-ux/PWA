export const HOMEWORK_SUBJECTS = [
  "ภาษาไทย",
  "คณิตศาสตร์",
  "วิทยาศาสตร์",
  "สังคมศึกษา",
  "ประวัติศาสตร์",
  "ภาษาอังกฤษ",
  "สุขศึกษาและพลศึกษา",
  "ศิลปะ",
  "การงานอาชีพ",
  "อื่นๆ",
] as const;

export const OTHER_SUBJECT_OPTION = "อื่นๆ";

export type HomeworkItem = {
  id: string;
  title: string;
  subject: string;
  dueDate: string; // YYYY-MM-DD
  details: string;
  submitted: boolean;
  createdAt: number | string;
};

export type HomeworkStatusTone = "done" | "upcoming" | "today" | "overdue";

export type HomeworkStatus = {
  label: string;
  tone: HomeworkStatusTone;
};

const STORAGE_KEY = "achirawarit9-homework-v1";

export function getHomeworkStatus(dueDate: string, submitted: boolean): HomeworkStatus {
  if (submitted) {
    return { label: "ส่งแล้ว", tone: "done" };
  }

  const parts = dueDate.split("-").map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) {
    return { label: "ยังไม่ส่ง", tone: "upcoming" };
  }

  const [year, month, day] = parts;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const due = new Date(year, month - 1, day);
  const diffDays = Math.round((due.getTime() - today.getTime()) / 86_400_000);

  if (diffDays > 0) {
    return { label: `เหลืออีก ${diffDays} วัน`, tone: "upcoming" };
  }
  if (diffDays === 0) {
    return { label: "ส่งวันนี้", tone: "today" };
  }
  return { label: "ส่งไม่ทัน", tone: "overdue" };
}

const THAI_MONTHS = [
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
];

export function formatDueDate(isoDate: string): string {
  const parts = isoDate.split("-").map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return isoDate;
  const [year, month, day] = parts;
  const thaiMonth = THAI_MONTHS[month - 1] ?? "";
  return `${day} ${thaiMonth} ${year + 543}`;
}

export function readHomeworkItems(): HomeworkItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((entry) => {
      if (!entry || typeof entry !== "object") return [];
      const rec = entry as Record<string, unknown>;
      if (
        typeof rec.id !== "string" ||
        typeof rec.title !== "string" ||
        typeof rec.subject !== "string" ||
        typeof rec.dueDate !== "string"
      ) {
        return [];
      }
      return [
        {
          id: rec.id,
          title: rec.title,
          subject: rec.subject,
          dueDate: rec.dueDate,
          details: typeof rec.details === "string" ? rec.details : "",
          submitted: Boolean(rec.submitted),
          createdAt:
            typeof rec.createdAt === "number" || typeof rec.createdAt === "string"
              ? rec.createdAt
              : 0,
        },
      ];
    });
  } catch {
    return [];
  }
}

export function writeHomeworkItems(items: HomeworkItem[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {}
}

export async function fetchHomeworkItems(): Promise<HomeworkItem[]> {
  const res = await fetch("/api/homework", { cache: "no-store" });
  const data = (await res.json()) as { items?: HomeworkItem[]; error?: string };
  if (!res.ok || !Array.isArray(data.items)) {
    throw new Error(data.error || "โหลดรายการบันทึกส่งงานไม่สำเร็จ");
  }
  writeHomeworkItems(data.items);
  return data.items;
}

export async function createHomeworkItem(input: {
  title: string;
  subject: string;
  dueDate: string;
  details: string;
}): Promise<HomeworkItem> {
  const res = await fetch("/api/homework", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = (await res.json()) as { item?: HomeworkItem; error?: string };
  if (!res.ok || !data.item) {
    throw new Error(data.error || "บันทึกส่งงานไม่สำเร็จ");
  }
  return data.item;
}

export async function updateHomeworkItem(
  id: string,
  patch: Partial<Pick<HomeworkItem, "title" | "subject" | "dueDate" | "details" | "submitted">>,
): Promise<HomeworkItem> {
  const res = await fetch(`/api/homework/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(patch),
  });
  const data = (await res.json()) as { item?: HomeworkItem; error?: string };
  if (!res.ok || !data.item) {
    throw new Error(data.error || "แก้ไขรายการงานไม่สำเร็จ");
  }
  return data.item;
}

export async function deleteHomeworkItem(id: string): Promise<void> {
  const res = await fetch(`/api/homework/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(data.error || "ลบรายการงานไม่สำเร็จ");
  }
}
