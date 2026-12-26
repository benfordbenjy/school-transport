import { NextResponse } from "next/server";
import { parseMpesaSmsBatch, type ParsedMpesaMessage } from "@/lib/mpesa-sms-parser";
import { createClient } from "@/lib/supabase/server";
import { recordPaymentAndNotify } from "@/lib/payments";
import { sendPaymentReceipt, type HashbackSendResult } from "@/lib/hashback";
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
  const selectionByReceipt = new Map<string, CommitItem>();
  for (const item of items ?? []) {
    selectionByReceipt.set(item.receipt_code, item);
  }

  let recorded = 0;
  let totalAmountKes = 0;
  let smsSent = 0;
  let smsBlocked = 0;
  let smsFailed = 0;
  let duplicates = 0;
  let skipped = 0;
  let stoppedReason: string | null = null;
  const smsBlockedRows: Array<{
    receipt_code: string;
    childName: string;
    amountKes: number;
    reason: string;
    code: string | null;
  }> = [];
  const results: Array<{
    receipt_code: string | null;
    childId: string | null;
    childName: string | null;
    amountKes: number;
    status: "recorded" | "duplicate" | "skipped" | "sms_blocked" | "sms_failed";
    smsSent: boolean;
    smsStatus: string | null;
    smsError: string | null;
    smsCode: string | null;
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
        smsSent: false,
        smsStatus: null,
        smsError: null,
        smsCode: null,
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
        smsSent: false,
        smsStatus: null,
        smsError: "Already recorded.",
        smsCode: null,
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
        smsSent: false,
        smsStatus: null,
        smsError: "No child selected.",
        smsCode: null,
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
        smsSent: false,
        smsStatus: null,
        smsError: "Parent contact not found.",
        smsCode: null,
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

      let sms: HashbackSendResult | null = null;
      let smsError: string | null = null;
      try {
        sms = await sendPaymentReceipt(supabase, {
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

        if (!sms.sent) {
          smsError = sms.errorReason ?? "Receipt SMS was not sent.";
          if (sms.code === "SMS_QUOTA_EXCEEDED" || sms.status === "blocked_quota") {
            stoppedReason = "Monthly SMS quota exhausted partway through the batch.";
            smsBlocked += 1;
            smsBlockedRows.push({
              receipt_code: msg.receipt_code ?? "",
              childName: child.fullName,
              amountKes: msg.amount_kes ?? 0,
              reason: smsError,
              code: sms.code,
            });
            results.push({
              receipt_code: msg.receipt_code,
              childId: child.id,
              childName: child.fullName,
              amountKes: msg.amount_kes ?? 0,
              status: "sms_blocked",
              smsSent: false,
              smsStatus: sms.status,
              smsError,
              smsCode: sms.code,
            });
            break;
          }
          if (sms.code === "INSUFFICIENT_SMS_CREDITS" || sms.status === "blocked_no_credits") {
            stoppedReason = "SMS provider credits exhausted partway through the batch.";
            smsBlocked += 1;
            smsBlockedRows.push({
              receipt_code: msg.receipt_code ?? "",
              childName: child.fullName,
              amountKes: msg.amount_kes ?? 0,
              reason: smsError,
              code: sms.code,
            });
            results.push({
              receipt_code: msg.receipt_code,
              childId: child.id,
              childName: child.fullName,
              amountKes: msg.amount_kes ?? 0,
              status: "sms_blocked",
              smsSent: false,
              smsStatus: sms.status,
              smsError,
              smsCode: sms.code,
            });
            break;
          }
          if (sms.code === "NO_SMS_PROVIDER" || sms.status === "blocked_no_provider") {
            stoppedReason = "No active SMS provider or API key connected.";
            smsBlocked += 1;
            smsBlockedRows.push({
              receipt_code: msg.receipt_code ?? "",
              childName: child.fullName,
              amountKes: msg.amount_kes ?? 0,
              reason: smsError,
              code: sms.code,
            });
            results.push({
              receipt_code: msg.receipt_code,
              childId: child.id,
              childName: child.fullName,
              amountKes: msg.amount_kes ?? 0,
              status: "sms_blocked",
              smsSent: false,
              smsStatus: sms.status,
              smsError,
              smsCode: sms.code,
            });
            break;
          }
          smsFailed += 1;
          results.push({
            receipt_code: msg.receipt_code,
            childId: child.id,
            childName: child.fullName,
            amountKes: msg.amount_kes ?? 0,
            status: "sms_failed",
            smsSent: false,
            smsStatus: sms.status,
            smsError,
            smsCode: sms.code,
          });
          continue;
        }

        smsSent += 1;
      } catch (cause) {
        smsFailed += 1;
        smsError = cause instanceof Error ? cause.message : "Receipt SMS failed.";
        results.push({
          receipt_code: msg.receipt_code,
          childId: child.id,
          childName: child.fullName,
          amountKes: msg.amount_kes ?? 0,
          status: "sms_failed",
          smsSent: false,
          smsStatus: null,
          smsError,
          smsCode: null,
        });
        continue;
      }

      results.push({
        receipt_code: msg.receipt_code,
        childId: child.id,
        childName: child.fullName,
        amountKes: msg.amount_kes ?? 0,
        status: "recorded",
        smsSent: sms ? sms.sent : false,
        smsStatus: sms ? sms.status : null,
        smsError,
        smsCode: sms ? sms.code : null,
      });
    } catch (cause) {
      skipped += 1;
      results.push({
        receipt_code: msg.receipt_code,
        childId,
        childName: childById.get(childId)?.fullName ?? null,
        amountKes: msg.amount_kes ?? 0,
        status: "skipped",
        smsSent: false,
        smsStatus: null,
        smsError:
          cause instanceof Error ? cause.message : "Could not record payment.",
        smsCode: null,
      });
    }
  }

  return NextResponse.json({
    mode: "commit",
    recorded,
    totalAmountKes,
    smsSent,
    smsBlocked,
    smsFailed,
    smsBlockedRows,
    duplicates,
    skipped,
    stoppedReason,
    results,
  });
}
