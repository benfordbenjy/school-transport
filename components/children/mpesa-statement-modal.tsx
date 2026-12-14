"use client";

import { useState, type ChangeEvent } from "react";
import { Download, FileSpreadsheet, Upload } from "lucide-react";
import type { ChildRecord } from "@/types";
import type { ParentRow } from "@/types/database";
import { formatKes } from "@/lib/format";
import {
  SAMPLE_STATEMENT_CSV,
  parseMpesaStatement,
  periodFromStatementDate,
  type StatementRow,
} from "@/lib/mpesa-statement";
import { normalizeKenyanPhone } from "@/lib/phone";
import { createClient } from "@/lib/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";

interface MatchRow extends StatementRow {
  status: "ready" | "duplicate" | "unmatched";
  childId: string | null;
  childName: string | null;
  parentId: string | null;
  childFeeKes: number;
  childBalanceKes: number;
  reason: string | null;
}

function phoneKey(value: string): string | null {
  try {
    return normalizeKenyanPhone(value);
  } catch {
    return null;
  }
}

export function MpesaStatementModal({
  operatorId,
  parents,
  existingChildren,
  onClose,
  onImported,
}: {
  operatorId: string;
  parents: ParentRow[];
  existingChildren: ChildRecord[];
  onClose: () => void;
  onImported: (message: string) => Promise<void>;
}) {
  const [rows, setRows] = useState<MatchRow[]>([]);
  const [skipped, setSkipped] = useState(0);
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
      const parsed = parseMpesaStatement(await file.text());
      const supabase = createClient();

      const receipts = parsed.rows.map((row) => row.receipt);
      const existingReceipts = new Set<string>();
      if (receipts.length > 0) {
        const { data, error } = await supabase
          .from("payments")
          .select("mpesa_receipt")
          .eq("operator_id", operatorId)
          .in("mpesa_receipt", receipts);
        if (error) throw new Error(error.message);
        for (const payment of data ?? []) {
          if (payment.mpesa_receipt) existingReceipts.add(payment.mpesa_receipt);
        }
      }

      const parentByPhone = new Map<string, ParentRow>();
      for (const parent of parents) {
        const key = phoneKey(parent.phone);
        if (key) parentByPhone.set(key, parent);
      }

      const childrenByParent = new Map<string, ChildRecord[]>();
      for (const child of existingChildren) {
        const list = childrenByParent.get(child.parentId) ?? [];
        list.push(child);
        childrenByParent.set(child.parentId, list);
      }

      setSkipped(parsed.skipped);
      setRows(
        parsed.rows.map((row) => {
          if (existingReceipts.has(row.receipt)) {
            return {
              ...row,
              status: "duplicate",
              childId: null,
              childName: null,
              parentId: null,
              childFeeKes: 0,
              childBalanceKes: 0,
              reason: "Receipt already recorded",
            };
          }
          if (!row.phone) {
            return {
              ...row,
              status: "unmatched",
              childId: null,
              childName: null,
              parentId: null,
              childFeeKes: 0,
              childBalanceKes: 0,
              reason: row.phoneError,
            };
          }
          const parent = parentByPhone.get(row.phone);
          if (!parent) {
            return {
              ...row,
              status: "unmatched",
              childId: null,
              childName: null,
              parentId: null,
              childFeeKes: 0,
              childBalanceKes: 0,
              reason: "No parent with that phone",
            };
          }
          const children = childrenByParent.get(parent.id) ?? [];
          if (children.length === 0) {
            return {
              ...row,
              status: "unmatched",
              childId: null,
              childName: null,
              parentId: null,
              childFeeKes: 0,
              childBalanceKes: 0,
              reason: "Parent has no registered children",
            };
          }
          const best = [...children].sort(
            (a, b) => b.balanceKes - a.balanceKes,
          )[0];
          return {
            ...row,
            status: "ready",
            childId: best.id,
            childName: best.fullName,
            parentId: parent.id,
            childFeeKes: best.monthlyFeeKes,
            childBalanceKes: best.balanceKes,
            reason: null,
          };
        }),
      );
    } catch (cause) {
      setRows([]);
      setFileError(
        cause instanceof Error
          ? cause.message
          : "Could not read the statement.",
      );
    }
  }

  function downloadSample() {
    const blob = new Blob([SAMPLE_STATEMENT_CSV], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "mpesa-statement-sample.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  async function handleImport() {
    setImporting(true);
    setImportError(null);
    try {
      const supabase = createClient();
      let imported = 0;
      for (const row of rows) {
        if (row.status !== "ready" || !row.childId || !row.parentId) continue;
        const period = periodFromStatementDate(row.occurredAt);
        const { error } = await supabase.from("payments").insert({
          operator_id: operatorId,
          parent_id: row.parentId,
          child_id: row.childId,
          period,
          amount_kes: row.childFeeKes,
          paid_kes: row.amountKes,
          status:
            row.amountKes >= row.childBalanceKes ? "paid" : "partial",
          channel: "mpesa",
          mpesa_receipt: row.receipt,
          due_date: `${period}-05`,
          paid_at: new Date().toISOString(),
          notes: "M-Pesa statement import",
        });
        if (error) {
          throw new Error(`Receipt ${row.receipt}: ${error.message}`);
        }
        imported++;
      }
      await onImported(
        `${imported} statement ${imported === 1 ? "payment" : "payments"} imported.`,
      );
    } catch (cause) {
      setImportError(
        cause instanceof Error
          ? cause.message
          : "Could not import the statement.",
      );
    } finally {
      setImporting(false);
    }
  }

  const readyCount = rows.filter((row) => row.status === "ready").length;

  return (
    <Modal
      open
      onClose={onClose}
      title="Import M-Pesa statement"
      description="Reconcile payments from an M-Pesa statement CSV against your children."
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
            {fileName ?? "Choose the statement CSV"}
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
            How matching works
          </p>
          <p className="mt-1.5 text-xs leading-5 text-muted">
            Rows with money in are matched by the payer phone in the details
            column to a parent contact, then to that parent&apos;s child with
            the highest balance. Existing receipt numbers are skipped.
          </p>
        </div>

        {rows.length > 0 ? (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold tracking-wide text-muted uppercase">
                Preview
              </h3>
              <span className="text-xs text-muted">
                {readyCount} of {rows.length} ready
                {skipped > 0 ? ` · ${skipped} non-credit rows skipped` : ""}
              </span>
            </div>
            <ul className="max-h-64 divide-y divide-line overflow-y-auto rounded-md border border-line">
              {rows.map((row) => (
                <li key={row.receipt} className="px-3 py-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-medium text-foreground">
                      {formatKes(row.amountKes)} · {row.childName ?? "Unknown"}
                    </p>
                    <Badge
                      tone={
                        row.status === "ready"
                          ? "paid"
                          : row.status === "duplicate"
                            ? "neutral"
                            : "overdue"
                      }
                    >
                      {row.status === "ready"
                        ? "Ready"
                        : row.status === "duplicate"
                          ? "Duplicate"
                          : "Unmatched"}
                    </Badge>
                  </div>
                  <p className="mt-0.5 font-mono text-[11px] text-muted">
                    {row.receipt}
                  </p>
                  {row.reason ? (
                    <p className="mt-0.5 text-overdue">{row.reason}</p>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <p className="text-xs leading-5 text-muted">
          Imported historical payments do not send receipt SMS.
        </p>

        <div className="flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose} disabled={importing}>
            Cancel
          </Button>
          <Button
            onClick={() => void handleImport()}
            disabled={importing || readyCount === 0}
          >
            {importing
              ? "Importing..."
              : `Import ${readyCount || ""} ${readyCount === 1 ? "payment" : "payments"}`}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
