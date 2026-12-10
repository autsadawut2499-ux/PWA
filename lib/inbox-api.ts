"use client";

export type InboxLink = {
  id: string;
  title: string;
  description: string;
  url: string;
  imageUrl: string;
};

export async function fetchInboxLinks(): Promise<InboxLink[]> {
  const response = await fetch("/api/inbox", { cache: "no-store" });
  if (!response.ok) return [];
  const data = (await response.json()) as { links?: InboxLink[] };
  return Array.isArray(data.links) ? data.links : [];
}

export async function createInboxLink(input: {
  url: string;
  description?: string;
  title?: string;
  imageUrl?: string;
}): Promise<InboxLink> {
  const response = await fetch("/api/inbox", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = (await response.json()) as { link?: InboxLink; error?: string };
  if (!response.ok || !data.link) {
    throw new Error(data.error || "บันทึกลิงก์ไม่สำเร็จ");
  }
  return data.link;
}

export async function updateInboxLink(
  id: string,
  input: { title: string; description: string; url: string; imageUrl?: string },
): Promise<InboxLink> {
  const response = await fetch(`/api/inbox/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = (await response.json()) as { link?: InboxLink; error?: string };
  if (!response.ok || !data.link) {
    throw new Error(data.error || "แก้ไขลิงก์ไม่สำเร็จ");
  }
  return data.link;
}

export async function deleteInboxLink(id: string): Promise<void> {
  const response = await fetch(`/api/inbox/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
  if (!response.ok) {
    const data = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(data?.error || "ลบลิงก์ไม่สำเร็จ");
  }
}
