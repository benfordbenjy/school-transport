import { parseCsv } from "@/lib/csv";
import { normalizeKenyanPhone } from "@/lib/phone";

export interface StatementRow {
  receipt: string;
  occurredAt: string;
  details: string;
  amountKes: number;
  phone: string | null;
  phoneError: string | null;
}

export interface ParsedStatement {
  rows: StatementRow[];
  skipped: number;
}

const RECEIPT_HEADERS = [
  "receipt no",
  "receipt no.",
  "receipt",
  "trans id",
  "transaction id",
  "mpesa receipt",
];
const TIME_HEADERS = [
  "completion time",
  "date",
  "transaction time",
  "date/time",
  "time",
];
const DETAILS_HEADERS = ["details", "description", "transaction details"];
const AMOUNT_HEADERS = ["paid in", "paidin", "amount", "credit", "money in"];

function findColumn(header: string[], candidates: string[]): number {
  return header.findIndex((cell) =>
    candidates.includes(cell.trim().toLowerCase()),
  );
}

export function parseMpesaStatement(text: string): ParsedStatement {
  const table = parseCsv(text);
  if (table.length < 2) {
    throw new Error(
      "The statement needs a header row and at least one transaction.",
    );
  }

  const header = table[0];
  const receiptIndex = findColumn(header, RECEIPT_HEADERS);
  const timeIndex = findColumn(header, TIME_HEADERS);
  const detailsIndex = findColumn(header, DETAILS_HEADERS);
  const amountIndex = findColumn(header, AMOUNT_HEADERS);
  if (receiptIndex === -1 || detailsIndex === -1 || amountIndex === -1) {
    throw new Error(
      "Could not find the receipt, details and paid-in columns. Export the M-Pesa statement as CSV.",
    );
  }

  const rows: StatementRow[] = [];
  let skipped = 0;

  for (const cells of table.slice(1)) {
    const receipt = (cells[receiptIndex] ?? "").trim();
    const amountKes = Number(
      (cells[amountIndex] ?? "").replace(/[^0-9.]/g, ""),
    );
    if (!receipt || !Number.isFinite(amountKes) || amountKes <= 0) {
      skipped++;
      continue;
    }

    const details = (cells[detailsIndex] ?? "").trim();
    const phoneMatch = details.match(/(?:\+?254|0)\d{9}/);
    let phone: string | null = null;
    let phoneError: string | null = null;
    if (phoneMatch) {
      try {
        phone = normalizeKenyanPhone(phoneMatch[0]);
      } catch {
        phoneError = "Invalid phone number in details";
      }
    } else {
      phoneError = "No phone number in details";
    }

    rows.push({
      receipt,
      occurredAt: timeIndex >= 0 ? (cells[timeIndex] ?? "").trim() : "",
      details,
      amountKes,
      phone,
      phoneError,
    });
  }

  return { rows, skipped };
}

export function periodFromStatementDate(value: string): string {
  const iso = value.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}`;
  const dmy = value.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (dmy) return `${dmy[3]}-${dmy[2].padStart(2, "0")}`;
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

export const SAMPLE_STATEMENT_CSV = `"Receipt No.","Completion Time","Details","Transaction Status","Paid In","Withdrawn","Balance"
"QGH4X7T2","2026-12-08 10:12:00","Funds received from 254723456789 - WANJIKU KAMAU","Completed",6000.00,"",12500.00
"QJK9M4L1","2026-12-11 09:30:00","Funds received from 254733512460 - ANNE KARIUKI","Completed",7500.00,"",5000.00`;
