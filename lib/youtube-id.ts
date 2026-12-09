const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;

const HOSTS = new Set([
  "youtu.be",
  "youtube.com",
  "m.youtube.com",
  "music.youtube.com",
  "youtube-nocookie.com",
]);

function isYouTubeHost(hostname: string): boolean {
  const host = hostname.replace(/^www\./, "").toLowerCase();
  return (
    HOSTS.has(host) ||
    host.endsWith(".youtube.com") ||
    host.endsWith(".youtube-nocookie.com")
  );
}

function extractCandidate(input: string): string {
  const trimmed = input.trim();
  const src = trimmed.match(/src\s*=\s*["']([^"']+)["']/i);
  if (src?.[1]) return src[1].trim();

  const absolute = trimmed.match(/https?:\/\/[^\s"'<>]+/i);
  if (absolute?.[0]) return absolute[0];

  const bare = trimmed.match(
    /(?:www\.|m\.|music\.)?(?:youtube\.com|youtube-nocookie\.com|youtu\.be)\/[^\s"'<>]+/i,
  );
  if (bare?.[0]) return bare[0];

  return trimmed;
}

function idFromUrl(candidate: string): string | null {
  const cleaned = candidate.trim().replace(/[)\].,]+$/, "");
  if (YOUTUBE_ID.test(cleaned)) return cleaned;

  const withProtocol = /^https?:\/\//i.test(cleaned)
    ? cleaned
    : cleaned.startsWith("//")
      ? `https:${cleaned}`
      : /^(?:www\.|m\.|music\.)?(?:youtube\.com|youtube-nocookie\.com|youtu\.be)\//i.test(
            cleaned,
          )
        ? `https://${cleaned}`
        : null;

  if (!withProtocol) return null;

  let url: URL;
  try {
    url = new URL(withProtocol);
  } catch {
    return null;
  }

  if (!isYouTubeHost(url.hostname)) return null;

  const host = url.hostname.replace(/^www\./, "").toLowerCase();
  if (host === "youtu.be") {
    const id = url.pathname.split("/").filter(Boolean)[0] ?? "";
    return YOUTUBE_ID.test(id) ? id : null;
  }

  const watchId = url.searchParams.get("v");
  if (watchId && YOUTUBE_ID.test(watchId)) return watchId;

  const parts = url.pathname.split("/").filter(Boolean);
  const markers = new Set(["embed", "shorts", "live", "v", "e"]);
  for (let index = 0; index < parts.length - 1; index += 1) {
    const id = parts[index + 1];
    if (markers.has(parts[index]) && YOUTUBE_ID.test(id)) return id;
  }

  return null;
}

export function parseYouTubeId(input: string): string | null {
  if (!input.trim()) return null;
  return idFromUrl(extractCandidate(input));
}
