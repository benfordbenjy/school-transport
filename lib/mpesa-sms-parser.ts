import { normalizeKenyanPhone } from "@/lib/phone";

export interface ParsedMpesaMessage {
  receipt_code: string | null;
  amount_kes: number | null;
  sender_name: string | null;
  sender_phone: string | null;
  account_ref: string | null;
  paid_at: string | null;
  raw: string;
  recognized: boolean;
  warning: string | null;
}

export interface BulkParseSummary {
  total: number;
  recognized: number;
  unrecognized: number;
}

export interface ParseResult {
  messages: ParsedMpesaMessage[];
  summary: BulkParseSummary;
}

// Each M-Pesa confirmation message starts with a 10-character alphanumeric
// receipt code followed by "Confirmed." (e.g. "QGH4X7T2AB Confirmed.").
// Splitting on these boundaries handles blank lines, single newlines and
// back-to-back pasted messages alike.
const BOUNDARY_RE = /([A-Z0-9]{10})\s+Confirmed\b/gi;

// Only the actual received/sent/paid transaction amount. Balance, transaction
// cost and daily-limit lines are intentionally excluded via context below.
const AMOUNT_RE = /Ksh\s*([\d,]{1,10}(?:\.\d{1,2})?)\b/gi;

const ACCOUNT_REF_RE = /for\s+account\s+([A-Za-z0-9][A-Za-z0-9-]{1,30})\b/i;

const DATE_TIME_RE = /on\s+(\d{1,2})\/(\d{1,2})\/(\d{2})\s+at\s+(\d{1,2}):(\d{2})\s*(am|pm)\b/i;

const PHONE_FROM_RE = /from\s+(\+?254?\d{9,12})\b/i;

const SENDER_NAME_RE = /\s*-\s*([A-Za-z][A-Za-z\s]{1,40}?)(?:\s+on\b|\s*\.\s*$|\s*$)/i;

type AmountKind = "transaction" | "balance" | "cost" | "limit" | "unknown";

function classifyAmountKind(text: string, match: RegExpExecArray): AmountKind {
  const before = text.slice(Math.max(0, match.index - 60), match.index).toLowerCase();
  const afterAmount = text.slice(match.index + match[0].length).toLowerCase();
  const combined = before + " " + afterAmount;

  if (/new m-?pesa balance|balance is/.test(combined)) return "balance";
  if (/transaction cost/.test(combined)) return "cost";
  if (/daily transaction limit/.test(combined)) return "limit";
  if (/\breceived\b\s*$/.test(before.trim())) return "transaction";
  if (/^(?:paid to|sent to)\b/.test(afterAmount.trim())) return "transaction";
  return "unknown";
}

export function extractTransactionAmount(text: string): number | null {
  AMOUNT_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = AMOUNT_RE.exec(text)) !== null) {
    if (classifyAmountKind(text, match) === "transaction") {
      const value = Number(match[1].replace(/,/g, ""));
      if (Number.isFinite(value) && value > 0) {
        return value;
      }
    }
  }
  return null;
}

function extractSender(text: string): {
  name: string | null;
  phone: string | null;
} {
  let phone: string | null = null;
  const phoneMatch = text.match(PHONE_FROM_RE);
  if (phoneMatch) {
    try {
      phone = normalizeKenyanPhone(phoneMatch[1]);
    } catch {
      phone = null;
    }
  }

  let name: string | null = null;
  const nameMatch = text.match(SENDER_NAME_RE);
  if (nameMatch) {
    name = nameMatch[1].trim();
  }

  return { name, phone };
}

function parsePaidAt(text: string): string | null {
  const match = text.match(DATE_TIME_RE);
  if (!match) return null;
  const [, day, month, year, hour, minute, ampm] = match;
  const dayNum = Number(day);
  const monthNum = Number(month);
  const yearNum = 2000 + Number(year);
  let hourNum = Number(hour);
  const minuteNum = Number(minute);

  if (ampm.toLowerCase() === "pm" && hourNum !== 12) hourNum += 12;
  if (ampm.toLowerCase() === "am" && hourNum === 12) hourNum = 0;

  if (
    dayNum < 1 ||
    dayNum > 31 ||
    monthNum < 1 ||
    monthNum > 12 ||
    hourNum < 0 ||
    hourNum > 23 ||
    minuteNum < 0 ||
    minuteNum > 59
  ) {
    return null;
  }

  const date = new Date(yearNum, monthNum - 1, dayNum, hourNum, minuteNum, 0);
  if (!Number.isFinite(date.getTime())) return null;
  return date.toISOString();
}

export function parseMpesaSmsBatch(text: string): ParseResult {
  const raw = text ?? "";
  const boundaries: Array<{ index: number; receipt_code: string }> = [];

  BOUNDARY_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = BOUNDARY_RE.exec(raw)) !== null) {
    boundaries.push({ index: match.index, receipt_code: match[1].toUpperCase() });
  }

  const messages: ParsedMpesaMessage[] = [];

  boundaries.forEach((boundary, i) => {
    const start = boundary.index;
    const end = boundaries[i + 1] ? boundaries[i + 1].index : raw.length;
    const segment = raw.slice(start, end);

    const amount = extractTransactionAmount(segment);
    const { name: sender_name, phone: sender_phone } = extractSender(segment);

    const accountRefMatch = segment.match(ACCOUNT_REF_RE);
    const account_ref = accountRefMatch ? accountRefMatch[1].toUpperCase() : null;

    const paid_at = parsePaidAt(segment);

    let warning: string | null = null;
    let recognized = false;
    if (!boundary.receipt_code) {
      warning = "No receipt code found.";
    } else if (amount === null) {
      warning = "No transaction amount found.";
    } else {
      recognized = true;
    }

    messages.push({
      receipt_code: boundary.receipt_code,
      amount_kes: amount ?? null,
      sender_name,
      sender_phone,
      account_ref,
      paid_at,
      raw: segment,
      recognized,
      warning,
    });
  });

  const summary: BulkParseSummary = {
    total: messages.length,
    recognized: messages.filter((m) => m.recognized).length,
    unrecognized: messages.filter((m) => !m.recognized).length,
  };

  return { messages, summary };
}
