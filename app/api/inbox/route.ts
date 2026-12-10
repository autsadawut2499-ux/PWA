import { connection } from "next/server";
import { NO_STORE_HEADERS } from "@/lib/config";
import { databaseUrl, sqlClient } from "@/lib/db";

const noStore = NO_STORE_HEADERS;

type InboxRow = {
  id: string;
  title: string;
  description?: string | null;
  url: string;
  image_url?: string | null;
  created_at: string | Date;
};

function normalizeUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2000) return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function decodeHtml(value: string): string {
  return value
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .trim();
}

function extractMeta(html: string, keys: string[]): string | null {
  for (const key of keys) {
    const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const patterns = [
      new RegExp(
        `<meta[^>]+(?:property|name)=["']${escaped}["'][^>]+content=["']([^"']+)["']`,
        "i",
      ),
      new RegExp(
        `<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${escaped}["']`,
        "i",
      ),
    ];
    for (const pattern of patterns) {
      const match = html.match(pattern);
      if (match?.[1]) {
        const cleaned = decodeHtml(match[1]);
        if (cleaned) return cleaned;
      }
    }
  }
  return null;
}

function extractTitleTag(html: string): string | null {
  const match = html.match(/<title[^>]*>([^<]+)<\/title>/i);
  if (!match?.[1]) return null;
  const cleaned = decodeHtml(match[1].replace(/\s+/g, " "));
  return cleaned || null;
}

async function fetchOpenGraph(targetUrl: string): Promise<{ title: string; imageUrl: string }> {
  const fallbackHost = new URL(targetUrl).hostname.replace(/^www\./i, "");
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);

  try {
    const response = await fetch(targetUrl, {
      signal: controller.signal,
      redirect: "follow",
      headers: {
        "user-agent":
          "Mozilla/5.0 (compatible; Achirawarit9Bot/1.0; +https://achirawarit9.vercel.app)",
        accept: "text/html,application/xhtml+xml",
      },
    });
    if (!response.ok) {
      return { title: fallbackHost, imageUrl: "" };
    }
    const contentType = response.headers.get("content-type") || "";
    if (!contentType.includes("text/html") && !contentType.includes("application/xhtml")) {
      return { title: fallbackHost, imageUrl: "" };
    }
    const html = (await response.text()).slice(0, 100_000);
    const ogTitle =
      extractMeta(html, ["og:title", "twitter:title"]) ?? extractTitleTag(html) ?? fallbackHost;
    const rawImage = extractMeta(html, ["og:image", "og:image:secure_url", "twitter:image"]);

    let imageUrl = "";
    if (rawImage) {
      try {
        const resolved = new URL(rawImage, targetUrl);
        if (resolved.protocol === "http:" || resolved.protocol === "https:") {
          imageUrl = resolved.toString();
        }
      } catch {
        imageUrl = "";
      }
    }

    return {
      title: ogTitle.slice(0, 200),
      imageUrl: imageUrl.slice(0, 2000),
    };
  } catch {
    return { title: fallbackHost, imageUrl: "" };
  } finally {
    clearTimeout(timeout);
  }
}

export async function GET() {
  await connection();
  if (!databaseUrl()) {
    return Response.json({ mode: "sample", links: [] }, { headers: noStore });
  }

  try {
    const sql = sqlClient();
    if (!sql) {
      return Response.json({ mode: "sample", links: [] }, { headers: noStore });
    }
    const rows = await sql`
      select id, title, description, url, image_url, created_at
      from inbox_links
      order by created_at desc
    `;
    const links = (rows as InboxRow[]).map((row) => ({
      id: row.id,
      title: row.title,
      description: row.description ?? "",
      url: row.url,
      imageUrl: row.image_url ?? "",
    }));
    return Response.json({ mode: "neon", links }, { headers: noStore });
  } catch {
    return Response.json(
      { error: "ยังอ่านรายการ Inbox ไม่ได้ ตรวจว่าได้รัน db/migrations/004_inbox_image.sql แล้ว" },
      { status: 500, headers: noStore },
    );
  }
}

function normalizeImageUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (/^data:image\/(png|jpe?g|webp|gif);base64,/i.test(trimmed) && trimmed.length <= 500_000) {
    return trimmed;
  }
  if (trimmed.length > 2000) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
  } catch {}
  return null;
}

export async function POST(request: Request) {
  await connection();
  if (!databaseUrl()) {
    return Response.json(
      { mode: "sample", error: "ยังไม่ได้ตั้ง DATABASE_URL" },
      { status: 503, headers: noStore },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "ข้อมูลไม่ถูกต้อง" }, { status: 400, headers: noStore });
  }

  if (!body || typeof body !== "object") {
    return Response.json({ error: "ข้อมูลไม่ถูกต้อง" }, { status: 400, headers: noStore });
  }

  const record = body as Record<string, unknown>;
  const customTitle = typeof record.title === "string" ? record.title.trim() : "";
  const description = typeof record.description === "string" ? record.description.trim() : "";
  const rawUrl = typeof record.url === "string" ? record.url : "";
  const url = normalizeUrl(rawUrl);
  const customImage = normalizeImageUrl(record.imageUrl);

  if (!url) {
    return Response.json({ error: "ลิงก์ไม่ถูกต้อง กรุณาวาง URL อีกครั้ง" }, { status: 400, headers: noStore });
  }
  if (description.length > 300) {
    return Response.json(
      { error: "คำอธิบายสั้นๆ ยาวเกินไป (สูงสุด 300 ตัวอักษร)" },
      { status: 400, headers: noStore },
    );
  }
  if (record.imageUrl !== undefined && customImage === null) {
    return Response.json(
      { error: "รูปภาพไม่ถูกต้องหรือมีขนาดใหญ่เกินไป" },
      { status: 400, headers: noStore },
    );
  }

  const og = await fetchOpenGraph(url);
  const finalTitle = (customTitle || og.title).slice(0, 200);
  const imageUrl = customImage || og.imageUrl;

  try {
    const sql = sqlClient();
    if (!sql) {
      return Response.json(
        { mode: "sample", error: "ยังไม่ได้ตั้ง DATABASE_URL" },
        { status: 503, headers: noStore },
      );
    }
    const rows = await sql`
      insert into inbox_links (title, description, url, image_url)
      values (${finalTitle}, ${description}, ${url}, ${imageUrl})
      returning id, title, description, url, image_url, created_at
    `;
    const row = (rows as InboxRow[])[0];
    return Response.json(
      {
        mode: "neon",
        link: {
          id: row.id,
          title: row.title,
          description: row.description ?? "",
          url: row.url,
          imageUrl: row.image_url ?? "",
        },
      },
      { status: 201, headers: noStore },
    );
  } catch {
    return Response.json(
      { error: "บันทึกลิงก์ลงฐานข้อมูลไม่ได้" },
      { status: 500, headers: noStore },
    );
  }
}
