import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { createHash, timingSafeEqual } from "node:crypto";
import { Buffer } from "node:buffer";

const reply = (body: string, status = 200) =>
  new Response(body, { status, headers: { "Content-Type": "text/plain" } });

const md5 = (value: string) => createHash("md5").update(value, "utf8").digest();

Deno.serve(async (req) => {
  if (req.method !== "POST") return reply("Method not allowed", 405);

  try {
    const secret = Deno.env.get("TOYYIBPAY_USER_SECRET_KEY");
    if (!secret) return reply("Payment provider is not configured", 503);

    const form = await req.formData();
    const status = String(form.get("status") || "");
    const orderRef = String(form.get("order_id") || "");
    const refno = String(form.get("refno") || "");
    const billCode = String(form.get("billcode") || "");
    const receivedHash = String(form.get("hash") || "");
    if (!orderRef || !billCode || !receivedHash) return reply("Missing callback fields", 400);

    const expected = md5(secret + status + orderRef + refno + "ok");
    const received = Buffer.from(receivedHash, "hex");
    if (received.length !== expected.length || !timingSafeEqual(received, expected)) {
      return reply("Invalid callback signature", 401);
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      { auth: { persistSession: false, autoRefreshToken: false } }
    );

    const { data: order, error } = await supabase.from("shiftpay_payment_orders")
      .select("*").eq("external_reference", orderRef).eq("provider", "toyyibpay").maybeSingle();
    if (error || !order || order.provider_bill_code !== billCode) return reply("Payment order not found", 404);

    if (status !== "1") {
      const nextStatus = status === "3" ? "failed" : "pending";
      await supabase.from("shiftpay_payment_orders")
        .update({ status: nextStatus, updated_at: new Date().toISOString() })
        .eq("id", order.id).eq("status", "pending");
      return reply("Callback received");
    }

    const verifyForm = new URLSearchParams({
      billCode,
      userSecretKey: secret,
      billpaymentStatus: "1"
    });
    const base = Deno.env.get("TOYYIBPAY_BASE_URL") || "https://dev.toyyibpay.com";
    const verifyResponse = await fetch(base.replace(/\/$/, "") + "/index.php/api/getBillTransactions", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: verifyForm
    });
    const transactions = await verifyResponse.json();
    if (!Array.isArray(transactions) || !transactions.some((tx: any) =>
      String(tx.billpaymentStatus) === "1" &&
      Math.round(Number(tx.billpaymentAmount) * 100) === Number(order.amount_cents)
    )) return reply("Transaction could not be verified", 409);

    if (order.status !== "paid") {
      const now = new Date();
      const { error: paidError } = await supabase.from("shiftpay_payment_orders")
        .update({ status: "paid", paid_at: now.toISOString(), updated_at: now.toISOString() })
        .eq("id", order.id).eq("status", "pending");
      if (paidError) throw paidError;

      if (order.purpose === "job_ad" && order.job_id) {
        const { error: jobError } = await supabase.from("shiftpay_jobs").update({
          payment_status: "paid",
          payment_provider: "toyyibpay",
          payment_order_id: order.id,
          paid_at: now.toISOString()
        }).eq("id", order.job_id).eq("employer_id", order.user_id);
        if (jobError) throw jobError;
      }

      if (order.purpose === "premium_monthly" || order.purpose === "premium_yearly") {
        const { data: current } = await supabase.from("subscriptions")
          .select("status,expires_at").eq("user_id", order.user_id).maybeSingle();
        const oldExpiry = current?.status === "active" && current.expires_at
          ? new Date(current.expires_at).getTime() : 0;
        const start = Math.max(Date.now(), Number.isFinite(oldExpiry) ? oldExpiry : 0);
        const days = order.purpose === "premium_yearly" ? 365 : 30;
        const expiry = new Date(start + days * 86400000).toISOString();
        const { error: subError } = await supabase.from("subscriptions").upsert({
          user_id: order.user_id,
          status: "active",
          started_at: new Date().toISOString(),
          expires_at: expiry
        }, { onConflict: "user_id" });
        if (subError) throw subError;
      }
    }

    return reply("Payment verified");
  } catch (error) {
    console.error("toyyibpay-callback:", error);
    return reply("Callback processing failed", 500);
  }
});
