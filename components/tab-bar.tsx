"use client";

export type AppTab = "home" | "music" | "inbox" | "profile";

type TabBarProps = {
  tab: AppTab;
  onHome: () => void;
  onMusic: () => void;
  onInbox: () => void;
  onProfile: () => void;
};

export function TabBar({ tab, onHome, onMusic, onInbox, onProfile }: TabBarProps) {
  const items = [
    { id: "home" as const, label: "Videos", icon: <VideosIcon />, onClick: onHome },
    { id: "music" as const, label: "Music", icon: <MusicIcon />, onClick: onMusic },
    { id: "inbox" as const, label: "Inbox", icon: <MailIcon />, onClick: onInbox },
    { id: "profile" as const, label: "Home", icon: <UserIcon />, onClick: onProfile },
  ];

  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-[#0b1224]/95 backdrop-blur sm:static sm:inset-x-auto sm:shrink-0">
      <div className="mx-auto grid max-w-md grid-cols-4 px-2 pb-[max(0.4rem,env(safe-area-inset-bottom))] pt-1 sm:max-w-none sm:pb-2">
        {items.map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              className={`flex min-h-14 flex-col items-center justify-center gap-1 text-[11px] font-medium ${
                active ? "text-white" : "text-slate-500"
              }`}
              aria-current={active ? "page" : undefined}
              onClick={item.onClick}
            >
              {item.icon}
              {item.label}
            </button>
          );
        })}
      </div>
    </nav>
  );
}

function VideosIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <rect x="3" y="5" width="18" height="14" rx="3" />
      <path d="m10 9 5 3-5 3V9Z" fill="currentColor" stroke="none" />
    </svg>
  );
}

function MusicIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M9 18V5l12-2v13" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="6" cy="18" r="3" />
      <circle cx="18" cy="16" r="3" />
    </svg>
  );
}

function MailIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m4 7 8 6 8-6" />
    </svg>
  );
}

function UserIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <circle cx="12" cy="8" r="3" />
      <path d="M5 19c1.5-3 4-4.5 7-4.5S17.5 16 19 19" />
    </svg>
  );
}
