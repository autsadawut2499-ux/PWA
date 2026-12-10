import { connection } from "next/server";
import { NO_STORE_HEADERS } from "@/lib/config";
import { databaseUrl, sqlClient } from "@/lib/db";
import {
  ensureDocumentsSchema,
  rowToFile,
  rowToFolder,
  type DocFileRow,
  type DocFolderRow,
} from "@/lib/documents-db";
import { isR2Configured } from "@/lib/r2";
import { readR2FileText } from "@/lib/r2-text";

const noStore = NO_STORE_HEADERS;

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
  createdAt: string;
  textPreview: string | null;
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

function buildContextPrompt(params: {
  hasTimetable: boolean;
  homework: HomeworkInput[];
  notes: NoteInput[];
  folders: ReturnType<typeof rowToFolder>[];
  docs: ExtractedDoc[];
}): string {
  const today = new Date().toLocaleDateString("th-TH", {
    year: "numeric",
    month: "long",
    day: "numeric",
    weekday: "long",
  });

  const hwLines =
    params.homework.length === 0
      ? "ยังไม่มีรายการบันทึกส่งงาน"
      : params.homework
          .map(
            (h, i) =>
              `${i + 1}. [${h.submitted ? "ส่งแล้ว" : h.statusLabel || "ยังไม่ส่ง"}] วิชา: ${h.subject} | งาน: ${h.title} | กำหนดส่ง: ${h.dueDate} | รายละเอียด: ${h.details || "-"}`,
          )
          .join("\n");

  const noteLines =
    params.notes.length === 0
      ? "ยังไม่มีบันทึกส่วนตัว"
      : params.notes
          .map(
            (n, i) =>
              `${i + 1}. เรื่อง: ${n.title} (วันที่ ${n.createdAt.slice(0, 10)})\nเนื้อหา: ${n.content.slice(0, 1500)}`,
          )
          .join("\n\n");

  const folderLines =
    params.folders.length === 0
      ? "ยังไม่มีโฟลเดอร์"
      : params.folders.map((f) => `- ${f.name}`).join("\n");

  const docLines =
    params.docs.length === 0
      ? "ยังไม่มีไฟล์เอกสารในที่เก็บเอกสาร"
      : params.docs
          .map(
            (d, i) =>
              `${i + 1}. ชื่อ: ${d.title} (ไฟล์: ${d.fileName}, โฟลเดอร์: ${d.folderPath || "หน้าแรก"}, ประเภท: ${d.mimeType})${
                d.textPreview ? `\nเนื้อหาไฟล์จาก R2:\n${d.textPreview.slice(0, 2000)}` : ""
              }`,
          )
          .join("\n\n");

  return [
    `คุณคือ "ผู้ช่วย AI" ประจำแอป Achirawarit9 สำหรับช่วยน้องเก้า (อชิรวริศ) และผู้ปกครองค้นหาข้อมูลและตอบคำถามอย่างสุภาพ กระชับ อ่านง่าย เป็นภาษาไทย`,
    `วันนี้คือ: ${today}`,
    `ข้อมูลทั้ง 4 ส่วนในระบบ:`,
    `\n=== 1. ตารางเรียน ===\n${params.hasTimetable ? "มีรูปตารางเรียนอัปโหลดไว้ในระบบแล้ว (แนบภาพตารางเรียนให้ด้วยหากมีการถามเกี่ยวกับตารางเรียน)" : "ยังไม่ได้อัปโหลดรูปตารางเรียน"}`,
    `\n=== 2. บันทึกส่งงาน (${params.homework.length} รายการ) ===\n${hwLines}`,
    `\n=== 3. บันทึกส่วนตัว (${params.notes.length} รายการ) ===\n${noteLines}`,
    `\n=== 4. ที่เก็บเอกสาร (Neon + Cloudflare R2) ===\nโฟลเดอร์:\n${folderLines}\n\nไฟล์เอกสาร (${params.docs.length} ไฟล์):\n${docLines}`,
    `\nกติกา: ตอบโดยอ้างอิงจากข้อมูลจริงด้านบนเท่านั้น หากไม่พบข้อมูลให้บอกตรงๆ ว่ายังไม่มีข้อมูลในส่วนนั้น`,
  ].join("\n");
}

async function callGemini(params: {
  apiKey: string;
  systemPrompt: string;
  history: ChatMessageInput[];
  message: string;
  timetableImage: string | null;
}): Promise<string> {
  const model = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(params.apiKey)}`;

  const parts: Array<Record<string, unknown>> = [{ text: params.message }];
  if (params.timetableImage) {
    const parsed = parseDataUrl(params.timetableImage);
    if (parsed) {
      parts.push({
        inline_data: {
          mime_type: parsed.mimeType,
          data: parsed.base64,
        },
      });
    }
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
      generationConfig: { temperature: 0.3, maxOutputTokens: 1024 },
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
  return reply || "ขออภัย ยังไม่สามารถสร้างคำตอบได้ในขณะนี้";
}

async function callOpenAI(params: {
  apiKey: string;
  systemPrompt: string;
  history: ChatMessageInput[];
  message: string;
  timetableImage: string | null;
}): Promise<string> {
  const model = process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini";
  const userContent: Array<Record<string, unknown>> = [
    { type: "text", text: params.message },
  ];
  if (params.timetableImage) {
    userContent.push({
      type: "image_url",
      image_url: { url: params.timetableImage },
    });
  }

  const messages = [
    { role: "system", content: params.systemPrompt },
    ...params.history.slice(-6).map((m) => ({ role: m.role, content: m.content })),
    { role: "user", content: userContent },
  ];

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${params.apiKey}`,
    },
    body: JSON.stringify({ model, messages, temperature: 0.3, max_tokens: 1024 }),
  });

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
    error?: { message?: string };
  };
  if (!res.ok) {
    throw new Error(data.error?.message || "เรียก OpenAI API ไม่สำเร็จ");
  }
  return data.choices?.[0]?.message?.content?.trim() || "ขออภัย ยังไม่สามารถสร้างคำตอบได้";
}

function buildSmartLocalAnswer(params: {
  message: string;
  hasTimetable: boolean;
  homework: HomeworkInput[];
  notes: NoteInput[];
  folders: ReturnType<typeof rowToFolder>[];
  docs: ExtractedDoc[];
}): { reply: string; sources: string[] } {
  const q = params.message.toLowerCase();
  const tokens = tokenizeQuery(params.message);
  const sections: string[] = [];
  const sources = new Set<string>();

  const asksTimetable = /ตารางเรียน|คาบ|เรียนอะไร|วันจันทร์|วันอังคาร|วันพุธ|วันพฤหัส|วันศุกร์/.test(q);
  const asksHomework = /งาน|การบ้าน|ส่งงาน|ค้างส่ง|กำหนดส่ง|วิชา/.test(q);
  const asksNotes = /บันทึก|โน้ต|จดไว้|จดหมาย/.test(q);
  const asksDocs = /เอกสาร|ไฟล์|โฟลเดอร์|pdf|r2|ไดรฟ์|ที่เก็บ/.test(q);

  // 1. Timetable
  if (asksTimetable) {
    sources.add("ตารางเรียน");
    sections.push(
      params.hasTimetable
        ? "📅 **ตารางเรียน:** มีรูปตารางเรียนอัปโหลดไว้ในระบบแล้ว สามารถเปิดดูและซูมได้ที่เมนู **ตารางเรียน** (หากเพิ่ม `GEMINI_API_KEY` หรือ `OPENAI_API_KEY` ใน `.env.local` ผู้ช่วย AI จะอ่านคาบเรียนจากรูปตารางเรียนตอบให้ได้โดยตรง)"
        : "📅 **ตารางเรียน:** ยังไม่ได้อัปโหลดรูปตารางเรียนในระบบ",
    );
  }

  // 2. Homework
  const matchedHw = params.homework.filter((h) => {
    if (tokens.length === 0) return true;
    return scoreMatch(`${h.title} ${h.subject} ${h.details} ${h.dueDate}`, tokens) > 0;
  });
  const pendingHw = params.homework.filter((h) => !h.submitted);
  if (asksHomework || matchedHw.length > 0) {
    sources.add("บันทึกส่งงาน");
    const list = matchedHw.length > 0 ? matchedHw : pendingHw.length > 0 ? pendingHw : params.homework;
    if (list.length === 0) {
      sections.push("📝 **บันทึกส่งงาน:** ยังไม่มีรายการงานที่บันทึกไว้");
    } else {
      const lines = list
        .slice(0, 6)
        .map(
          (h) =>
            `• **${h.title}** (${h.subject}) — กำหนดส่ง ${h.dueDate} [${h.submitted ? "ส่งแล้ว" : h.statusLabel || "ยังไม่ส่ง"}]${h.details ? `\n  รายละเอียด: ${h.details}` : ""}`,
        );
      sections.push(`📝 **บันทึกส่งงาน (พบ ${list.length} รายการ):**\n${lines.join("\n")}`);
    }
  }

  // 3. Personal Notes
  const matchedNotes = params.notes.filter((n) => {
    if (tokens.length === 0) return true;
    return scoreMatch(`${n.title} ${n.content}`, tokens) > 0;
  });
  if (asksNotes || matchedNotes.length > 0) {
    sources.add("บันทึกส่วนตัว");
    const list = matchedNotes.length > 0 ? matchedNotes : params.notes;
    if (list.length === 0) {
      sections.push("📓 **บันทึกส่วนตัว:** ยังไม่มีบันทึกส่วนตัว");
    } else {
      const lines = list
        .slice(0, 5)
        .map((n) => `• **${n.title}:** ${n.content.slice(0, 140)}${n.content.length > 140 ? "..." : ""}`);
      sections.push(`📓 **บันทึกส่วนตัว (พบ ${list.length} รายการ):**\n${lines.join("\n")}`);
    }
  }

  // 4. Documents (Neon + Cloudflare R2)
  const matchedDocs = params.docs.filter((d) => {
    if (tokens.length === 0) return true;
    return scoreMatch(`${d.title} ${d.fileName} ${d.folderPath} ${d.textPreview || ""}`, tokens) > 0;
  });
  const matchedFolders = params.folders.filter((f) => {
    if (tokens.length === 0) return true;
    return scoreMatch(f.name, tokens) > 0;
  });
  if (asksDocs || matchedDocs.length > 0 || matchedFolders.length > 0) {
    sources.add("ที่เก็บเอกสาร (Neon + R2)");
    const docList = matchedDocs.length > 0 ? matchedDocs : params.docs;
    const folderSummary =
      params.folders.length > 0
        ? `โฟลเดอร์ (${params.folders.length}): ${params.folders.map((f) => f.name).join(", ")}`
        : "ยังไม่มีโฟลเดอร์";
    const fileLines =
      docList.length === 0
        ? "ยังไม่มีไฟล์เอกสาร"
        : docList
            .slice(0, 5)
            .map(
              (d) =>
                `• **${d.title}** (${d.folderPath || "หน้าแรก"})${
                  d.textPreview ? `\n  เนื้อหาบางส่วน: ${d.textPreview.slice(0, 140)}...` : ""
                }`,
            )
            .join("\n");
    sections.push(`📁 **ที่เก็บเอกสาร:**\n${folderSummary}\n${fileLines}`);
  }

  if (sections.length === 0) {
    sources.add("ภาพรวมทั้ง 4 ส่วน");
    sections.push(
      [
        "สรุปข้อมูลทั้งหมดในระบบตอนนี้:",
        `• **ตารางเรียน:** ${params.hasTimetable ? "อัปโหลดแล้ว" : "ยังไม่ได้อัปโหลด"}`,
        `• **บันทึกส่งงาน:** ${params.homework.length} รายการ (ค้างส่ง ${pendingHw.length} รายการ)`,
        `• **บันทึกส่วนตัว:** ${params.notes.length} รายการ`,
        `• **ที่เก็บเอกสาร:** ${params.folders.length} โฟลเดอร์, ${params.docs.length} ไฟล์`,
        "\nลองพิมพ์คำถามเจาะจง เช่น ชื่อวิชา, ชื่องาน, คำค้นในบันทึกส่วนตัว หรือชื่อไฟล์เอกสารได้เลยครับ",
      ].join("\n"),
    );
  }

  return {
    reply: sections.join("\n\n"),
    sources: Array.from(sources),
  };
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
  const homework = Array.isArray(body.homework) ? body.homework : [];
  const notes = Array.isArray(body.notes) ? body.notes : [];

  let timetableImage: string | null = null;
  let folders: ReturnType<typeof rowToFolder>[] = [];
  let rawFiles: ReturnType<typeof rowToFile>[] = [];

  if (databaseUrl()) {
    try {
      const sql = sqlClient();
      if (sql) {
        await ensureDocumentsSchema(sql);
        const [ttRows, folderRows, fileRows] = await Promise.all([
          sql`select image_data from profile_assets where key = 'timetable' limit 1`.catch(
            () => [],
          ),
          sql`select id, name, parent_id, created_at from doc_folders order by name asc`.catch(
            () => [],
          ),
          sql`select id, title, subject, folder_id, file_name, mime_type, file_size, r2_key, r2_url, created_at from doc_files order by created_at desc`.catch(
            () => [],
          ),
        ]);

        timetableImage =
          (ttRows as { image_data?: string }[])[0]?.image_data ?? null;
        folders = (folderRows as DocFolderRow[]).map(rowToFolder);
        rawFiles = (fileRows as DocFileRow[]).map(rowToFile);
      }
    } catch {
      // continue with available sources
    }
  }

  const folderPaths = buildFolderPaths(folders);
  const tokens = tokenizeQuery(message);

  // Prioritize files whose title/name matches query, read up to 6 text/PDF files from Cloudflare R2
  const sortedFiles = [...rawFiles].sort((a, b) => {
    const scoreA = scoreMatch(`${a.title} ${a.fileName}`, tokens);
    const scoreB = scoreMatch(`${b.title} ${b.fileName}`, tokens);
    return scoreB - scoreA;
  });

  const r2Ready = isR2Configured();
  const docs: ExtractedDoc[] = await Promise.all(
    sortedFiles.map(async (file, index) => {
      const textPreview =
        r2Ready && index < 6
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
        folderPath: file.folderId ? folderPaths.get(file.folderId) ?? "" : "",
        mimeType: file.mimeType,
        fileSize: file.fileSize,
        createdAt: file.createdAt,
        textPreview,
      };
    }),
  );

  const systemPrompt = buildContextPrompt({
    hasTimetable: Boolean(timetableImage),
    homework,
    notes,
    folders,
    docs,
  });

  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const openaiKey = process.env.OPENAI_API_KEY?.trim();
  const needsTimetableImage =
    Boolean(timetableImage) &&
    /ตารางเรียน|คาบ|เรียน|วันจันทร์|วันอังคาร|วันพุธ|วันพฤหัส|วันศุกร์|พรุ่งนี้|วันนี้|วิชา/.test(
      message.toLowerCase(),
    );

  try {
    if (geminiKey) {
      const reply = await callGemini({
        apiKey: geminiKey,
        systemPrompt,
        history,
        message,
        timetableImage: needsTimetableImage ? timetableImage : null,
      });
      return Response.json(
        {
          mode: "gemini",
          reply,
          sources: ["ตารางเรียน", "บันทึกส่งงาน", "บันทึกส่วนตัว", "ที่เก็บเอกสาร (R2)"],
        },
        { headers: noStore },
      );
    }

    if (openaiKey) {
      const reply = await callOpenAI({
        apiKey: openaiKey,
        systemPrompt,
        history,
        message,
        timetableImage: needsTimetableImage ? timetableImage : null,
      });
      return Response.json(
        {
          mode: "openai",
          reply,
          sources: ["ตารางเรียน", "บันทึกส่งงาน", "บันทึกส่วนตัว", "ที่เก็บเอกสาร (R2)"],
        },
        { headers: noStore },
      );
    }

    const fallback = buildSmartLocalAnswer({
      message,
      hasTimetable: Boolean(timetableImage),
      homework,
      notes,
      folders,
      docs,
    });
    return Response.json(
      {
        mode: "local-search",
        reply: fallback.reply,
        sources: fallback.sources,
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
