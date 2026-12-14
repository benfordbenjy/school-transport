"use client";

import { useState, type ChangeEvent } from "react";
import { Download, FileSpreadsheet, Upload } from "lucide-react";
import type { ChildRecord } from "@/types";
import type { BillingCycle, ParentRow, RouteRow } from "@/types/database";
import { formatKes } from "@/lib/format";
import { normalizeKenyanPhone } from "@/lib/phone";
import { nextPaymentCode } from "@/lib/queries";
import { createClient } from "@/lib/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";

const SAMPLE_CSV = `parent_name,parent_phone,child_name,school,grade,route,fee_kes,billing_cycle,next_due_date,pickup_point
Wanjiku Kamau,0723456789,Zawadi Kamau,Riverside Primary School,Grade 4,Westlands - Parklands,6500,monthly,2026-01-05,Westlands Shell
Daniel Omondi,254720883114,Brian Omondi,Nairobi Primary School,Grade 6,Karen - Langata,7000,termly,2026-01-10,Karen Shopping Centre
Fatuma Hassan,0711209553,Halima Hassan,Eastleigh Primary School,Grade 3,Eastleigh - Kasarani,6000,monthly,2026-01-05,Pumwani Road`;

interface ImportRow {
  parentName: string;
  parentPhone: string;
  childName: string;
  school: string;
  grade: string;
  routeName: string;
  feeKes: number;
  billingCycle: BillingCycle;
  nextDueDate: string;
  pickupPoint: string;
  errors: string[];
}

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    if (inQuotes) {
      if (char === '"') {
        if (text[index + 1] === '"') {
          field += '"';
          index++;
        } else {
          inQuotes = false;
        }
      } else {
        field += char;
      }
    } else if (char === '"') {
      inQuotes = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (char !== "\r") {
      field += char;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((cells) => cells.some((cell) => cell.trim().length > 0));
}

function parseImportRows(text: string): ImportRow[] {
  const table = parseCsv(text);
  if (table.length < 2) {
    throw new Error("The CSV needs a header row and at least one child.");
  }

  const header = table[0].map((cell) => cell.trim().toLowerCase());
  const column = (name: string) => header.indexOf(name);
  const missing = [
    "parent_name",
    "parent_phone",
    "child_name",
    "school",
  ].filter((name) => column(name) === -1);
  if (missing.length > 0) {
    throw new Error(`Missing columns: ${missing.join(", ")}.`);
  }

  return table.slice(1).map((cells) => {
    const value = (name: string) =>
      column(name) >= 0 ? (cells[column(name)] ?? "").trim() : "";
    const errors: string[] = [];

    const parentName = value("parent_name");
    if (!parentName) errors.push("Parent name is required");

    const rawPhone = value("parent_phone");
    let parentPhone = rawPhone;
    try {
      parentPhone = normalizeKenyanPhone(rawPhone);
    } catch {
      errors.push("Invalid parent phone");
    }

    const childName = value("child_name");
    if (!childName) errors.push("Child name is required");

    const school = value("school");
    if (!school) errors.push("School is required");

    const feeRaw = value("fee_kes");
    const feeKes = feeRaw ? Number(feeRaw) : 0;
    if (!Number.isFinite(feeKes) || feeKes < 0) errors.push("Invalid fee");

    return {
      parentName,
      parentPhone,
      childName,
      school,
      grade: value("grade"),
      routeName: value("route"),
      feeKes,
      billingCycle: value("billing_cycle").toLowerCase() === "termly" ? "termly" : "monthly",
      nextDueDate: value("next_due_date"),
      pickupPoint: value("pickup_point"),
      errors,
    };
  });
}

function phoneKey(value: string): string {
  try {
    return normalizeKenyanPhone(value);
  } catch {
    return value.replace(/\D/g, "");
  }
}

export function CsvImportModal({
  operatorId,
  routes,
  parents,
  existingChildren,
  onClose,
  onImported,
}: {
  operatorId: string;
  routes: RouteRow[];
  parents: ParentRow[];
  existingChildren: ChildRecord[];
  onClose: () => void;
  onImported: (message: string) => Promise<void>;
}) {
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [fileName, setFileName] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setFileError(null);
    setImportError(null);
    try {
      const text = await file.text();
      setRows(parseImportRows(text));
    } catch (cause) {
      setRows([]);
      setFileError(
        cause instanceof Error ? cause.message : "Could not read the CSV.",
      );
    }
  }

  function downloadSample() {
    const blob = new Blob([SAMPLE_CSV], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "school-transport-children-sample.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  async function handleImport() {
    setImporting(true);
    setImportError(null);
    try {
      const supabase = createClient();
      const parentIdByPhone = new Map(
        parents.map((parent) => [phoneKey(parent.phone), parent.id]),
      );
      let imported = 0;

      for (const [index, row] of rows.entries()) {
        if (row.errors.length > 0) continue;

        let parentId = parentIdByPhone.get(row.parentPhone);
        if (!parentId) {
          const { data: parentRow, error: parentError } = await supabase
            .from("parents")
            .insert({
              operator_id: operatorId,
              full_name: row.parentName,
              phone: row.parentPhone,
            })
            .select("id")
            .single();
          if (parentError) throw new Error(parentError.message);
          parentId = parentRow.id;
          parentIdByPhone.set(row.parentPhone, parentId);
        }

        const route = routes.find(
          (item) => item.name.toLowerCase() === row.routeName.toLowerCase(),
        );
        const { error: childError } = await supabase.from("children").insert({
          operator_id: operatorId,
          parent_id: parentId,
          route_id: route?.id ?? null,
          full_name: row.childName,
          school_name: row.school,
          grade: row.grade || null,
          pickup_point: row.pickupPoint || null,
          monthly_fee_kes: row.feeKes,
          payment_code: nextPaymentCode(existingChildren, imported),
          billing_cycle: row.billingCycle,
          next_due_date: row.nextDueDate || null,
        });
        if (childError) {
          throw new Error(`Row ${index + 2}: ${childError.message}`);
        }
        imported++;
      }

      const skipped = rows.length - imported;
      await onImported(
        `${imported} ${imported === 1 ? "child" : "children"} imported${
          skipped > 0 ? `, ${skipped} skipped` : ""
        }.`,
      );
    } catch (cause) {
      setImportError(
        cause instanceof Error ? cause.message : "Could not import the CSV.",
      );
    } finally {
      setImporting(false);
    }
  }

  const validCount = rows.filter((row) => row.errors.length === 0).length;

  return (
    <Modal
      open
      onClose={onClose}
      title="Bulk import children"
      description="Upload a CSV of parents and children. Siblings with the same phone share one parent contact."
    >
      <div className="space-y-4">
        {fileError ? (
          <p className="rounded-md border border-overdue/20 bg-overdue/5 px-3 py-2 text-xs text-overdue">
            {fileError}
          </p>
        ) : null}
        {importError ? (
          <p className="rounded-md border border-overdue/20 bg-overdue/5 px-3 py-2 text-xs text-overdue">
            {importError}
          </p>
        ) : null}

        <div className="flex flex-col gap-2 sm:flex-row">
          <label className="flex min-h-12 flex-1 cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed border-line bg-background px-3 text-sm text-muted hover:text-foreground">
            <Upload className="h-4 w-4" />
            {fileName ?? "Choose a CSV file"}
            <input
              type="file"
              accept=".csv,text/csv"
              className="sr-only"
              onChange={handleFile}
            />
          </label>
          <Button variant="secondary" onClick={downloadSample}>
            <Download className="h-4 w-4" />
            Sample CSV
          </Button>
        </div>

        <div className="rounded-md border border-line bg-background/40 p-3">
          <p className="flex items-center gap-1.5 text-[11px] font-medium tracking-wide text-muted uppercase">
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Expected columns
          </p>
          <p className="mt-1.5 font-mono text-[11px] leading-5 text-muted">
            parent_name, parent_phone, child_name, school, grade, route,
            fee_kes, billing_cycle, next_due_date, pickup_point
          </p>
        </div>

        {rows.length > 0 ? (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold tracking-wide text-muted uppercase">
                Preview
              </h3>
              <span className="text-xs text-muted">
                {validCount} of {rows.length} ready
              </span>
            </div>
            <ul className="max-h-64 divide-y divide-line overflow-y-auto rounded-md border border-line">
              {rows.map((row, index) => (
                <li key={index} className="px-3 py-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-medium text-foreground">
                      {row.childName || "Unnamed child"}
                    </p>
                    <Badge
                      tone={row.errors.length > 0 ? "overdue" : "paid"}
                    >
                      {row.errors.length > 0 ? "Fix" : "Ready"}
                    </Badge>
                  </div>
                  <p className="text-muted">
                    {row.parentName} · {row.parentPhone}
                  </p>
                  <p className="text-muted">
                    {formatKes(row.feeKes)} ·{" "}
                    {row.billingCycle === "monthly" ? "Monthly" : "Termly"}
                    {row.routeName ? ` · ${row.routeName}` : ""}
                  </p>
                  {row.errors.length > 0 ? (
                    <p className="mt-0.5 text-overdue">
                      {row.errors.join(" · ")}
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className="flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose} disabled={importing}>
            Cancel
          </Button>
          <Button
            onClick={() => void handleImport()}
            disabled={importing || validCount === 0}
          >
            {importing
              ? "Importing..."
              : `Import ${validCount || ""} ${
                  validCount === 1 ? "child" : "children"
                }`}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
