export const APP_CONFIG = {
  name: "Achirawarit9",
  description: "รวมคลิปติวตามรายวิชา เลือกวิชาแล้วดูคลิปบนหน้าเดียวกัน",
  school: "Khon Kaen Wittayayon School",
  profileImage: "/profile.png",
  musicSubjectId: "music",
} as const;

export const NO_STORE_HEADERS = { "cache-control": "no-store" } as const;

export const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export type SubjectStyle = {
  ring: string;
  icon: string;
  pill: string;
};

const DEFAULT_SUBJECT_STYLE: SubjectStyle = {
  ring: "border-cyan-400/80",
  icon: "text-cyan-300",
  pill: "bg-cyan-400/20 text-cyan-100",
};

export const SUBJECT_STYLES: Record<string, SubjectStyle> = {
  math: {
    ring: "border-cyan-400/90 shadow-[0_0_18px_rgba(34,211,238,0.28)]",
    icon: "text-cyan-300",
    pill: "bg-cyan-400/20 text-cyan-100",
  },
  science: {
    ring: "border-emerald-400/90 shadow-[0_0_18px_rgba(52,211,153,0.28)]",
    icon: "text-emerald-300",
    pill: "bg-emerald-400/20 text-emerald-100",
  },
  computing: {
    ring: "border-sky-400/90 shadow-[0_0_18px_rgba(56,189,248,0.28)]",
    icon: "text-sky-300",
    pill: "bg-sky-400/20 text-sky-100",
  },
  "design-tech": {
    ring: "border-fuchsia-400/90 shadow-[0_0_18px_rgba(232,121,249,0.28)]",
    icon: "text-fuchsia-300",
    pill: "bg-fuchsia-400/20 text-fuchsia-100",
  },
  thai: {
    ring: "border-rose-400/90 shadow-[0_0_18px_rgba(251,113,133,0.28)]",
    icon: "text-rose-300",
    pill: "bg-rose-400/20 text-rose-100",
  },
  english: {
    ring: "border-violet-400/90 shadow-[0_0_18px_rgba(167,139,250,0.32)]",
    icon: "text-violet-300",
    pill: "bg-violet-400/20 text-violet-100",
  },
  social: {
    ring: "border-teal-400/90 shadow-[0_0_18px_rgba(45,212,191,0.28)]",
    icon: "text-teal-300",
    pill: "bg-teal-400/20 text-teal-100",
  },
  history: {
    ring: "border-orange-400/90 shadow-[0_0_18px_rgba(251,146,60,0.32)]",
    icon: "text-orange-300",
    pill: "bg-orange-500/25 text-orange-100",
  },
  civics: {
    ring: "border-indigo-400/90 shadow-[0_0_18px_rgba(129,140,248,0.28)]",
    icon: "text-indigo-300",
    pill: "bg-indigo-400/20 text-indigo-100",
  },
  health: {
    ring: "border-pink-400/90 shadow-[0_0_18px_rgba(244,114,182,0.28)]",
    icon: "text-pink-300",
    pill: "bg-pink-400/20 text-pink-100",
  },
  pe: {
    ring: "border-lime-400/90 shadow-[0_0_18px_rgba(163,230,53,0.28)]",
    icon: "text-lime-300",
    pill: "bg-lime-400/20 text-lime-100",
  },
  "visual-art": {
    ring: "border-amber-400/90 shadow-[0_0_18px_rgba(251,191,36,0.28)]",
    icon: "text-amber-300",
    pill: "bg-amber-500/25 text-amber-100",
  },
  career: {
    ring: "border-cyan-300/90 shadow-[0_0_18px_rgba(103,232,249,0.28)]",
    icon: "text-cyan-200",
    pill: "bg-cyan-300/15 text-cyan-50",
  },
};

export function getSubjectStyle(subjectId: string): SubjectStyle {
  return SUBJECT_STYLES[subjectId] ?? DEFAULT_SUBJECT_STYLE;
}
