import "server-only";
import { extractText, getDocumentProxy } from "unpdf";
import mammoth from "mammoth";
import WordExtractor from "word-extractor";
import { FILE_TYPES, type FileExt } from "./limits";
import { scanForInjection, type InjectionFlag } from "./injection";

const MAX_TEXT_CHARS = 500_000;
const MIN_WORDS = 20;

export type Sniffed = { ext: FileExt; mime: string };

/** Real type from the file's own bytes; the extension and the browser-supplied type are not trusted. */
export function sniffFileType(buf: Buffer): Sniffed | null {
  if (buf.subarray(0, 5).toString("latin1") === "%PDF-") return { ext: "pdf", mime: FILE_TYPES.pdf.mime };
  if (buf.length > 4 && buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04) {
    // A DOCX is a ZIP holding word/document.xml; zip entry names are stored uncompressed.
    if (buf.includes("word/document.xml")) return { ext: "docx", mime: FILE_TYPES.docx.mime };
    return null;
  }
  if (buf.subarray(0, 8).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]))) return { ext: "doc", mime: FILE_TYPES.doc.mime };
  return null;
}

/** Clean, AI-ready text: NFC, no control/invisible characters, unified newlines, joined hyphenation, tidy whitespace. */
export function normaliseText(input: string): string {
  return input
    .normalize("NFC")
    .replace(/\r\n?|\u2028|\u2029|\f/g, "\n")
    .replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF\u00AD]/g, "")
    .replace(/[\u0000-\u0008\u000B\u000E-\u001F\u007F-\u009F]/g, "")
    .replace(/\u00A0|[\u2000-\u200A\u202F\u205F\u3000]/g, " ")
    .replace(/(\p{L})-\n(\p{Ll})/gu, "$1$2")
    .replace(/[ \t]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/^\s*(page\s+)?\d{1,4}(\s+of\s+\d{1,4})?\s*$/gim, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export const countWords = (t: string) => (t.match(/\S+/g) ?? []).length;

export type ExtractResult =
  | { ok: true; text: string; wordCount: number; pageCount: number | null; flags: InjectionFlag[] }
  | { ok: false; reason: string };

const FRIENDLY = {
  scanned: "This looks like a scanned or image-only document, so there is no text to read. Export a text-based PDF (not a photo or scan) or run it through OCR, then upload it again.",
  empty: "We could not find readable text in this file. Check that it opens normally and contains typed text, then upload it again.",
  broken: "This file could not be opened. It may be corrupted or password-protected. Re-save it and try again.",
};

export async function extractFromBuffer(buf: Buffer, ext: FileExt): Promise<ExtractResult> {
  let raw = "";
  let pageCount: number | null = null;
  try {
    if (ext === "pdf") {
      const pdf = await getDocumentProxy(new Uint8Array(buf));
      const out = await extractText(pdf, { mergePages: true });
      raw = out.text;
      pageCount = out.totalPages;
    } else if (ext === "docx") {
      raw = (await mammoth.extractRawText({ buffer: buf })).value;
    } else {
      // Legacy .doc is best-effort: word-extractor handles most Word 97–2003 files, not every one.
      raw = (await new WordExtractor().extract(buf)).getBody();
    }
  } catch {
    return { ok: false, reason: FRIENDLY.broken };
  }
  const text = normaliseText(raw).slice(0, MAX_TEXT_CHARS);
  const wordCount = countWords(text);
  if (wordCount < MIN_WORDS) return { ok: false, reason: ext === "pdf" && pageCount ? FRIENDLY.scanned : FRIENDLY.empty };
  // Image-only PDFs with a few stray characters per page (page numbers, watermarks) are still scans.
  if (ext === "pdf" && pageCount && wordCount / pageCount < 8) return { ok: false, reason: FRIENDLY.scanned };
  return { ok: true, text, wordCount, pageCount, flags: scanForInjection(raw, text) };
}
