import { inflateSync } from "node:zlib";
import { getFromR2 } from "@/lib/r2";

const MAX_READ_BYTES = 4 * 1024 * 1024; // 4 MB cap per file for fast chat responses
const MAX_TEXT_CHARS = 6000;

function isPlainTextFile(fileName: string, mimeType: string): boolean {
  if (
    mimeType.startsWith("text/") ||
    mimeType === "application/json" ||
    mimeType === "application/xml"
  ) {
    return true;
  }
  return /\.(txt|md|csv|json|xml|html|htm|log)$/i.test(fileName);
}

function isPdfFile(fileName: string, mimeType: string): boolean {
  return mimeType === "application/pdf" || /\.pdf$/i.test(fileName);
}

/**
 * Lightweight pure-Node PDF text extractor (handles uncompressed & FlateDecode text streams)
 * without native canvas/worker dependencies that can fail in serverless environments.
 */
function extractPdfText(bytes: Uint8Array): string {
  const buf = Buffer.from(bytes);
  const raw = buf.toString("latin1");
  const chunks: string[] = [];

  const collectTextOperators = (content: string) => {
    // Match (...) Tj or [(...) ...] TJ
    const tjMatches = content.match(/\((?:\\.|[^\\()])*\)\s*Tj/g);
    if (tjMatches) {
      for (const m of tjMatches) {
        const inner = m.slice(1, m.lastIndexOf(")"));
        const decoded = inner
          .replace(/\\n/g, "\n")
          .replace(/\\r/g, " ")
          .replace(/\\t/g, " ")
          .replace(/\\\(/g, "(")
          .replace(/\\\)/g, ")")
          .replace(/\\\\/g, "\\");
        if (decoded.trim()) chunks.push(decoded);
      }
    }
    const arrayMatches = content.match(/\[(?:[\s\S]*?)\]\s*TJ/g);
    if (arrayMatches) {
      for (const arr of arrayMatches) {
        const parts = arr.match(/\((?:\\.|[^\\()])*\)/g);
        if (parts) {
          const joined = parts
            .map((p) =>
              p
                .slice(1, -1)
                .replace(/\\n/g, "\n")
                .replace(/\\\(/g, "(")
                .replace(/\\\)/g, ")")
                .replace(/\\\\/g, "\\"),
            )
            .join("");
          if (joined.trim()) chunks.push(joined);
        }
      }
    }
  };

  // Extract from FlateDecode streams
  const streamRegex = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  let match: RegExpExecArray | null;
  while ((match = streamRegex.exec(raw)) !== null) {
    const streamData = Buffer.from(match[1], "latin1");
    try {
      const inflated = inflateSync(streamData);
      collectTextOperators(inflated.toString("utf8"));
    } catch {
      collectTextOperators(match[1]);
    }
    if (chunks.join(" ").length > MAX_TEXT_CHARS) break;
  }

  return chunks
    .join(" ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_TEXT_CHARS);
}

export async function readR2FileText(params: {
  r2Key: string;
  fileName: string;
  mimeType: string;
  fileSize: number;
}): Promise<string | null> {
  if (params.fileSize > MAX_READ_BYTES) return null;
  const plain = isPlainTextFile(params.fileName, params.mimeType);
  const pdf = isPdfFile(params.fileName, params.mimeType);
  if (!plain && !pdf) return null;

  try {
    const obj = await getFromR2(params.r2Key);
    if (!obj.body || !(obj.body instanceof Uint8Array)) return null;

    if (plain) {
      return Buffer.from(obj.body)
        .toString("utf8")
        .replace(/\r\n/g, "\n")
        .trim()
        .slice(0, MAX_TEXT_CHARS);
    }

    if (pdf) {
      const text = extractPdfText(obj.body);
      return text.length > 0 ? text : null;
    }

    return null;
  } catch {
    return null;
  }
}
