import { normalizeKenyanPhone } from "@/lib/phone";

export interface ParsedMpesaSms {
  receipt: string | null;
  amountKes: number | null;
  phone: string | null;
  accountReference: string | null;
  period: string | null;
}

export function parseMpesaSms(text: string): ParsedMpesaSms {
  const raw = text.trim();

  const receipt =
    raw.match(/^([A-Z0-9]{8,10})\b/)?.[1] ??
    raw.match(/\b([A-Z0-9]{8,10})\s+Confirmed\b/i)?.[1]?.toUpperCase() ??
    null;

  const amountMatch = raw.match(/Ksh\s?([\d,]+(?:\.\d{1,2})?)/i);
  const amountKes = amountMatch
    ? Number(amountMatch[1].replace(/,/g, ""))
    : null;

  const phoneMatch = raw.match(/(?:\+?254|0)\d{9}/);
  let phone: string | null = null;
  if (phoneMatch) {
    try {
      phone = normalizeKenyanPhone(phoneMatch[0]);
    } catch {
      phone = null;
    }
  }

  const accountReference =
    raw
      .match(/for account\s+([A-Za-z0-9-]+)/i)?.[1]
      ?.toUpperCase() ?? null;

  const dateMatch = raw.match(/(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);
  let period: string | null = null;
  if (dateMatch) {
    const month = Number(dateMatch[2]);
    let year = Number(dateMatch[3]);
    if (year < 100) year += 2000;
    if (month >= 1 && month <= 12) {
      period = `${year}-${String(month).padStart(2, "0")}`;
    }
  }

  return {
    receipt,
    amountKes: Number.isFinite(amountKes) ? amountKes : null,
    phone,
    accountReference,
    period,
  };
}
