import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import Stripe from "npm:stripe@17.7.0";

const VERSION = "shiftpay-create-payment-2026-12-12-v15";
const cors = {
  "Access-Control-Allow-Origin": "https://shiftpaystudio.github.io",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Expose-Headers": "x-shiftpay-function-version",
  "Content-Type": "application/json",
  "X-ShiftPay-Function-Version": VERSION
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: cors });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  let admin: any = null;
  let orderId: string | null = null;

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!supabaseUrl || !anonKey || !serviceKey) {
      throw new Error("Supabase payment service is not configured.");
    }

    const authorization = req.headers.get("Authorization") || "";
    const token = authorization.replace(/^Bearer\s+/i, "").trim();
    if (!token) return json({ error: "Sign in is required." }, 401);

    const authClient = createClient(supabaseUrl, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false }
    });
    const { data: authData, error: authError } = await authClient.auth.getUser(token);
    const user = authData?.user;

    if (authError || !user) {
      console.error("create-payment authentication failed:", authError?.message || "No user");
      return json({ error: "Your session is invalid. Sign out and sign in again." }, 401);
    }

    let body: any;
    try {
      body = await req.json();
    } catch {
      return json({ error: "Invalid payment request body." }, 400);
    }

    const purpose = String(body?.purpose || "").trim();
    const countryCode = String(body?.countryCode || "").trim().toUpperCase();
    const jobId = body?.jobId ? String(body.jobId).trim() : null;

    if (!/^[A-Z]{2}$/.test(countryCode)) {
      return json({ error: "A valid two-letter payment country code is required." }, 400);
    }

    const provider = countryCode === "MY" ? "toyyibpay" : "stripe";
    const plans: Record<string, { cents: number; currency: string; name: string; billName: string }> = {
      premium_monthly: {
        cents: 2000, currency: "MYR",
        name: "ShiftPay Premium Monthly", billName: "ShiftPay Premium Month"
      },
      premium_yearly: {
        cents: 25000, currency: "MYR",
        name: "ShiftPay Premium Yearly", billName: "ShiftPay Premium Year"
      },
      job_ad: {
        cents: 1000, currency: "MYR",
        name: "ShiftPay Job Advertisement (7 days)", billName: "ShiftPay Job Ad RM10 (RM9 + RM1 fee)"
      }
    };

    const plan = plans[purpose];
    if (!plan) return json({ error: "Unsupported payment purpose." }, 400);
    if ((purpose === "job_ad") !== Boolean(jobId)) {
      return json({ error: "A valid job ID is required only for job advertisements." }, 400);
    }

    const toyyibSecret = Deno.env.get("TOYYIBPAY_USER_SECRET_KEY");
    const toyyibCategory = Deno.env.get("TOYYIBPAY_CATEGORY_CODE");
    const toyyibMode = String(Deno.env.get("TOYYIBPAY_MODE") || "sandbox").trim().toLowerCase();
    if (provider === "toyyibpay" && !["sandbox", "live"].includes(toyyibMode)) {
      throw new Error("TOYYIBPAY_MODE must be set to sandbox or live.");
    }
    const toyyibBase = toyyibMode === "live" ? "https://toyyibpay.com" : "https://dev.toyyibpay.com";
    const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
    const stripePrice = purpose === "premium_monthly"
      ? Deno.env.get("STRIPE_PRICE_PREMIUM_MONTHLY")
      : purpose === "premium_yearly"
        ? Deno.env.get("STRIPE_PRICE_PREMIUM_YEARLY")
        : null;

    if (provider === "toyyibpay" && (!toyyibSecret || !toyyibCategory)) {
      throw new Error("toyyibPay credentials are not configured.");
    }
    if (provider === "stripe" && !stripeKey) {
      throw new Error("Stripe is not configured.");
    }
    if (provider === "stripe" && purpose !== "job_ad" && !stripePrice) {
      throw new Error("The Stripe Premium subscription Price ID is missing.");
    }

    admin = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false }
    });

    // Verify the exact vacancy against the authenticated Supabase user.
    if (jobId) {
      // Use the service-role client for this ownership lookup. The caller's
      // RLS policy may intentionally block employer reads; ownership is still
      // enforced below against the authenticated user's verified UUID.
      const { data: job, error: lookupError } = await admin
        .from("shiftpay_jobs")
        .select("id, employer_id, payment_status, status, expires_at")
        .eq("id", jobId)
        .maybeSingle();

      if (lookupError) {
        console.error("create-payment database lookup error:", {
          jobId,
          authenticatedUserId: user.id,
          code: lookupError.code,
          message: lookupError.message,
          details: lookupError.details,
          hint: lookupError.hint
        });
        const diagnostic = [lookupError.code, lookupError.message].filter(Boolean).join(": ");
        return json({
          error: "Database could not verify this vacancy" + (diagnostic ? " (" + diagnostic + ")" : "") + "."
        }, 500);
      }

      if (!job) {
        console.error("create-payment vacancy not found:", {
          jobId,
          authenticatedUserId: user.id,
          version: VERSION
        });
        return json({ error: "This vacancy ID was not found in the connected ShiftPay database. Refresh My job posts and try again." }, 404);
      }

      const ownerId = String(job.employer_id || "").trim().toLowerCase();
      const userId = String(user.id || "").trim().toLowerCase();

      if (!ownerId || ownerId !== userId) {
        console.error("create-payment owner mismatch:", {
          jobId,
          authenticatedUserId: user.id,
          jobOwnerId: job.employer_id,
          version: VERSION
        });
        return json({ error: "The signed-in account is different from the account that created this vacancy. Sign out and use the original account." }, 403);
      }

      if (job.status === "rejected") {
        return json({ error: "This vacancy was rejected and cannot be paid or published." }, 409);
      }

      const isExpiredPaidListing = job.payment_status === "paid" &&
        (job.status === "expired" || (job.expires_at && Date.parse(job.expires_at) <= Date.now()));
      if (job.payment_status === "paid" && !isExpiredPaidListing) {
        return json({ error: "This vacancy is already paid and still active." }, 409);
      }
    }

    const reference = crypto.randomUUID();
    const { data: order, error: orderError } = await admin
      .from("shiftpay_payment_orders")
      .insert({
        user_id: user.id,
        purpose,
        provider,
        amount_cents: plan.cents,
        currency: plan.currency,
        external_reference: reference,
        job_id: jobId,
        metadata: { country_code: countryCode }
      })
      .select("id")
      .single();

    if (orderError || !order) {
      throw orderError || new Error("Unable to create payment order.");
    }
    orderId = order.id;

    const siteUrl = (Deno.env.get("SHIFT_PAY_SITE_URL") || "https://shiftpaystudio.github.io/shiftpay").replace(/\/$/, "");
    let checkoutUrl = "";

    if (provider === "toyyibpay") {
      const form = new URLSearchParams({
        userSecretKey: toyyibSecret!,
        categoryCode: toyyibCategory!,
        billName: plan.billName,
        billDescription: purpose === "job_ad" ? "Job advertisement for 7 days" : "ShiftPay Premium access",
        billPriceSetting: "1",
        billPayorInfo: "0",
        billAmount: String(plan.cents),
        billReturnUrl: siteUrl + "/?payment=return",
        billCallbackUrl: supabaseUrl + "/functions/v1/toyyibpay-callback",
        billExternalReferenceNo: reference,
        billTo: String(user.user_metadata?.full_name || user.email || "ShiftPay Customer").slice(0, 100),
        billEmail: user.email || "",
        billPhone: String(user.phone || "").replace(/[^0-9]/g, "").slice(0, 20),
        billPaymentChannel: "0",
        billChargeToCustomer: "0",
        billExpiryDays: "1"
      });

      const response = await fetch(toyyibBase + "/index.php/api/createBill", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: form
      });
      const raw = await response.text();
      let result: any = null;
      try { result = JSON.parse(raw); } catch { /* provider may return plain text */ }

      const billCode = Array.isArray(result) ? result[0]?.BillCode : null;
      if (!response.ok || !billCode) {
        const providerMessage = result?.msg || result?.message || raw || "toyyibPay could not create the bill.";
        throw new Error("toyyibPay: " + String(providerMessage).slice(0, 300));
      }

      checkoutUrl = toyyibBase + "/" + encodeURIComponent(String(billCode));
      const { error: billUpdateError } = await admin
        .from("shiftpay_payment_orders")
        .update({
          provider_bill_code: String(billCode),
          updated_at: new Date().toISOString()
        })
        .eq("id", order.id);

      if (billUpdateError) throw billUpdateError;
    } else {
      const stripe = new Stripe(stripeKey!);
      const session = await stripe.checkout.sessions.create({
        mode: purpose === "job_ad" ? "payment" : "subscription",
        line_items: purpose === "job_ad"
          ? [{
              quantity: 1,
              price_data: {
                currency: "myr",
                unit_amount: plan.cents,
                product_data: {
                  name: plan.name,
                  description: "Career Hub listing for 7 days"
                }
              }
            }]
          : [{ price: stripePrice!, quantity: 1 }],
        customer_email: user.email || undefined,
        client_reference_id: order.id,
        metadata: { order_id: order.id, user_id: user.id, purpose },
        ...(purpose === "job_ad" ? {} : {
          subscription_data: {
            metadata: { order_id: order.id, user_id: user.id, purpose }
          }
        }),
        success_url: siteUrl + "/?payment=success&order=" + encodeURIComponent(order.id),
        cancel_url: siteUrl + "/?payment=cancel&order=" + encodeURIComponent(order.id)
      });

      if (!session.url) throw new Error("Stripe did not return a checkout URL.");
      checkoutUrl = session.url;

      const { error: stripeUpdateError } = await admin
        .from("shiftpay_payment_orders")
        .update({
          provider_checkout_id: session.id,
          updated_at: new Date().toISOString()
        })
        .eq("id", order.id);

      if (stripeUpdateError) throw stripeUpdateError;
    }

    if (jobId) {
      const { data: updatedJob, error: jobUpdateError } = await admin
        .from("shiftpay_jobs")
        .update({
          payment_status: "pending",
          payment_provider: provider,
          payment_order_id: order.id
        })
        .eq("id", jobId)
        .eq("employer_id", user.id)
        .select("id")
        .maybeSingle();

      if (jobUpdateError) throw jobUpdateError;
      if (!updatedJob) {
        throw new Error("Payment was created but the vacancy could not be linked to it. Contact ShiftPay support before paying again.");
      }
    }

    return json({ checkoutUrl, orderId: order.id, provider, providerMode: provider === "toyyibpay" ? toyyibMode : "live", functionVersion: VERSION });
  } catch (error) {
    if (admin && orderId) {
      await admin.from("shiftpay_payment_orders")
        .update({ status: "failed", updated_at: new Date().toISOString() })
        .eq("id", orderId)
        .eq("status", "pending");
    }
    const errorInfo = error && typeof error === "object"
      ? error as Record<string, unknown>
      : null;
    const errorMessage = error instanceof Error
      ? error.message
      : String(errorInfo?.message || errorInfo?.msg || errorInfo?.error_description || error || "Unknown payment setup error.");
    console.error("create-payment diagnostic:", {
      message: errorMessage,
      code: errorInfo?.code || null,
      details: errorInfo?.details || null,
      hint: errorInfo?.hint || null,
      name: errorInfo?.name || null,
      orderId,
      version: VERSION
    });
    return json({
      error: errorMessage,
      errorCode: errorInfo?.code || null,
      functionVersion: VERSION
    }, 400);
  }
});
