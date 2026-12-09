"use client";

import type { ClipFeed, ClipMode, FeedClip } from "@/lib/feed-clip";
import {
  appendLocalSampleClip,
  readLocalSampleClips,
  removeLocalSampleClip,
  updateLocalSampleClip,
} from "@/lib/sample-clips";

const INITIAL: ClipFeed = {
  status: "loading",
  mode: "sample",
  clips: [],
  error: null,
};

let snapshot: ClipFeed = INITIAL;
const listeners = new Set<() => void>();
let inflight: Promise<void> | null = null;

function emit(next: ClipFeed) {
  snapshot = next;
  listeners.forEach((listener) => listener());
}

function rank(clip: FeedClip) {
  const group = clip.sample && clip.deletable ? 1 : 0;
  return group * 10000 + clip.sortOrder;
}

function byOrder(left: FeedClip, right: FeedClip) {
  return rank(left) - rank(right) || left.title.localeCompare(right.title, "th");
}

export function subscribeFeed(onChange: () => void) {
  listeners.add(onChange);
  void loadFeed();
  return () => {
    listeners.delete(onChange);
  };
}

export function feedSnapshot() {
  return snapshot;
}

export function feedServerSnapshot(): ClipFeed {
  return INITIAL;
}

export function loadFeed() {
  if (!inflight) {
    inflight = pullFeed().catch(() => {
      inflight = null;
    });
  }
  return inflight;
}

async function pullFeed() {
  const response = await fetch("/api/clips", { cache: "no-store" });
  if (!response.ok) {
    emit({
      status: "error",
      mode: "sample",
      clips: [],
      error: "โหลดคลิปไม่สำเร็จ",
    });
    throw new Error("load failed");
  }
  const data = (await response.json()) as { mode: ClipMode; clips: FeedClip[] };
  const local = data.mode === "sample" ? readLocalSampleClips() : [];
  emit({
    status: "ready",
    mode: data.mode,
    clips: [...data.clips, ...local].sort(byOrder),
    error: null,
  });
}

export async function addSharedClip(input: {
  subjectId: string;
  title: string;
  description?: string;
  youtubeId: string;
}): Promise<FeedClip> {
  await loadFeed();
  if (snapshot.mode === "sample") {
    const clip = appendLocalSampleClip(input);
    emit({ ...snapshot, clips: [...snapshot.clips, clip].sort(byOrder) });
    return clip;
  }

  const response = await fetch("/api/clips", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = (await response.json()) as { clip?: FeedClip; error?: string; mode?: ClipMode };
  if (response.status === 503 && data.mode === "sample") {
    const clip = appendLocalSampleClip(input);
    emit({
      status: "ready",
      mode: "sample",
      clips: [...snapshot.clips, clip].sort(byOrder),
      error: null,
    });
    return clip;
  }
  if (!response.ok || !data.clip) {
    throw new Error(data.error || "ฝังคลิปไม่สำเร็จ");
  }
  emit({ ...snapshot, clips: [...snapshot.clips, data.clip].sort(byOrder) });
  return data.clip;
}

export async function updateSharedClip(
  clip: FeedClip,
  input: { title: string; description: string; youtubeId: string },
): Promise<FeedClip> {
  if (clip.deletable && clip.sample) {
    const updated = updateLocalSampleClip(clip.id, input);
    if (!updated) throw new Error("ไม่พบคลิป");
    emit({
      ...snapshot,
      clips: snapshot.clips.map((item) => (item.id === clip.id ? updated : item)).sort(byOrder),
    });
    return updated;
  }

  const response = await fetch(`/api/clips/${encodeURIComponent(clip.id)}`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = (await response.json().catch(() => null)) as {
    clip?: FeedClip;
    error?: string;
  } | null;
  if (!response.ok || !data?.clip) {
    throw new Error(data?.error || "แก้ไขคลิปไม่สำเร็จ");
  }
  emit({
    ...snapshot,
    clips: snapshot.clips.map((item) => (item.id === clip.id ? data.clip! : item)).sort(byOrder),
  });
  return data.clip;
}

export async function deleteSharedClip(clip: FeedClip) {
  if (clip.deletable && clip.sample) {
    removeLocalSampleClip(clip.id);
    emit({ ...snapshot, clips: snapshot.clips.filter((item) => item.id !== clip.id) });
    return;
  }

  const response = await fetch(`/api/clips/${encodeURIComponent(clip.id)}`, {
    method: "DELETE",
  });
  if (!response.ok) {
    const data = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(data?.error || "ลบคลิปไม่สำเร็จ");
  }
  emit({ ...snapshot, clips: snapshot.clips.filter((item) => item.id !== clip.id) });
}
