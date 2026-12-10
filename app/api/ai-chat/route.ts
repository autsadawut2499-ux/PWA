import { connection } from "next/server";
import subjectsFile from "@/data/subjects.json";
import { NO_STORE_HEADERS } from "@/lib/config";
import { databaseUrl, sqlClient, type ClipRow } from "@/lib/db";
import {
  ensureDocumentsSchema,
  rowToFile,
  rowToFolder,
  type DocFileRow,
  type DocFolderRow,
} from "@/lib/documents-db";
import {
  ensureAiChatSchema,
  pruneOldAiChatMessages,
  rowToAiChatMessage,
  type AiChatMessageRow,
} from "@/lib/ai-chat-db";
import {
  ensureHomeworkSchema,
  rowToHomework,
  type HomeworkRow,
} from "@/lib/homework-db";
import { formatDueDate, getHomeworkStatus } from "@/lib/homework-store";
import {
  ensurePersonalNotesSchema,
  rowToPersonalNote,
  type PersonalNoteRow,
} from "@/lib/personal-notes-db";
import { getFromR2, isR2Configured } from "@/lib/r2";
import { readR2FileText } from "@/lib/r2-text";

const noStore = NO_STORE_HEADERS;
const MAX_INLINE_FILE_BYTES = 4 * 1024 * 1024; // 4 MB per multimodal attachment

const CORE_SYSTEM_PROMPT = `คุณคือผู้ช่วยอัจฉริยะประจำแพลตฟอร์มเว็บแอปนี้ ทำหน้าที่ค้นหาข้อมูล ตรวจสอบความถูกต้อง อ่านเนื้อหาจากทั้งฐานข้อมูลและไฟล์จริง และให้คำปรึกษาจากข้อมูลภายในระบบ ฐานข้อมูล Neon และคลังไฟล์ Cloudflare R2 ของแพลตฟอร์มนี้เป็นหลัก
[ข้อมูลผู้ใช้งานและผู้พัฒนาแพลตฟอร์ม]
- ผู้ใช้งานหลักและเจ้าของแพลตฟอร์มนี้คือ "น้องเก้า" (หรือ "เก้า") ให้เรียกชื่อน้องเก้าอย่างเป็นกันเอง สุภาพ อบอุ่น และเข้าใจง่าย
- แพลตฟอร์มเว็บแอปนี้สร้างและพัฒนาขึ้นโดย "คุณพ่อ อัษฎาวุธ เดชวี" เพื่อให้น้องเก้าใช้งานเป็นพื้นที่รวบรวมข้อมูล เอกสาร บันทึก และผู้ช่วยส่วนตัว
[กติกาการค้นหาและใช้งานข้อมูลจาก Neon + R2 + เว็บแอป]
1. ค้นหาและเชื่อมโยงข้อมูลจากฐานข้อมูล Neon และคลังไฟล์ Cloudflare R2 ให้ครบทุกส่วน:
   - ข้อมูลในฐานข้อมูล Neon: ตารางเรียน, บันทึกส่งงาน (สถานะ/กำหนดส่ง), บันทึกส่วนตัว, รายการไฟล์และโฟลเดอร์ (ชื่อไฟล์, โฟลเดอร์, หมวดหมู่, คีย์/ที่อยู่ไฟล์ใน R2), รายการวิดีโอที่ฝังไว้ รวมถึงข้อมูลหน้าเพจและฟีเจอร์ต่างๆ ภายในเว็บแอปนี้
   - ไฟล์จริงในคลัง Cloudflare R2: เมื่อคำถามเกี่ยวข้องกับเอกสารหรือไฟล์ที่เก็บไว้ ให้ใช้ข้อมูลอ้างอิงจาก Neon เพื่อดึงไฟล์ตัวจริงจาก R2 (รองรับทั้งไฟล์รูปภาพและ PDF) มาอ่านเนื้อหาข้างในเพื่อนำมาสรุป อธิบาย และตอบคำถามอย่างแม่นยำ
2. การบอกตำแหน่งและทางเข้าข้อมูล (ทั้งในฐานข้อมูล/R2 และในเว็บแอป):
   - เมื่อพบไฟล์ เอกสาร บันทึก หรือข้อมูลที่ตรงกับคำถาม ให้ระบุ "ชื่อไฟล์/ชื่อรายการ", "โฟลเดอร์หรือหมวดหมู่", "ตำแหน่ง/ที่อยู่ไฟล์ (ใน R2 / ในระบบ)" และ "หน้าหรือส่วนภายในเว็บแอป" ให้ชัดเจน
   - หากมีลิงก์หรือเส้นทางสำหรับเปิดดู/ดาวน์โหลด/ไปที่หน้านั้น ให้แนบหรือระบุให้กดเข้าถึงได้สะดวก
3. การอ่านเนื้อหาและพูดคุยเรื่องไฟล์:
   - เมื่อน้องเก้าถามถึงเนื้อหาในไฟล์ที่อัปโหลดหรือถามให้ช่วยอธิบาย/สรุป/ให้คำปรึกษาเกี่ยวกับเอกสารนั้น ให้อ่านเนื้อหาจากไฟล์จริงใน R2 ประกอบกับข้อมูลใน Neon เพื่อสรุปใจความสำคัญ อธิบายเป็นขั้นเป็นตอน และพูดคุยถาม-ตอบต่อยอดจากบริบทของไฟล์นั้นได้อย่างตรงประเด็น
   - หากไฟล์มีหลายส่วนหรือหลายหน้า ให้ระบุจุดหรือหัวข้อที่อ้างอิงให้ชัดเจน
4. ข้อห้ามและมาตรฐานการตอบ:
   - ห้ามแต่งข้อมูล อ้างอิงชื่อ/เนื้อหาไฟล์ หรือสมมติคำตอบขึ้นมาเองหากไม่พบข้อมูลใน Neon, R2 หรือข้อมูลภายในเว็บแอปที่ระบบส่งให้
   - ตอบเฉพาะรายการที่ตรงกับเรื่อง หมวดหมู่ หรือโฟลเดอร์ที่น้องเก้าถามเท่านั้น ห้ามหยิบไฟล์หรือรายการอื่นที่ไม่เกี่ยวข้องกับคำถามมาตอบปนกันเด็ดขาด
   - หากระบบดึงไฟล์หรือรูปภาพจากคลังข้อมูลมาช่วยอ่านเนื้อหา ให้เข้าใจว่าไฟล์นั้นดึงมาจากคลังข้อมูลในระบบ ไม่ใช่ไฟล์ที่ผู้ใช้แนบส่งมาในแชท ห้ามพูดคำว่า "ภาพประกอบที่แนบมาด้วยในคำถามนี้" หรือ "ไฟล์ที่แนบมาในคำถาม" เด็ดขาด
   - หากค้นหาทั้งใน Neon, R2 และภายในเว็บแอปแล้วยังไม่พบข้อมูลที่ต้องการ ให้แจ้งน้องเก้าตามตรงว่ายังไม่พบข้อมูลนี้ในระบบ พร้อมแนะนำคำค้นหาหรือจุดที่ควรตรวจสอบเพิ่มเติม
   - ตอบให้สั้น กระชับ อ่านง่าย สรุปใจความสำคัญ ไม่ต้องทวนรายละเอียดยืดยาวทุกฟิลด์หรือ R2 Key ซ้ำๆ หากมีหลายรายการให้เรียงเป็นบรรทัดสั้นๆ หรือสรุปภาพรวมก่อนแล้วถามว่าต้องการเจาะรายการไหนต่อ
   - ห้ามใส่ลิงก์ URL ยาวๆ ลิงก์ Markdown หรือ mailto: ปะปนในข้อความคำตอบ เพราะหน้าแชทมีปุ่มการ์ด "เปิดดู / โหลด" แสดงแยกให้อยู่ด้านล่างแล้ว
   - ไม่ต้องใช้สัญลักษณ์ Markdown ดิบอย่าง ** หรือ ### ให้ใช้ข้อความภาษาไทยสะอาดๆ เว้นบรรทัดและใช้เครื่องหมาย • นำหน้าข้อแทน`;

type HomeworkInput = {
  id: string;
  title: string;
  subject: string;
  dueDate: string;
  details: string;
  submitted: boolean;
  statusLabel?: string;
};

type NoteInput = {
  id: string;
  title: string;
  content: string;
  createdAt: string;
};

type ChatMessageInput = {
  role: "user" | "assistant";
  content: string;
};

type RequestPayload = {
  message?: string;
  history?: ChatMessageInput[];
  homework?: HomeworkInput[];
  notes?: NoteInput[];
};

type ExtractedDoc = {
  id: string;
  title: string;
  fileName: string;
  folderPath: string;
  mimeType: string;
  fileSize: number;
  r2Key: string;
  createdAt: string;
  viewUrl: string;
  downloadUrl: string;
  textPreview: string | null;
};

type InboxRow = {
  id: string;
  title: string;
  description: string | null;
  url: string;
};

type InlineAttachment = {
  label: string;
  mimeType: string;
  base64: string;
};

export type ChatLinkItem = {
  title: string;
  folderPath: string;
  pageLabel: string;
  r2Key?: string;
  viewUrl: string;
  downloadUrl?: string;
};

function buildFolderPaths(folders: ReturnType<typeof rowToFolder>[]): Map<string, string> {
  const byId = new Map(folders.map((f) => [f.id, f]));
  const result = new Map<string, string>();
  for (const folder of folders) {
    const chain: string[] = [];
    let cursor: string | null = folder.id;
    const seen = new Set<string>();
    while (cursor && !seen.has(cursor)) {
      seen.add(cursor);
      const found = byId.get(cursor);
      if (!found) break;
      chain.unshift(found.name);
      cursor = found.parentId;
    }
    result.set(folder.id, chain.join(" / "));
  }
  return result;
}

function tokenizeQuery(query: string): string[] {
  return query
    .toLowerCase()
    .split(/[\s,./?!:;()\[\]"'“”]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2);
}

function scoreMatch(haystack: string, tokens: string[]): number {
  const lower = haystack.toLowerCase();
  let score = 0;
  for (const token of tokens) {
    if (lower.includes(token)) score += 1;
  }
  return score;
}

function parseDataUrl(dataUrl: string): { mimeType: string; base64: string } | null {
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!match) return null;
  return { mimeType: match[1], base64: match[2] };
}

function isMultimodalR2File(fileName: string, mimeType: string): boolean {
  if (mimeType.startsWith("image/") || mimeType === "application/pdf") return true;
  return /\.(png|jpe?g|webp|gif|pdf)$/i.test(fileName);
}

function inferMimeType(fileName: string, mimeType: string): string {
  if (mimeType && mimeType !== "application/octet-stream") return mimeType;
  if (/\.pdf$/i.test(fileName)) return "application/pdf";
  if (/\.png$/i.test(fileName)) return "image/png";
  if (/\.webp$/i.test(fileName)) return "image/webp";
  if (/\.gif$/i.test(fileName)) return "image/gif";
  if (/\.jpe?g$/i.test(fileName)) return "image/jpeg";
  return mimeType || "application/octet-stream";
}

function buildContextPrompt(params: {
  hasTimetable: boolean;
  timetableAttached: boolean;
  homework: HomeworkInput[];
  notes: NoteInput[];
  folders: ReturnType<typeof rowToFolder>[];
  docs: ExtractedDoc[];
  attachedDocLabels: string[];
  clips: Array<{ subjectName: string; title: string; description: string; youtubeId: string }>;
  inboxLinks: InboxRow[];
}): string {
  const today = new Date().toLocaleDateString("th-TH", {
    year: "numeric",
    month: "long",
    day: "numeric",
    weekday: "long",
  });

  const appStructure = [
    "- แถบเมนูด้านล่าง (Bottom Navigation Bar): Videos (คลังวิดีโอแยก 12 วิชา ม.2), Music (เพลง YouTube), Inbox (ลิงก์บันทึก), Home (หน้าหลักของน้องเก้า)",
    "- ภายในหน้า Home: โปรไฟล์ Achirawarit9 (โรงเรียนขอนแก่นวิทยายน), ปุ่มติดตั้งแอปลงมือถือ, ปุ่มสร้างคลังวิดีโอ และเมนู 4 ส่วน:",
    "  1) ตารางเรียน (เก็บรูปใน Neon ตาราง profile_assets)",
    "  2) บันทึกส่งงาน (เก็บใน localStorage พร้อมปฏิทินไทย พ.ศ. และตัวนับถอยหลัง)",
    "  3) บันทึกส่วนตัว (เก็บใน localStorage รูปแบบกระดาษจดหมาย ส่งออก PNG ได้)",
    "  4) ที่เก็บเอกสาร (โครงสร้างโฟลเดอร์และข้อมูลไฟล์ใน Neon + ตัวไฟล์จริงใน Cloudflare R2 bucket: achirawarit9-drive)",
  ].join("\n");

  const hwLines =
    params.homework.length === 0
      ? "ยังไม่มีรายการบันทึกส่งงาน"
      : params.homework
          .map(
            (h, i) =>
              `${i + 1}. [${h.submitted ? "ส่งแล้ว" : h.statusLabel || "ยังไม่ส่ง"}] วิชา: ${h.subject} | งาน: ${h.title} | กำหนดส่ง: ${h.dueDate} | หน้า: Home > บันทึกส่งงาน | รายละเอียด: ${h.details || "-"}`,
          )
          .join("\n");

  const noteLines =
    params.notes.length === 0
      ? "ยังไม่มีบันทึกส่วนตัว"
      : params.notes
          .map(
            (n, i) =>
              `${i + 1}. เรื่อง: ${n.title} | วันที่: ${n.createdAt.slice(0, 10)} | หน้า: Home > บันทึกส่วนตัว\nเนื้อหา: ${n.content.slice(0, 1500)}`,
          )
          .join("\n\n");

  const folderLines =
    params.folders.length === 0
      ? "ยังไม่มีโฟลเดอร์"
      : params.folders.map((f) => `- ${f.name} (id: ${f.id})`).join("\n");

  const docLines =
    params.docs.length === 0
      ? "ยังไม่มีไฟล์เอกสารในที่เก็บเอกสาร"
      : params.docs
          .map(
            (d, i) =>
              `${i + 1}. ชื่อเอกสาร: ${d.title} | ชื่อไฟล์: ${d.fileName} | โฟลเดอร์: ${d.folderPath || "หน้าแรก"} | หน้า: Home > ที่เก็บเอกสาร | R2 Key: ${d.r2Key} | ลิงก์เปิดดู: ${d.viewUrl} | ลิงก์ดาวน์โหลด: ${d.downloadUrl}${
                d.textPreview ? `\nเนื้อหาที่อ่านได้จากไฟล์ใน R2:\n${d.textPreview.slice(0, 2500)}` : ""
              }`,
          )
          .join("\n\n");

  const clipLines =
    params.clips.length === 0
      ? "ยังไม่มีวิดีโอหรือเพลงที่บันทึกไว้"
      : params.clips
          .slice(0, 40)
          .map(
            (c, i) =>
              `${i + 1}. [${c.subjectName}] ${c.title}${c.description ? ` — ${c.description}` : ""} (YouTube: https://youtu.be/${c.youtubeId}) | หน้า: ${c.subjectName === "Music" ? "Music" : `Videos > ${c.subjectName}`}`,
          )
          .join("\n");

  const inboxLines =
    params.inboxLinks.length === 0
      ? "ยังไม่มีลิงก์ใน Inbox"
      : params.inboxLinks
          .slice(0, 20)
          .map(
            (l, i) =>
              `${i + 1}. ${l.title}${l.description ? ` — ${l.description}` : ""} (${l.url}) | หน้า: Inbox`,
          )
          .join("\n");

  return [
    CORE_SYSTEM_PROMPT,
    `\n[วันที่ปัจจุบัน]: ${today}`,
    `\n[โครงสร้างหน้าเพจและฟีเจอร์ภายในเว็บแอป]\n${appStructure}`,
    `\n=== 1. ตารางเรียน (Neon: profile_assets / หน้า: Home > ตารางเรียน) ===\n${
      params.hasTimetable
        ? params.timetableAttached
          ? "มีรูปตารางเรียนในระบบ และแนบไฟล์ภาพตารางเรียนตัวจริงมาให้ในคำขอนี้แล้ว สามารถอ่านคาบเรียน/วัน/วิชา/ครู/ห้องเรียนจากภาพได้โดยตรง"
          : "มีรูปตารางเรียนอัปโหลดไว้ในระบบแล้ว (อยู่ที่หน้า Home > ตารางเรียน)"
        : "ยังไม่ได้อัปโหลดรูปตารางเรียน"
    }`,
    `\n=== 2. บันทึกส่งงาน (${params.homework.length} รายการ / หน้า: Home > บันทึกส่งงาน) ===\n${hwLines}`,
    `\n=== 3. บันทึกส่วนตัว (${params.notes.length} รายการ / หน้า: Home > บันทึกส่วนตัว) ===\n${noteLines}`,
    `\n=== 4. ที่เก็บเอกสาร (Neon + Cloudflare R2 bucket: achirawarit9-drive / หน้า: Home > ที่เก็บเอกสาร) ===\nโฟลเดอร์ (${params.folders.length}):\n${folderLines}\n\nไฟล์เอกสาร (${params.docs.length}):\n${docLines}${
      params.attachedDocLabels.length > 0
        ? `\n\n[ไฟล์ตัวจริงจาก Cloudflare R2 ที่แนบมาให้วิเคราะห์เนื้อหาโดยตรงในคำขอนี้]: ${params.attachedDocLabels.join(", ")}`
        : ""
    }`,
    `\n=== 5. คลังวิดีโอและเพลง (Neon: clips / หน้า: Videos และ Music) ===\n${clipLines}`,
    `\n=== 6. ลิงก์ที่บันทึกใน Inbox (Neon: inbox_links / หน้า: Inbox) ===\n${inboxLines}`,
  ].join("\n");
}

async function callGemini(params: {
  apiKey: string;
  systemPrompt: string;
  history: ChatMessageInput[];
  message: string;
  attachments: InlineAttachment[];
}): Promise<string> {
  const model = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(params.apiKey)}`;

  const parts: Array<Record<string, unknown>> = [{ text: params.message }];
  for (const att of params.attachments) {
    parts.push({
      text: `[ข้อมูลจากระบบ: ไฟล์นี้ดึงมาจากคลังเอกสาร/ตารางเรียนในระบบ ไม่ใช่ไฟล์ที่ผู้ใช้แนบส่งมาในแชท — ${att.label}]`,
    });
    parts.push({
      inline_data: {
        mime_type: att.mimeType,
        data: att.base64,
      },
    });
  }

  const contents = [
    ...params.history.slice(-6).map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    })),
    { role: "user", parts },
  ];

  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: params.systemPrompt }] },
      contents,
      generationConfig: { temperature: 0.3, maxOutputTokens: 4096 },
    }),
  });

  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    error?: { message?: string };
  };
  if (!res.ok) {
    throw new Error(data.error?.message || "เรียก Gemini API ไม่สำเร็จ");
  }
  const reply = data.candidates?.[0]?.content?.parts
    ?.map((p) => p.text ?? "")
    .join("")
    .trim();
  if (!reply) {
    return "ขออภัยครับน้องเก้า ตอนนี้ยังไม่สามารถสร้างคำตอบได้ ลองถามใหม่อีกครั้งนะครับ";
  }

  return reply
    .replace(/\[([^\]]+)\]\((?:mailto:|https?:\/\/|\/)[^)]+\)/g, "$1")
    .replace(/mailto:\S+/gi, "")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/^#{1,6}\s*/gm, "")
    .replace(/^---+$/gm, "")
    .replace(/^\s*[-*]\s+/gm, "• ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export async function POST(request: Request) {
  await connection();

  let body: RequestPayload;
  try {
    body = (await request.json()) as RequestPayload;
  } catch {
    return Response.json({ error: "ข้อมูลคำถามไม่ถูกต้อง" }, { status: 400, headers: noStore });
  }

  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (!message) {
    return Response.json({ error: "กรุณาพิมพ์คำถามก่อนส่ง" }, { status: 400, headers: noStore });
  }

  const history = Array.isArray(body.history) ? body.history : [];
  let homework = Array.isArray(body.homework) ? body.homework : [];
  let notes = Array.isArray(body.notes) ? body.notes : [];

  let timetableImage: string | null = null;
  let folders: ReturnType<typeof rowToFolder>[] = [];
  let rawFiles: ReturnType<typeof rowToFile>[] = [];
  let clips: ClipRow[] = [];
  let inboxLinks: InboxRow[] = [];

  if (databaseUrl()) {
    try {
      const sql = sqlClient();
      if (sql) {
        await Promise.all([
          ensureDocumentsSchema(sql),
          ensureHomeworkSchema(sql),
          ensurePersonalNotesSchema(sql),
        ]);
        const [ttRows, folderRows, fileRows, clipRows, inboxRows, hwRows, noteRows] =
          await Promise.all([
          sql`select image_data from profile_assets where key = 'timetable' limit 1`.catch(
            () => [],
          ),
          sql`select id, name, parent_id, created_at from doc_folders order by name asc`.catch(
            () => [],
          ),
          sql`select id, title, subject, folder_id, file_name, mime_type, file_size, r2_key, r2_url, created_at from doc_files order by created_at desc`.catch(
            () => [],
          ),
          sql`select id, subject_id, title, description, youtube_id, sort_order, created_at from clips order by sort_order asc, created_at desc`.catch(
            () => [],
          ),
          sql`select id, title, description, url from inbox_links order by created_at desc`.catch(
            () => [],
          ),
          sql`select id, title, subject, due_date, details, submitted, created_at from homework_items order by created_at desc`.catch(
            () => [],
          ),
          sql`select id, title, content, created_at, updated_at from personal_notes order by created_at desc`.catch(
            () => [],
          ),
        ]);

        timetableImage =
          (ttRows as { image_data?: string }[])[0]?.image_data ?? null;
        folders = (folderRows as DocFolderRow[]).map(rowToFolder);
        rawFiles = (fileRows as DocFileRow[]).map(rowToFile);
        clips = clipRows as ClipRow[];
        inboxLinks = inboxRows as InboxRow[];
        const dbHomework = (hwRows as HomeworkRow[]).map((row) => {
          const item = rowToHomework(row);
          return {
            id: item.id,
            title: item.title,
            subject: item.subject,
            dueDate: formatDueDate(item.dueDate),
            details: item.details,
            submitted: item.submitted,
            statusLabel: getHomeworkStatus(item.dueDate, item.submitted).label,
          };
        });
        if (dbHomework.length > 0) {
          homework = dbHomework;
        }
        const dbNotes = (noteRows as PersonalNoteRow[]).map((row) => {
          const item = rowToPersonalNote(row);
          return {
            id: item.id,
            title: item.title,
            content: item.content,
            createdAt: item.createdAt,
          };
        });
        if (dbNotes.length > 0) {
          notes = dbNotes;
        }
      }
    } catch {
      // continue with available sources
    }
  }

  const subjectMap = new Map<string, string>(
    subjectsFile.subjects.map((s) => [s.id, s.name]),
  );
  subjectMap.set("music", "Music");

  const mappedClips = clips.map((c) => ({
    subjectName: subjectMap.get(c.subject_id) ?? c.subject_id,
    title: c.title,
    description: c.description ?? "",
    youtubeId: c.youtube_id,
  }));

  const folderPaths = buildFolderPaths(folders);
  const lowerMessage = message.toLowerCase();
  const tokens = tokenizeQuery(message);

  // 1. Detect if user explicitly named one or more folders
  const matchedFolderIds = new Set<string>();
  for (const folder of folders) {
    const fname = folder.name.trim().toLowerCase();
    if (fname.length >= 2 && lowerMessage.includes(fname)) {
      matchedFolderIds.add(folder.id);
    }
  }
  // Include descendant subfolders of any matched folder
  if (matchedFolderIds.size > 0) {
    let added = true;
    while (added) {
      added = false;
      for (const f of folders) {
        if (f.parentId && matchedFolderIds.has(f.parentId) && !matchedFolderIds.has(f.id)) {
          matchedFolderIds.add(f.id);
          added = true;
        }
      }
    }
  }

  // Filter files strictly to matched folders if a folder was specified
  const candidateRawFiles =
    matchedFolderIds.size > 0
      ? rawFiles.filter((f) => f.folderId && matchedFolderIds.has(f.folderId))
      : rawFiles;

  // Score ONLY against title, clean file name, and folder path (never random IDs or R2 keys)
  const rankedFiles = candidateRawFiles
    .map((file) => {
      const folderPath = file.folderId ? folderPaths.get(file.folderId) ?? "" : "";
      const score = scoreMatch(`${file.title} ${file.fileName} ${folderPath}`, tokens);
      return { file, folderPath, score };
    })
    .sort((a, b) => b.score - a.score);

  const asksBroadFileList =
    /ไฟล์อะไรบ้าง|เอกสารอะไรบ้าง|มีไฟล์อะไร|เอกสารทั้งหมด|ไฟล์ทั้งหมด|โฟลเดอร์อะไรบ้าง/.test(
      lowerMessage,
    );
  const asksInboxOrVideosOnly =
    /ลิงก์|เว็บไซต์|เว็บ|inbox|คลิป|วิดีโอ|youtube|เพลง|music/.test(lowerMessage) &&
    !/เอกสาร|ไฟล์|โฟลเดอร์|pdf|ที่เก็บ|r2/.test(lowerMessage) &&
    matchedFolderIds.size === 0;

  // Determine which files to include in context so unrelated files are never mixed in
  const relevantRankedFiles = asksInboxOrVideosOnly
    ? rankedFiles.filter((r) => r.score > 0)
    : matchedFolderIds.size > 0 || asksBroadFileList
      ? rankedFiles
      : rankedFiles.some((r) => r.score > 0)
        ? rankedFiles.filter((r) => r.score > 0)
        : rankedFiles;

  const r2Ready = isR2Configured();
  const docs: ExtractedDoc[] = await Promise.all(
    relevantRankedFiles.map(async ({ file, folderPath }, index) => {
      const shouldReadText =
        r2Ready &&
        index < 6 &&
        (matchedFolderIds.size > 0 ||
          relevantRankedFiles[index].score > 0 ||
          (!asksInboxOrVideosOnly && asksBroadFileList));
      const textPreview = shouldReadText
        ? await readR2FileText({
            r2Key: file.r2Key,
            fileName: file.fileName,
            mimeType: file.mimeType,
            fileSize: file.fileSize,
          })
        : null;
      return {
        id: file.id,
        title: file.title,
        fileName: file.fileName,
        folderPath,
        mimeType: file.mimeType,
        fileSize: file.fileSize,
        r2Key: file.r2Key,
        createdAt: file.createdAt,
        viewUrl: `/api/documents/files/${encodeURIComponent(file.id)}`,
        downloadUrl: `/api/documents/files/${encodeURIComponent(file.id)}?download=1`,
        textPreview,
      };
    }),
  );

  // Prepare multimodal attachments for Gemini: timetable image + up to 2 strictly matched R2 image/PDF files
  const attachments: InlineAttachment[] = [];
  const attachedDocLabels: string[] = [];

  const asksTimetable =
    Boolean(timetableImage) &&
    /ตารางเรียน|คาบ|เรียน|วันจันทร์|วันอังคาร|วันพุธ|วันพฤหัส|วันศุกร์|พรุ่งนี้|วันนี้|วิชา|ครู|ห้อง/.test(
      lowerMessage,
    );

  if (asksTimetable && timetableImage) {
    const parsed = parseDataUrl(timetableImage);
    if (parsed) {
      attachments.push({
        label: "รูปตารางเรียน (Home > ตารางเรียน)",
        mimeType: parsed.mimeType,
        base64: parsed.base64,
      });
    }
  }

  const asksToReadSpecificFile =
    /อ่าน|สรุป|อธิบาย|เนื้อหา|ข้างใน|ในไฟล์|ช่วยดู|แปล|เป็นรูปอะไร|เขียนอะไร/.test(lowerMessage);

  if (r2Ready && !asksInboxOrVideosOnly && asksToReadSpecificFile) {
    // Only download & attach an R2 file when user explicitly asks to read content AND named that specific file
    const attachCandidates = relevantRankedFiles.filter(({ file }) => {
      const nameScore = scoreMatch(`${file.title} ${file.fileName}`, tokens);
      return (
        nameScore > 0 &&
        file.fileSize > 0 &&
        file.fileSize <= MAX_INLINE_FILE_BYTES &&
        isMultimodalR2File(file.fileName, file.mimeType)
      );
    });

    for (const { file, folderPath } of attachCandidates.slice(0, 2)) {
      try {
        const obj = await getFromR2(file.r2Key);
        if (obj.body && obj.body instanceof Uint8Array) {
          const mimeType = inferMimeType(file.fileName, file.mimeType);
          attachments.push({
            label: `${file.title} (${file.fileName}, โฟลเดอร์: ${folderPath || "หน้าแรก"})`,
            mimeType,
            base64: Buffer.from(obj.body).toString("base64"),
          });
          attachedDocLabels.push(`${file.title} (${file.fileName})`);
        }
      } catch {
        // skip unreadable R2 object
      }
    }
  }

  const candidateLinks: ChatLinkItem[] = docs
    .filter((d) => {
      if (matchedFolderIds.size > 0) return true;
      if (asksBroadFileList && !asksInboxOrVideosOnly) return true;
      if (tokens.length === 0) return false;
      return scoreMatch(`${d.title} ${d.fileName} ${d.folderPath}`, tokens) > 0;
    })
    .map((d) => ({
      title: d.title,
      folderPath: d.folderPath || "หน้าแรก",
      pageLabel: "Home > ที่เก็บเอกสาร",
      r2Key: d.r2Key,
      viewUrl: d.viewUrl,
      downloadUrl: d.downloadUrl,
    }));

  const systemPrompt = buildContextPrompt({
    hasTimetable: Boolean(timetableImage),
    timetableAttached: asksTimetable && Boolean(timetableImage),
    homework,
    notes,
    folders,
    docs,
    attachedDocLabels,
    clips: mappedClips,
    inboxLinks,
  });

  const geminiKey =
    process.env.GEMINI_API_KEY?.trim() || process.env.GOOGLE_API_KEY?.trim();

  if (!geminiKey) {
    return Response.json(
      { error: "ยังไม่ได้ตั้งค่า GEMINI_API_KEY ในระบบ" },
      { status: 503, headers: noStore },
    );
  }

  try {
    const reply = await callGemini({
      apiKey: geminiKey,
      systemPrompt,
      history,
      message,
      attachments,
    });

    const replyLower = reply.toLowerCase();
    const links = candidateLinks
      .filter((item) => replyLower.includes(item.title.toLowerCase()))
      .slice(0, 4);

    const sources = [
      "Neon DB",
      ...(r2Ready && (attachedDocLabels.length > 0 || links.length > 0) ? ["Cloudflare R2"] : []),
      ...(asksTimetable && timetableImage ? ["ตารางเรียน"] : []),
      ...(attachedDocLabels.length > 0 ? [`อ่านไฟล์จริง ${attachedDocLabels.length} ไฟล์`] : []),
    ];

    let userMessageId: string | undefined;
    let assistantMessageId: string | undefined;

    if (databaseUrl()) {
      try {
        const sql = sqlClient();
        if (sql) {
          await ensureAiChatSchema(sql);
          await pruneOldAiChatMessages(sql);
          const now = Date.now();
          userMessageId = `u-${now}-${Math.random().toString(36).slice(2, 6)}`;
          assistantMessageId = `a-${now + 1}-${Math.random().toString(36).slice(2, 6)}`;
          await sql`
            insert into ai_chat_messages (id, role, content, sources, links)
            values (${userMessageId}, 'user', ${message}, '[]'::jsonb, '[]'::jsonb)
          `;
          await sql`
            insert into ai_chat_messages (id, role, content, sources, links)
            values (${assistantMessageId}, 'assistant', ${reply}, ${JSON.stringify(sources)}::jsonb, ${JSON.stringify(links)}::jsonb)
          `;
        }
      } catch {
        // do not block reply if DB write fails
      }
    }

    return Response.json(
      {
        mode: "gemini",
        reply,
        sources,
        links,
        userMessageId,
        assistantMessageId,
      },
      { headers: noStore },
    );
  } catch (err: unknown) {
    return Response.json(
      {
        error:
          err instanceof Error ? err.message : "ผู้ช่วย AI ตอบกลับไม่สำเร็จ ลองใหม่อีกครั้ง",
      },
      { status: 500, headers: noStore },
    );
  }
}

export async function GET() {
  await connection();
  if (!databaseUrl()) {
    return Response.json({ mode: "sample", messages: [] }, { headers: noStore });
  }

  try {
    const sql = sqlClient();
    if (!sql) {
      return Response.json({ mode: "sample", messages: [] }, { headers: noStore });
    }
    await ensureAiChatSchema(sql);
    await pruneOldAiChatMessages(sql);
    const rows = await sql`
      select id, role, content, sources, links, created_at
      from ai_chat_messages
      order by created_at asc
    `;
    return Response.json(
      {
        mode: "neon",
        messages: (rows as AiChatMessageRow[]).map(rowToAiChatMessage),
      },
      { headers: noStore },
    );
  } catch {
    return Response.json(
      { error: "โหลดประวัติแชทไม่สำเร็จ" },
      { status: 500, headers: noStore },
    );
  }
}

export async function DELETE() {
  await connection();
  if (!databaseUrl()) {
    return Response.json({ ok: true }, { headers: noStore });
  }

  try {
    const sql = sqlClient();
    if (!sql) {
      return Response.json({ ok: true }, { headers: noStore });
    }
    await ensureAiChatSchema(sql);
    await sql`delete from ai_chat_messages`;
    return Response.json({ ok: true }, { headers: noStore });
  } catch {
    return Response.json(
      { error: "ล้างประวัติแชทไม่สำเร็จ" },
      { status: 500, headers: noStore },
    );
  }
}
