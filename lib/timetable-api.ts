"use client";

const LOCAL_KEY = "achirawarit9-timetable-v1";

function readLocal(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(LOCAL_KEY);
  } catch {
    return null;
  }
}

function writeLocal(value: string | null) {
  if (typeof window === "undefined") return;
  try {
    if (value) {
      window.localStorage.setItem(LOCAL_KEY, value);
    } else {
      window.localStorage.removeItem(LOCAL_KEY);
    }
  } catch {}
}

export async function fetchTimetable(): Promise<string | null> {
  try {
    const response = await fetch("/api/timetable", { cache: "no-store" });
    if (!response.ok) return readLocal();
    const data = (await response.json()) as { mode?: string; imageData?: string | null };
    if (data.mode === "sample") return readLocal();
    return data.imageData ?? null;
  } catch {
    return readLocal();
  }
}

export async function saveTimetable(imageData: string): Promise<string> {
  const response = await fetch("/api/timetable", {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ imageData }),
  });
  const data = (await response.json().catch(() => null)) as {
    mode?: string;
    imageData?: string;
    error?: string;
  } | null;
  if (response.status === 503 && data?.mode === "sample") {
    writeLocal(imageData);
    return imageData;
  }
  if (!response.ok || !data?.imageData) {
    throw new Error(data?.error || "บันทึกรูปตารางเรียนไม่สำเร็จ");
  }
  writeLocal(null);
  return data.imageData;
}

export async function deleteTimetable(): Promise<void> {
  const response = await fetch("/api/timetable", { method: "DELETE" });
  const data = (await response.json().catch(() => null)) as {
    mode?: string;
    error?: string;
  } | null;
  if (response.status === 503 && data?.mode === "sample") {
    writeLocal(null);
    return;
  }
  if (!response.ok) {
    throw new Error(data?.error || "ลบรูปตารางเรียนไม่สำเร็จ");
  }
  writeLocal(null);
}
