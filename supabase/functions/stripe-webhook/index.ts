import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

function hex(bytes: Uint8Array) { return [...bytes].map(b => b.toString(16).padStart(2, "0")).join(""); }
function fromHex(value: string) {
  if (!/^[0-9a-f]{64}$/i.test(value)) return new Uint8Array();
  const out = new Uint8Array(value.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(value.slice(i * 2, i * 2 + 2), 16);
  return out;
}
function safeEqual(a: Uint8Array, b: Uint8Array) {
  if (a.length !== b.length || !a.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}
function idOf(value: any): string | null {
  if (typeof value === "string") return value;
  return value && typeof value.id === "string" ? value.id : null;
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  const secret = Deno.env.get("STRIPE_WEBHOOK_SECRET");
  const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  if (!secret || !stripeKey || !serviceKey || !supabaseUrl) return new Response("Webhook is not configured", { status: 503 });

  const signature = req.headers.get("Stripe-Signature") || "";
  const parts = signature.split(",").map(x => x.split("=", 2));
  const timestamp = parts.find(x => x[0] === "t")?.[1] || "";
  const signatures = parts.filter(x => x[0] === "v1").map(x => x[1] || "");
  const timestampNumber = Number(timestamp);
  if (!/^\d+$/.test(timestamp) || !signatures.length || !Number.isFinite(timestampNumber)
      || Math.abs(Date.now() / 1000 - timestampNumber) > 300) {
    return new Response("Invalid signature", { status: 400 });
  }

  const raw = await req.text();
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const digest = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(timestamp + "." + raw)));
  const expected = fromHex(hex(digest));
  if (!signatures.some(value => safeEqual(fromHex(value), expected))) return new Response("Invalid signature", { status: 400 });

  let event: any;
  try { event = JSON.parse(raw); } catch { return new Response("Invalid JSON", { status: 400 }); }
  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

  async function syncSubscription(subscriptionId: string, customerHint: string | null, userHint: string | null) {
    const response = await fetch("https://api.stripe.com/v1/subscriptions/" + encodeURIComponent(subscriptionId), {
      headers: { Authorization: "Bearer " + stripeKey },
      signal: AbortSignal.timeout(20000),
    });
    const subscription = await response.json();
    if (!response.ok) throw new Error("Unable to retrieve the current Stripe subscription (" + response.status + ").");

    const customerId = idOf(subscription.customer) || customerHint;
    let userId = subscription.metadata?.supabase_user_id || userHint;
    if (!userId && customerId) {
      const lookup = await admin.from("subscriptions").select("user_id").eq("stripe_customer_id", customerId).maybeSingle();
      if (lookup.error) throw new Error("Unable to resolve subscription owner.");
      userId = lookup.data?.user_id || null;
    }
    if (!userId) {
      console.warn("MIZAN Stripe webhook: subscription has no linked MIZAN user", subscription.id);
      return false;
    }

    const priceId = subscription.items?.data?.[0]?.price?.id || null;
    const periodEnd = subscription.current_period_end ?? subscription.items?.data?.[0]?.current_period_end ?? null;
    const { error } = await admin.from("subscriptions").upsert({
      user_id: userId,
      stripe_customer_id: customerId,
      stripe_subscription_id: subscription.id,
      status: subscription.status,
      price_id: priceId,
      current_period_end: periodEnd ? new Date(periodEnd * 1000).toISOString() : null,
      cancel_at_period_end: Boolean(subscription.cancel_at_period_end),
      updated_at: new Date().toISOString(),
    }, { onConflict: "user_id" });
    if (error) throw new Error("Database update failed.");
    return true;
  }

  try {
    const object = event.data?.object || {};
    const customerHint = idOf(object.customer);
    let subscriptionId: string | null = null;
    let userHint: string | null = object.metadata?.supabase_user_id || object.client_reference_id || null;

    if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
      subscriptionId = idOf(object.subscription);
    } else if (event.type?.startsWith("customer.subscription.")) {
      subscriptionId = idOf(object.id);
    } else if (event.type === "invoice.paid" || event.type === "invoice.payment_failed") {
      subscriptionId = idOf(object.subscription) || idOf(object.parent?.subscription_details?.subscription);
    } else if (event.type === "charge.dispute.created" || event.type === "charge.refunded"
      || event.type === "radar.early_fraud_warning.created") {
      console.warn("MIZAN billing risk signal — manual review required", {
        eventId: event.id,
        type: event.type,
        objectId: object.id,
        paymentIntent: idOf(object.payment_intent),
        amount: Number(object.amount || 0),
        currency: object.currency || "",
      });
      return Response.json({ received: true, reviewRequired: true });
    } else {
      return Response.json({ received: true, ignored: true });
    }

    if (!subscriptionId) return Response.json({ received: true, ignored: true });
    const synced = await syncSubscription(subscriptionId, customerHint, userHint);
    return Response.json({ received: true, synced });
  } catch (error) {
    console.error("MIZAN Stripe webhook processing failed:", error instanceof Error ? error.message : "unknown error", event.id || "");
    return new Response("Webhook processing failed", { status: 500 });
  }
});
