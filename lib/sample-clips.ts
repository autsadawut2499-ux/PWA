import type { FeedClip } from "@/lib/feed-clip";

const SAMPLE_KEY = "clip-tiw-m2-sample-clips-v1";

type StoredSample = {
  id: string;
  subjectId: string;
  title: string;
  description: string;
  youtubeId: string;
  sortOrder: number;
};

function readStored(): StoredSample[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(SAMPLE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((item) => {
      if (!item || typeof item !== "object") return [];
      const record = item as Record<string, unknown>;
      if (
        typeof record.id !== "string" ||
        typeof record.subjectId !== "string" ||
        typeof record.title !== "string" ||
        typeof record.youtubeId !== "string" ||
        typeof record.sortOrder !== "number"
      ) {
        return [];
      }
      return [
        {
          id: record.id,
          subjectId: record.subjectId,
          title: record.title,
          description: typeof record.description === "string" ? record.description : "",
          youtubeId: record.youtubeId,
          sortOrder: record.sortOrder,
        },
      ];
    });
  } catch {
    return [];
  }
}

function writeStored(clips: StoredSample[]) {
  window.localStorage.setItem(SAMPLE_KEY, JSON.stringify(clips));
}

export function readLocalSampleClips(): FeedClip[] {
  return readStored().map((clip) => ({
    ...clip,
    sample: true,
    deletable: true,
  }));
}

export function appendLocalSampleClip(input: {
  subjectId: string;
  title: string;
  description?: string;
  youtubeId: string;
}): FeedClip {
  const existing = readStored();
  const sortOrder =
    existing
      .filter((clip) => clip.subjectId === input.subjectId)
      .reduce((max, clip) => Math.max(max, clip.sortOrder), -1) + 1;
  const clip: StoredSample = {
    id: `sample-${crypto.randomUUID()}`,
    subjectId: input.subjectId,
    title: input.title,
    description: input.description ?? "",
    youtubeId: input.youtubeId,
    sortOrder,
  };
  writeStored([...existing, clip]);
  return { ...clip, sample: true, deletable: true };
}

export function updateLocalSampleClip(
  id: string,
  input: { title: string; description: string; youtubeId: string },
): FeedClip | null {
  const existing = readStored();
  let updated: StoredSample | null = null;
  const next = existing.map((clip) => {
    if (clip.id !== id) return clip;
    updated = {
      ...clip,
      title: input.title,
      description: input.description,
      youtubeId: input.youtubeId,
    };
    return updated;
  });
  if (!updated) return null;
  writeStored(next);
  return { ...(updated as StoredSample), sample: true, deletable: true };
}

export function removeLocalSampleClip(id: string) {
  writeStored(readStored().filter((clip) => clip.id !== id));
}
