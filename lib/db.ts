import { neon } from "@neondatabase/serverless";
import { APP_CONFIG } from "@/lib/config";
import type { FeedClip } from "@/lib/feed-clip";
import type { Subject } from "@/lib/types";
import subjectsFile from "@/data/subjects.json";

export type ClipRow = {
  id: string;
  subject_id: string;
  title: string;
  description?: string | null;
  youtube_id: string;
  sort_order: number;
  created_at: string | Date;
};

const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;

export function databaseUrl() {
  const value = process.env.DATABASE_URL?.trim();
  return value ? value : null;
}

export function subjectIds() {
  return new Set([
    ...subjectsFile.subjects.map((subject) => subject.id),
    APP_CONFIG.musicSubjectId,
  ]);
}

export function sampleCatalogClips(): FeedClip[] {
  const subjects = subjectsFile.subjects as Subject[];
  return subjects.flatMap((subject) =>
    subject.clips.flatMap((clip, index) => {
      if (!clip.youtubeId) return [];
      return [
        {
          id: clip.id,
          subjectId: subject.id,
          title: clip.title,
          description: "",
          youtubeId: clip.youtubeId,
          sortOrder: index,
          sample: true,
          deletable: false,
        },
      ];
    }),
  );
}

export function isYouTubeId(value: string) {
  return YOUTUBE_ID.test(value);
}

export function sqlClient() {
  const url = databaseUrl();
  if (!url) return null;
  return neon(url);
}

export function rowToClip(row: ClipRow): FeedClip {
  return {
    id: row.id,
    subjectId: row.subject_id,
    title: row.title,
    description: row.description ?? "",
    youtubeId: row.youtube_id,
    sortOrder: row.sort_order,
    sample: false,
    deletable: true,
  };
}
