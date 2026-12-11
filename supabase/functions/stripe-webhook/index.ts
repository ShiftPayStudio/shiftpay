import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import Stripe from "npm:stripe@17.7.0";

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });

  const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
  const webhookSecret = Deno.env.get("STRIPE_WEBHOOK_SECRET");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!stripeKey || !webhookSecret || !supabaseUrl || !serviceKey) {
    return new Response("Stripe payment service is not configured", { status: 503 });
  }

  try {
    const signature = req.headers.get("stripe-signature");
    if (!signature) return new Response("Missing Stripe signature", { status: 400 });
    const rawBody = await req.text();
    const stripe = new Stripe(stripeKey);
    const event = await stripe.webhooks.constructEventAsync(
      rawBody, signature, webhookSecret, undefined, Stripe.createSubtleCryptoProvider()
    );

    const supabase = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false }
    });

    const activatePremium = async (userId: string, subscription: Stripe.Subscription) => {
      const expiry = new Date(subscription.current_period_end * 1000).toISOString();
      const state = subscription.status === "active" || subscription.status === "trialing"
        ? "active" : "inactive";
      const { data: existing, error: readError } = await supabase.from("subscriptions")
        .select("started_at").eq("user_id", userId).maybeSingle();
      if (readError) throw readError;
      const { error } = await supabase.from("subscriptions").upsert({
        user_id: userId,
        status: state,
        started_at: existing?.started_at || new Date().toISOString(),
        expires_at: expiry,
        updated_at: new Date().toISOString()
      }, { onConflict: "user_id" });
      if (error) throw error;
    };

    if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
      const session = event.data.object as Stripe.Checkout.Session;
      const orderId = session.metadata?.order_id || session.client_reference_id;
      if (!orderId) return new Response("Missing payment order reference", { status: 400 });

      const { data: order, error } = await supabase.from("shiftpay_payment_orders")
        .select("*").eq("id", orderId).eq("provider", "stripe").maybeSingle();
      if (error || !order) return new Response("Payment order not found", { status: 404 });
      if (order.status === "paid") return new Response(JSON.stringify({ received: true, duplicate: true }), {
        headers: { "Content-Type": "application/json" }
      });
      if (session.metadata?.user_id && session.metadata.user_id !== order.user_id) {
        return new Response("Payment user mismatch", { status: 400 });
      }
      if (session.metadata?.purpose && session.metadata.purpose !== order.purpose) {
        return new Response("Payment purpose mismatch", { status: 400 });
      }

      if (order.purpose === "job_ad") {
        if (session.payment_status !== "paid") {
          return new Response(JSON.stringify({ received: true, pending: true }), {
            headers: { "Content-Type": "application/json" }
          });
        }
        if (Number(session.amount_total) !== Number(order.amount_cents) ||
            String(session.currency || "").toUpperCase() !== String(order.currency).toUpperCase()) {
          return new Response("Payment amount or currency mismatch", { status: 400 });
        }
        if (!order.job_id) return new Response("Job payment has no vacancy reference", { status: 400 });

        const { data: job, error: jobReadError } = await supabase.from("shiftpay_jobs")
          .select("id,status,employer_id").eq("id", order.job_id).maybeSingle();
        if (jobReadError || !job || job.employer_id !== order.user_id) {
          return new Response("Vacancy ownership mismatch", { status: 400 });
        }
        if (job.status === "rejected") {
          return new Response("This vacancy was rejected and cannot be published automatically", { status: 409 });
        }
        const paidAt = new Date().toISOString();
        const { error: jobError } = await supabase.from("shiftpay_jobs").update({
          payment_status: "paid",
          payment_provider: "stripe",
          payment_order_id: order.id,
          paid_at: paidAt,
          status: "published",
          expires_at: new Date(Date.now() + 7 * 86400000).toISOString()
        }).eq("id", order.job_id).eq("employer_id", order.user_id);
        if (jobError) throw jobError;
      } else {
        if (session.mode !== "subscription" ||
            (session.payment_status !== "paid" && session.payment_status !== "no_payment_required") ||
            !session.subscription) {
          return new Response("Premium subscription payment is not complete", { status: 400 });
        }
        const subscription = await stripe.subscriptions.retrieve(
          String(session.subscription),
          { expand: ["items.data.price"] }
        );
        if (subscription.metadata?.user_id !== order.user_id ||
            subscription.metadata?.purpose !== order.purpose) {
          return new Response("Stripe subscription metadata mismatch", { status: 400 });
        }
        const subscriptionPrice = subscription.items.data[0]?.price;
        const expectedInterval = order.purpose === "premium_yearly" ? "year" : "month";
        if (
          !subscriptionPrice ||
          typeof subscriptionPrice === "string" ||
          Number(subscriptionPrice.unit_amount) !== Number(order.amount_cents) ||
          String(subscriptionPrice.currency || "").toUpperCase() !== String(order.currency || "").toUpperCase() ||
          subscriptionPrice.recurring?.interval !== expectedInterval
        ) {
          console.error("Stripe subscription price mismatch:", {
            orderId: order.id,
            expectedAmountCents: order.amount_cents,
            expectedCurrency: order.currency,
            expectedInterval,
            actualAmountCents: typeof subscriptionPrice === "string" ? null : subscriptionPrice?.unit_amount,
            actualCurrency: typeof subscriptionPrice === "string" ? null : subscriptionPrice?.currency,
            actualInterval: typeof subscriptionPrice === "string" ? null : subscriptionPrice?.recurring?.interval
          });
          return new Response("Stripe subscription price does not match the ShiftPay order", { status: 400 });
        }
        await activatePremium(order.user_id, subscription);
      }

      const { error: paidError } = await supabase.from("shiftpay_payment_orders").update({
        status: "paid",
        paid_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        provider_checkout_id: session.id
      }).eq("id", order.id).in("status", ["pending", "failed"]);
      if (paidError) throw paidError;

      if (order.purpose === "job_ad") {
        const { error: revenueError } = await supabase
          .from("shiftpay_revenue_events")
          .upsert({
            provider: "stripe",
            provider_event_id: "stripe-checkout:" + session.id,
            purpose: order.purpose,
            user_id: order.user_id,
            payment_order_id: order.id,
            amount_cents: Number(session.amount_total),
            currency: String(session.currency || order.currency).toUpperCase(),
            paid_at: new Date().toISOString(),
            metadata: { checkout_session_id: session.id, payment_intent: session.payment_intent || null }
          }, { onConflict: "provider_event_id", ignoreDuplicates: true });
        if (revenueError) throw revenueError;
      }
    }

    if (event.type === "invoice.paid") {
      const invoice = event.data.object as Stripe.Invoice;
      const subId = typeof invoice.subscription === "string"
        ? invoice.subscription : invoice.subscription?.id;
      if (subId) {
        const subscription = await stripe.subscriptions.retrieve(subId);
        const userId = subscription.metadata?.user_id;
        const purpose = subscription.metadata?.purpose;
        if (userId) await activatePremium(userId, subscription);

        if (userId && (purpose === "premium_monthly" || purpose === "premium_yearly") &&
            Number(invoice.amount_paid) > 0) {
          const { error: revenueError } = await supabase
            .from("shiftpay_revenue_events")
            .upsert({
              provider: "stripe",
              provider_event_id: "stripe-invoice:" + invoice.id,
              purpose,
              user_id: userId,
              amount_cents: Number(invoice.amount_paid),
              currency: String(invoice.currency || "myr").toUpperCase(),
              paid_at: new Date(Number(invoice.created || Date.now() / 1000) * 1000).toISOString(),
              metadata: { invoice_id: invoice.id, billing_reason: invoice.billing_reason || null, subscription_id: subId }
            }, { onConflict: "provider_event_id", ignoreDuplicates: true });
          if (revenueError) throw revenueError;
        }
      }
    }

    if (event.type === "customer.subscription.updated" || event.type === "customer.subscription.deleted") {
      const subscription = event.data.object as Stripe.Subscription;
      const userId = subscription.metadata?.user_id;
      if (userId) await activatePremium(userId, subscription);
    }

    return new Response(JSON.stringify({ received: true }), {
      headers: { "Content-Type": "application/json" }
    });
  } catch (error) {
    console.error("stripe-webhook:", error);
    return new Response("Webhook signature or processing failed", { status: 400 });
  }
});
