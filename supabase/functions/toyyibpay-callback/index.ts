import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { createHash, timingSafeEqual } from "node:crypto";
import { Buffer } from "node:buffer";

const reply = (body: string, status = 200) =>
  new Response(body, { status, headers: { "Content-Type": "text/plain" } });

const md5 = (value: string) =>
  createHash("md5").update(value, "utf8").digest();

const toCents = (value: unknown): number | null => {
  if (value === null || value === undefined || String(value).trim() === "") {
    return null;
  }
  const parsed = Number(String(value).replace(/,/g, "").trim());
  return Number.isFinite(parsed) ? Math.round(parsed * 100) : null;
};

Deno.serve(async (req) => {
  if (req.method !== "POST") return reply("Method not allowed", 405);

  try {
    const secret = Deno.env.get("TOYYIBPAY_USER_SECRET_KEY");
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!secret || !supabaseUrl || !serviceKey) {
      return reply("Payment service is not configured", 503);
    }

    const form = await req.formData();
    const status = String(form.get("status") || "");
    const orderRef = String(form.get("order_id") || "");
    const refno = String(form.get("refno") || "");
    const billCode = String(form.get("billcode") || "");
    const receivedHash = String(form.get("hash") || "").toLowerCase();

    if (!orderRef || !billCode || !receivedHash || !status) {
      return reply("Missing callback fields", 400);
    }

    // Validate the callback signature before using any callback values.
    const expectedHash = md5(secret + status + orderRef + refno + "ok");
    const received = Buffer.from(receivedHash, "hex");

    if (
      received.length !== expectedHash.length ||
      !timingSafeEqual(received, expectedHash)
    ) {
      return reply("Invalid callback signature", 401);
    }

    const supabase = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false }
    });

    const { data: order, error: orderError } = await supabase
      .from("shiftpay_payment_orders")
      .select("*")
      .eq("external_reference", orderRef)
      .eq("provider", "toyyibpay")
      .maybeSingle();

    if (orderError || !order || order.provider_bill_code !== billCode) {
      return reply("Payment order not found", 404);
    }

    // ToyyibPay status: 1 = successful, 2 = pending, 3 = failed.
    if (status !== "1") {
      const nextStatus = status === "3" ? "failed" : "pending";
      await supabase
        .from("shiftpay_payment_orders")
        .update({ status: nextStatus, updated_at: new Date().toISOString() })
        .eq("id", order.id)
        .eq("status", "pending");

      return reply("Callback received");
    }

    // Never trust the callback alone: independently retrieve the paid transaction.
    const verifyForm = new URLSearchParams({
      billCode,
      userSecretKey: secret,
      billpaymentStatus: "1"
    });

    const mode = String(Deno.env.get("TOYYIBPAY_MODE") || "sandbox").trim().toLowerCase();
    const base = mode === "live" ? "https://toyyibpay.com" : "https://dev.toyyibpay.com";

    const verifyResponse = await fetch(
      base + "/index.php/api/getBillTransactions",
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: verifyForm
      }
    );

    if (!verifyResponse.ok) {
      return reply("Unable to verify provider transaction", 502);
    }

    const transactions = await verifyResponse.json();
    const expectedCents = Number(order.amount_cents);
    const callbackAmountCents = toCents(form.get("amount"));

    const transaction = Array.isArray(transactions)
      ? transactions.find((tx: any) => {
          const paid = String(tx.billpaymentStatus) === "1";
          const referenceMatches =
            String(tx.billExternalReferenceNo || "") === orderRef;

          const providerAmountCents = toCents(tx.billpaymentAmount);
          const feeCents = toCents(tx.transactionCharge);

          // Accept the order amount, or the order amount plus the
          // FPX fee reported by ToyyibPay. This works for RM10, RM20,
          // RM250, and other order values without hard-coding a price.
          const allowedAmounts = new Set<number>([expectedCents]);

          if (feeCents !== null && feeCents > 0) {
            allowedAmounts.add(expectedCents + feeCents);
          }

          const providerAmountMatches =
            providerAmountCents !== null &&
            allowedAmounts.has(providerAmountCents);

          // Some ToyyibPay callback payloads include the customer-paid
          // amount; when present, validate it against the same allowed values.
          const callbackAmountMatches =
            callbackAmountCents === null ||
            allowedAmounts.has(callbackAmountCents);

          return (
            paid &&
            referenceMatches &&
            providerAmountMatches &&
            callbackAmountMatches
          );
        })
      : null;

    if (!transaction) {
      console.error("ToyyibPay transaction verification mismatch:", {
        orderId: order.id,
        purpose: order.purpose,
        transactionCount: Array.isArray(transactions) ? transactions.length : 0,
        expectedCents,
        callbackAmountCents,
        transactions: Array.isArray(transactions)
          ? transactions.slice(0, 5).map((tx: any) => ({
              paid: String(tx.billpaymentStatus) === "1",
              amount: tx.billpaymentAmount,
              fee: tx.transactionCharge,
              referenceMatches:
                String(tx.billExternalReferenceNo || "") === orderRef
            }))
          : "Unexpected provider response"
      });

      return reply("Transaction could not be verified", 409);
    }

    // Do not process a previously completed order a second time.
    if (order.status === "paid") {
      return reply("Payment already processed");
    }

    const now = new Date();
    const paidAt = now.toISOString();

    // Verified payment immediately publishes the vacancy for seven days.
    if (order.purpose === "job_ad") {
      if (!order.job_id) return reply("Job payment is missing its job reference", 409);

      const { data: job, error: jobReadError } = await supabase
        .from("shiftpay_jobs")
        .select("id,status,employer_id")
        .eq("id", order.job_id)
        .eq("employer_id", order.user_id)
        .maybeSingle();

      if (jobReadError || !job) return reply("Vacancy not found for this payment", 404);
      if (job.status === "rejected") return reply("This vacancy was rejected and cannot be published automatically", 409);

      const { error } = await supabase
        .from("shiftpay_jobs")
        .update({
          payment_status: "paid",
          payment_provider: "toyyibpay",
          payment_order_id: order.id,
          paid_at: paidAt,
          status: "published",
          expires_at: new Date(now.getTime() + 7 * 86400000).toISOString()
        })
        .eq("id", order.job_id)
        .eq("employer_id", order.user_id);

      if (error) throw error;
    }

    // Activate or extend Premium only for Premium orders.
    if (
      order.purpose === "premium_monthly" ||
      order.purpose === "premium_yearly"
    ) {
      const { data: current, error: currentError } = await supabase
        .from("subscriptions")
        .select("status,expires_at")
        .eq("user_id", order.user_id)
        .maybeSingle();

      if (currentError) throw currentError;

      const oldExpiry =
        current?.status === "active" && current.expires_at
          ? new Date(current.expires_at).getTime()
          : 0;

      const start = Math.max(
        Date.now(),
        Number.isFinite(oldExpiry) ? oldExpiry : 0
      );
      const days = order.purpose === "premium_yearly" ? 365 : 30;
      const expiry = new Date(start + days * 86400000).toISOString();

      const { error } = await supabase.from("subscriptions").upsert(
        {
          user_id: order.user_id,
          status: "active",
          started_at: paidAt,
          expires_at: expiry,
          updated_at: paidAt
        },
        { onConflict: "user_id" }
      );

      if (error) throw error;
    }

    const { error: paidError } = await supabase
      .from("shiftpay_payment_orders")
      .update({
        status: "paid",
        paid_at: paidAt,
        updated_at: paidAt
      })
      .eq("id", order.id)
      .in("status", ["pending", "failed"]);

    if (paidError) throw paidError;

    const { error: revenueError } = await supabase
      .from("shiftpay_revenue_events")
      .upsert({
        provider: "toyyibpay",
        provider_event_id: "toyyibpay-order:" + order.id,
        purpose: order.purpose,
        user_id: order.user_id,
        payment_order_id: order.id,
        amount_cents: expectedCents,
        currency: order.currency,
        paid_at: paidAt,
        metadata: { bill_code: billCode, reference: orderRef }
      }, { onConflict: "provider_event_id", ignoreDuplicates: true });

    if (revenueError) throw revenueError;

    return reply("Payment verified");
  } catch (error) {
    console.error("toyyibpay-callback:", error);
    return reply("Callback processing failed", 500);
  }
});
