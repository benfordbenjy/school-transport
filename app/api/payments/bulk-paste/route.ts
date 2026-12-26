import { NextResponse } from "next/server";
import { parseMpesaSmsBatch, type ParsedMpesaMessage } from "@/lib/mpesa-sms-parser";
import { createClient } from "@/lib/supabase/server";
import { recordPaymentAndNotify } from "@/lib/payments";
import { sendPaymentReceipt } from "@/lib/hashback";
import { getOperatorMonthlySmsUsage } from "@/lib/hashback";
import { normalizeKenyanPhone } from "@/lib/phone";

interface CommitItem {
  receipt_code: string;
  childId: string | null;
  include: boolean;
}

interface BulkPasteBody {
  mode: "preview" | "commit";
  text: string;
  items?: CommitItem[];
}

interface MatchedChild {
  id: string;
  fullName: string;
  parentId: string;
  paymentCode: string | null;
}

interface PreviewRow {
  receipt_code: string | null;
  amount_kes: number | null;
  sender_name: string | null;
  sender_phone: string | null;
  account_ref: string | null;
  paid_at: string | null;
  recognized: boolean;
  warning: string | null;
  matchStatus: "matched" | "multiple_siblings" | "unmatched" | "duplicate";
  duplicate: boolean;
  suggestedChildId: string | null;
  siblingOptions: MatchedChild[];
}

function phoneKey(phone: string | null): string | null {
  if (!phone) return null;
  let normalized: string;
  try {
    normalized = normalizeKenyanPhone(phone);
  } catch {
    const digits = phone.replace(/\D/g, "");
    return digits.length >= 9 ? digits.slice(-9) : null;
  }
  return normalized.slice(-9);
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const { data: operator } = await supabase
    .from("operators")
    .select("id, business_name, sender_id, plan_id")
    .eq("auth_user_id", user.id)
    .maybeSingle();
  if (!operator) {
    return NextResponse.json(
      { error: "Operator profile not found." },
      { status: 404 },
    );
  }

  const operatorId = operator.id;

  const body = (await request.json().catch(() => ({}))) as BulkPasteBody;
  const { mode, text, items } = body;
  if (mode !== "preview" && mode !== "commit") {
    return NextResponse.json(
      { error: 'mode must be "preview" or "commit".' },
      { status: 400 },
    );
  }
  if (typeof text !== "string" || text.trim().length === 0) {
    return NextResponse.json({ error: "text is required." }, { status: 400 });
  }

  // Parse the pasted M-Pesa messages (pure TypeScript, server-side).
  const { messages } = parseMpesaSmsBatch(text);

  const [childrenResult, parentsResult, existingPaymentsResult] =
    await Promise.all([
      supabase
        .from("children")
        .select("id, full_name, parent_id, payment_code")
        .eq("operator_id", operatorId),
      supabase
        .from("parents")
        .select("id, full_name, phone")
        .eq("operator_id", operatorId),
      supabase
        .from("payments")
        .select("mpesa_receipt")
        .eq("operator_id", operatorId)
        .not("mpesa_receipt", "is", null),
    ]);

  if (
    childrenResult.error ||
    parentsResult.error ||
    existingPaymentsResult.error
  ) {
    return NextResponse.json(
      { error: "Could not load operator records for matching." },
      { status: 500 },
    );
  }

  const children: MatchedChild[] = (childrenResult.data ?? []).map(
    (child) => ({
      id: child.id,
      fullName: child.full_name,
      parentId: child.parent_id,
      paymentCode: child.payment_code,
    }),
  );

  const parents = (parentsResult.data ?? []).map((row) => ({
    id: row.id,
    fullName: row.full_name,
    phone: row.phone,
  }));

  const existingReceipts = new Set(
    (existingPaymentsResult.data ?? [])
      .map((row) => row.mpesa_receipt)
      .filter(Boolean)
      .map((receipt) => receipt!.toUpperCase()),
  );

  const parentById = new Map(parents.map((p) => [p.id, p]));
  const childById = new Map(children.map((c) => [c.id, c]));

  function matchMessage(msg: ParsedMpesaMessage): PreviewRow {
    const receiptUpper = (msg.receipt_code ?? "").toUpperCase();
    const duplicate = Boolean(msg.receipt_code) && existingReceipts.has(receiptUpper);

    if (duplicate) {
      return {
        receipt_code: msg.receipt_code,
        amount_kes: msg.amount_kes,
        sender_name: msg.sender_name,
        sender_phone: msg.sender_phone,
        account_ref: msg.account_ref,
        paid_at: msg.paid_at,
        recognized: msg.recognized,
        warning: msg.warning,
        matchStatus: "duplicate",
        duplicate: true,
        suggestedChildId: null,
        siblingOptions: [],
      };
    }

    // 1. Account reference → child payment_code (case-insensitive).
    if (msg.account_ref) {
      const byCode = children.filter(
        (child) =>
          child.paymentCode &&
          child.paymentCode.toUpperCase() === msg.account_ref!.toUpperCase(),
      );
      if (byCode.length === 1) {
        return {
          receipt_code: msg.receipt_code,
          amount_kes: msg.amount_kes,
          sender_name: msg.sender_name,
          sender_phone: msg.sender_phone,
          account_ref: msg.account_ref,
          paid_at: msg.paid_at,
          recognized: msg.recognized,
          warning: msg.warning,
          matchStatus: "matched",
          duplicate: false,
          suggestedChildId: byCode[0].id,
          siblingOptions: [],
        };
      }
    }

    // 2. Sender phone → parent phone → that parent's child(ren).
    if (msg.sender_phone) {
      const key = msg.sender_phone.slice(-9);
      const matchingParents = parents.filter((p) => phoneKey(p.phone) === key);
      if (matchingParents.length === 1) {
        const parent = matchingParents[0];
        const siblingChildren = children.filter(
          (child) => child.parentId === parent.id,
        );
        if (siblingChildren.length === 1) {
          return {
            receipt_code: msg.receipt_code,
            amount_kes: msg.amount_kes,
            sender_name: msg.sender_name,
            sender_phone: msg.sender_phone,
            account_ref: msg.account_ref,
            paid_at: msg.paid_at,
            recognized: msg.recognized,
            warning: msg.warning,
            matchStatus: "matched",
            duplicate: false,
            suggestedChildId: siblingChildren[0].id,
            siblingOptions: [],
          };
        }
        if (siblingChildren.length > 1) {
          return {
            receipt_code: msg.receipt_code,
            amount_kes: msg.amount_kes,
            sender_name: msg.sender_name,
            sender_phone: msg.sender_phone,
            account_ref: msg.account_ref,
            paid_at: msg.paid_at,
            recognized: msg.recognized,
            warning: msg.warning,
            matchStatus: "multiple_siblings",
            duplicate: false,
            suggestedChildId: null,
            siblingOptions: siblingChildren.map((child) => ({
              id: child.id,
              fullName: child.fullName,
              parentId: child.parentId,
              paymentCode: child.paymentCode,
            })),
          };
        }
      }
    }

    return {
      receipt_code: msg.receipt_code,
      amount_kes: msg.amount_kes,
      sender_name: msg.sender_name,
      sender_phone: msg.sender_phone,
      account_ref: msg.account_ref,
      paid_at: msg.paid_at,
      recognized: msg.recognized,
      warning: msg.warning,
      matchStatus: "unmatched",
      duplicate: false,
      suggestedChildId: null,
      siblingOptions: [],
    };
  }

  const rows = messages.map(matchMessage);

  if (mode === "preview") {
    const usage = await getOperatorMonthlySmsUsage(supabase, operatorId);

    const matchedCount = rows.filter((r) => r.matchStatus === "matched").length;
    const multipleCount = rows.filter(
      (r) => r.matchStatus === "multiple_siblings",
    ).length;
    const unmatchedCount = rows.filter(
      (r) => r.matchStatus === "unmatched" && !r.duplicate,
    ).length;
    const duplicateCount = rows.filter((r) => r.duplicate).length;

    const selectable = rows.filter(
      (r) =>
        !r.duplicate &&
        (r.matchStatus === "matched" ||
          r.matchStatus === "multiple_siblings" ||
          r.matchStatus === "unmatched") &&
        typeof r.amount_kes === "number" &&
        r.amount_kes > 0,
    );
    const totalAmountKes = selectable.reduce(
      (sum, r) => sum + (r.amount_kes ?? 0),
      0,
    );

    return NextResponse.json({
      mode: "preview",
      rows,
      summary: {
        total: rows.length,
        recognized: rows.filter((r) => r.recognized).length,
        unrecognized: rows.filter((r) => !r.recognized).length,
        matched: matchedCount,
        multipleSiblings: multipleCount,
        unmatched: unmatchedCount,
        duplicates: duplicateCount,
        selectable: selectable.length,
        totalAmountKes,
      },
      smsQuota: {
        used: usage.used,
        limit: usage.limit,
        remaining: usage.remaining,
      },
      children,
    });
  }

  // mode === "commit"
  const usage = await getOperatorMonthlySmsUsage(supabase, operatorId);
  let quotaExceeded = usage.used >= usage.limit;

  const selectionByReceipt = new Map<string, CommitItem>();
  for (const item of items ?? []) {
    selectionByReceipt.set(item.receipt_code, item);
  }

  let recorded = 0;
  let totalAmountKes = 0;
  let smsSent = 0;
  let smsSkippedQuota = 0;
  let duplicates = 0;
  let skipped = 0;
  const smsSkippedQuotaRows: Array<{
    receipt_code: string;
    childName: string;
    amountKes: number;
  }> = [];
  const results: Array<{
    receipt_code: string | null;
    childId: string | null;
    childName: string | null;
    amountKes: number;
    status: "recorded" | "duplicate" | "skipped" | "sms_skipped";
    smsSuccess: boolean;
    smsError: string | null;
  }> = [];

  for (const msg of messages) {
    const sel = selectionByReceipt.get(msg.receipt_code ?? "");
    const include = sel ? sel.include : false;
    const selectedChildId = sel ? sel.childId : null;

    if (!include) {
      skipped += 1;
      results.push({
        receipt_code: msg.receipt_code,
        childId: null,
        childName: null,
        amountKes: msg.amount_kes ?? 0,
        status: "skipped",
        smsSuccess: false,
        smsError: null,
      });
      continue;
    }

    const receiptUpper = (msg.receipt_code ?? "").toUpperCase();
    if (msg.receipt_code && existingReceipts.has(receiptUpper)) {
      duplicates += 1;
      results.push({
        receipt_code: msg.receipt_code,
        childId: null,
        childName: null,
        amountKes: msg.amount_kes ?? 0,
        status: "duplicate",
        smsSuccess: false,
        smsError: "Already recorded.",
      });
      continue;
    }

    const childId = selectedChildId ?? null;
    if (!childId || !childById.has(childId)) {
      skipped += 1;
      results.push({
        receipt_code: msg.receipt_code,
        childId: null,
        childName: null,
        amountKes: msg.amount_kes ?? 0,
        status: "skipped",
        smsSuccess: false,
        smsError: "No child selected.",
      });
      continue;
    }

    const child = childById.get(childId)!;
    const parent = parentById.get(child.parentId);
    if (!parent) {
      skipped += 1;
      results.push({
        receipt_code: msg.receipt_code,
        childId,
        childName: child.fullName,
        amountKes: msg.amount_kes ?? 0,
        status: "skipped",
        smsSuccess: false,
        smsError: "Parent contact not found.",
      });
      continue;
    }

    try {
      const outcome = await recordPaymentAndNotify(supabase, {
        operatorId,
        parentId: parent.id,
        childId: child.id,
        amountKes: msg.amount_kes ?? 0,
        channel: "mpesa",
        receiptCode: msg.receipt_code ?? null,
        notes: "Recorded from bulk M-Pesa SMS paste",
        sendReceipt: false,
      });

      recorded += 1;
      totalAmountKes += msg.amount_kes ?? 0;

      if (quotaExceeded) {
        smsSkippedQuota += 1;
        smsSkippedQuotaRows.push({
          receipt_code: msg.receipt_code ?? "",
          childName: child.fullName,
          amountKes: msg.amount_kes ?? 0,
        });
        results.push({
          receipt_code: msg.receipt_code,
          childId: child.id,
          childName: child.fullName,
          amountKes: msg.amount_kes ?? 0,
          status: "sms_skipped",
          smsSuccess: false,
          smsError: "Monthly SMS quota exceeded.",
        });
        continue;
      }

      let smsSuccess = false;
      let smsError: string | null = null;
      try {
        const sms = await sendPaymentReceipt(supabase, {
          operatorId,
          parentId: parent.id,
          childId: child.id,
          paymentId: outcome.payment.id,
          toPhone: parent.phone,
          childName: child.fullName,
          amountKes: msg.amount_kes ?? 0,
          receiptCode: msg.receipt_code ?? null,
          remainingBalanceKes: outcome.remainingBalanceKes,
          businessName: operator.business_name,
          senderId: operator.sender_id,
        });

        if (sms.code === "SMS_QUOTA_EXCEEDED") {
          quotaExceeded = true;
          smsSkippedQuota += 1;
          smsError = sms.error ?? "Monthly SMS quota exceeded.";
          smsSkippedQuotaRows.push({
            receipt_code: msg.receipt_code ?? "",
            childName: child.fullName,
            amountKes: msg.amount_kes ?? 0,
          });
          results.push({
            receipt_code: msg.receipt_code,
            childId: child.id,
            childName: child.fullName,
            amountKes: msg.amount_kes ?? 0,
            status: "sms_skipped",
            smsSuccess: false,
            smsError,
          });
          continue;
        }

        smsSuccess = sms.success === true && sms.error === null;
        smsError = sms.error ?? null;
        if (smsSuccess) smsSent += 1;
      } catch (cause) {
        smsError =
          cause instanceof Error ? cause.message : "Receipt SMS failed.";
      }

      results.push({
        receipt_code: msg.receipt_code,
        childId: child.id,
        childName: child.fullName,
        amountKes: msg.amount_kes ?? 0,
        status: "recorded",
        smsSuccess,
        smsError,
      });
    } catch (cause) {
      skipped += 1;
      results.push({
        receipt_code: msg.receipt_code,
        childId,
        childName: childById.get(childId)?.fullName ?? null,
        amountKes: msg.amount_kes ?? 0,
        status: "skipped",
        smsSuccess: false,
        smsError:
          cause instanceof Error ? cause.message : "Could not record payment.",
      });
    }
  }

  return NextResponse.json({
    mode: "commit",
    recorded,
    totalAmountKes,
    smsSent,
    smsSkippedQuota,
    smsSkippedQuotaRows,
    duplicates,
    skipped,
    smsQuotaExceeded: quotaExceeded,
    results,
  });
}
