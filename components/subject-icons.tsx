import type { ReactNode } from "react";

type IconProps = { className?: string };

function Icon({ className, children }: IconProps & { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.15"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ filter: "drop-shadow(0 0 5px currentColor)" }}
    >
      {children}
    </svg>
  );
}

function Cell({ x, y }: { x: number; y: number }) {
  return <rect x={x} y={y} width="28" height="28" rx="7" />;
}

export function SubjectIcon({ id, className = "h-16 w-16" }: { id: string; className?: string }) {
  switch (id) {
    case "math":
      return (
        <Icon className={className}>
          <Cell x={2} y={2} />
          <path d="M16 8 8 24h16Z" strokeDasharray="1.4 2.6" />
          <Cell x={34} y={2} />
          <path d="M48 8v16M40 16h16" />
          <Cell x={2} y={34} />
          <path d="M10 42l12 12M22 42 10 54" />
          <Cell x={34} y={34} />
          <path d="M40 44h16M40 52h16" />
        </Icon>
      );
    case "science":
      return (
        <Icon className={className}>
          <circle cx="24" cy="22" r="3.2" />
          <ellipse cx="24" cy="22" rx="15" ry="6" />
          <ellipse cx="24" cy="22" rx="15" ry="6" transform="rotate(60 24 22)" />
          <ellipse cx="24" cy="22" rx="15" ry="6" transform="rotate(120 24 22)" />
          <path d="M40 26h12v5l7 16a7 7 0 0 1-6.4 10H39.4a7 7 0 0 1-6.4-10l7-16v-5Z" />
          <path d="M36 40h16" />
        </Icon>
      );
    case "computing":
      return (
        <Icon className={className}>
          <rect x="8" y="10" width="48" height="32" rx="6" />
          <path d="M24 50h16M32 42v8" />
          <path d="M22 26l-6 4 6 4M42 26l6 4-6 4M34 22l-4 16" />
        </Icon>
      );
    case "design-tech":
      return (
        <Icon className={className}>
          <path d="M14 46 40 16l8 8L22 54H14v-8Z" />
          <path d="M36 20l8 8" />
          <path d="M10 56h28" />
          <path d="M44 40l8 4-10 10" />
        </Icon>
      );
    case "thai":
      return (
        <Icon className={className}>
          <path d="M12 16h28a6 6 0 0 1 6 6v28H18a6 6 0 0 1-6-6V16Z" />
          <path d="M18 16v28" />
          <path d="M26 26h12M26 34h12M26 42h8" />
        </Icon>
      );
    case "english":
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true" style={{ filter: "drop-shadow(0 0 5px currentColor)" }}>
          <path
            d="M10 8h30a8 8 0 0 1 8 8v10a8 8 0 0 1-8 8H24l-10 8V34h-4a8 8 0 0 1-8-8V16a8 8 0 0 1 8-8Z"
            stroke="currentColor"
            strokeWidth="2.15"
            strokeLinejoin="round"
          />
          <path d="M16 16h18M16 22h12M16 28h8" stroke="currentColor" strokeWidth="2.15" strokeLinecap="round" />
          <text x="14" y="58" fill="currentColor" fontSize="16" fontWeight="700" fontFamily="ui-sans-serif, sans-serif">
            A
          </text>
          <text x="28" y="58" fill="currentColor" fontSize="14" fontWeight="700" fontFamily="ui-sans-serif, sans-serif">
            B
          </text>
          <text x="42" y="58" fill="currentColor" fontSize="14" fontWeight="700" fontFamily="ui-sans-serif, sans-serif">
            C
          </text>
        </svg>
      );
    case "social":
      return (
        <Icon className={className}>
          <circle cx="32" cy="32" r="18" />
          <path d="M14 32h36" />
          <path d="M32 14c5 5 8 11 8 18s-3 13-8 18c-5-5-8-11-8-18s3-13 8-18Z" />
        </Icon>
      );
    case "history":
      return (
        <Icon className={className}>
          <path d="M22 16h20M16 22h32" />
          <path d="M18 16c0-4 3-6 6-6M46 16c0-4-3-6-6-6" />
          <path d="M22 22v24M32 22v24M42 22v24" />
          <path d="M18 46h28M14 52h36M16 49h32" />
        </Icon>
      );
    case "health":
      return (
        <Icon className={className}>
          <path d="M32 54 14 36a12 12 0 0 1 17-17l1 1 1-1a12 12 0 0 1 17 17L32 54Z" />
          <path d="M20 34h6l3-6 4 12 3-6h8" />
        </Icon>
      );
    case "pe":
      return (
        <Icon className={className}>
          <path d="M32 10v8" />
          <circle cx="32" cy="8" r="2.2" fill="currentColor" stroke="none" />
          <rect x="14" y="18" width="36" height="30" rx="8" />
          <path d="M8 30h6M50 30h6M8 38h6M50 38h6" />
          <circle cx="25" cy="31" r="2.8" fill="currentColor" stroke="none" />
          <circle cx="39" cy="31" r="2.8" fill="currentColor" stroke="none" />
          <path d="M25 41h14" />
        </Icon>
      );
    case "visual-art":
      return (
        <Icon className={className}>
          <path d="M32 12a20 20 0 1 0 6 39c5 0 8-3 8-7s-3-6-7-6H36" />
          <circle cx="22" cy="28" r="2.2" fill="currentColor" stroke="none" />
          <circle cx="32" cy="22" r="2.2" fill="currentColor" stroke="none" />
          <circle cx="42" cy="28" r="2.2" fill="currentColor" stroke="none" />
        </Icon>
      );
    case "music":
      return (
        <Icon className={className}>
          <path d="M26 50V16l22-6v30" />
          <circle cx="20" cy="50" r="6" />
          <circle cx="42" cy="40" r="6" />
        </Icon>
      );
    case "dance":
      return (
        <Icon className={className}>
          <circle cx="36" cy="12" r="4" />
          <path d="M36 16 26 32l10 4-8 16M36 24l12 6 4 16M24 32l-8 6" />
        </Icon>
      );
    default:
      return (
        <Icon className={className}>
          <rect x="16" y="22" width="32" height="24" rx="4" />
          <path d="M24 22v-4a8 8 0 0 1 16 0v4M32 32v6" />
        </Icon>
      );
  }
}
