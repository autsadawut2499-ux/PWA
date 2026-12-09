export type ClipMode = "neon" | "sample";

export type FeedClip = {
  id: string;
  subjectId: string;
  title: string;
  description: string;
  youtubeId: string;
  sortOrder: number;
  sample: boolean;
  deletable: boolean;
};

export type ClipFeed = {
  status: "loading" | "ready" | "error";
  mode: ClipMode;
  clips: FeedClip[];
  error: string | null;
};
