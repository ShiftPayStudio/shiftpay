import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import Stripe from "npm:stripe@17.7.0";

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });

  const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
  const webhookSecret = Deno.env.get("STRIPE_WEBHOOK_SECRET");
  if (!stripeKey || !webhookSecret) return new Response("Stripe is not configured", { status: 503 });

  try {
    const signature = req.headers.get("stripe-signature");
    if (!signature) return new Response("Missing Stripe signature", { status: 400 });
    const rawBody = await req.text();
    const stripe = new Stripe(stripeKey);
    const cryptoProvider = Stripe.createSubtleCryptoProvider();
    const event = await stripe.webhooks.constructEventAsync(
      rawBody, signature, webhookSecret, undefined, cryptoProvider
    );

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      { auth: { persistSession: false, autoRefreshToken: false } }
    );

    const markOrderPaid = async (orderId: string) => {
      const { data: order } = await supabase.from("shiftpay_payment_orders")
        .select("*").eq("id", orderId).maybeSingle();
      if (!order) return null;
      if (order.status !== "paid") {
        await supabase.from("shiftpay_payment_orders").update({
          status: "paid", paid_at: new Date().toISOString(), updated_at: new Date().toISOString()
        }).eq("id", order.id).eq("status", "pending");
      }
      return order;
    };

    const activatePremium = async (userId: string, subscription: Stripe.Subscription) => {
      const expiry = new Date(subscription.current_period_end * 1000).toISOString();
      const state = subscription.status === "active" || subscription.status === "trialing"
        ? "active" : "inactive";
      const { error } = await supabase.from("subscriptions").upsert({
        user_id: userId,
        status: state,
        started_at: new Date().toISOString(),
        expires_at: expiry
      }, { onConflict: "user_id" });
      if (error) throw error;
    };

    if (event.type === "checkout.session.completed") {
      const session = event.data.object as Stripe.Checkout.Session;
      const orderId = session.metadata?.order_id || session.client_reference_id;
      if (!orderId) return new Response("Missing payment order reference", { status: 400 });

      const { data: pendingOrder } = await supabase.from("shiftpay_payment_orders")
        .select("purpose").eq("id", orderId).maybeSingle();
      if (!pendingOrder) return new Response("Payment order not found", { status: 404 });
      if (pendingOrder.purpose === "job_ad" && session.payment_status !== "paid") {
        return new Response(JSON.stringify({ received: true, pending: true }), {
          headers: { "Content-Type": "application/json" }
        });
      }
      const order = await markOrderPaid(orderId);
      if (!order) return new Response("Payment order not found", { status: 404 });

      if (order.purpose === "job_ad" && session.payment_status === "paid" && order.job_id) {
        const { error } = await supabase.from("shiftpay_jobs").update({
          payment_status: "paid", payment_provider: "stripe",
          payment_order_id: order.id, paid_at: new Date().toISOString()
        }).eq("id", order.job_id).eq("employer_id", order.user_id);
        if (error) throw error;
      }

      if ((order.purpose === "premium_monthly" || order.purpose === "premium_yearly") &&
          session.mode === "subscription" && session.subscription) {
        const subscription = await stripe.subscriptions.retrieve(String(session.subscription));
        await activatePremium(order.user_id, subscription);
      }
    }

    if (event.type === "invoice.paid") {
      const invoice = event.data.object as Stripe.Invoice;
      const subId = typeof invoice.subscription === "string" ? invoice.subscription : invoice.subscription?.id;
      if (subId) {
        const subscription = await stripe.subscriptions.retrieve(subId);
        const userId = subscription.metadata?.user_id;
        if (userId) await activatePremium(userId, subscription);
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
