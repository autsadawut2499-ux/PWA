export type Clip = {
  id: string;
  title: string;
  youtubeId: string | null;
};

export type Subject = {
  id: string;
  name: string;
  clips: Clip[];
};

export type UserClip = {
  id: string;
  title: string;
  youtubeId: string;
};

export type ShownClip = Clip & {
  source: "seed" | "user";
};
