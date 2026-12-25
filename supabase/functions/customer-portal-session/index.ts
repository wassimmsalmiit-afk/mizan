import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const appUrl = (Deno.env.get("APP_URL") || "https://wassimmsalmiit-afk.github.io/mizan/").replace(/\/$/, "");
const cors = {
  "Access-Control-Allow-Origin": new URL(appUrl).origin,
  "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: cors });
function publishableKey() {
  const raw = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS");
  if (raw) { try { return JSON.parse(raw).default; } catch { /* use legacy key */ } }
  return Deno.env.get("SUPABASE_ANON_KEY") || "";
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Méthode non autorisée." }, 405);

  const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
  if (!stripeKey) return json({ error: "La gestion Premium n'est pas encore configurée." }, 503);
  const auth = req.headers.get("Authorization") || "";
  const token = auth.replace(/^Bearer\s+/i, "");
  if (!token) return json({ error: "Connectez-vous pour gérer votre abonnement." }, 401);

  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, publishableKey(), {
    global: { headers: { Authorization: auth } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: { user }, error: authError } = await supabase.auth.getUser(token);
  if (authError || !user) return json({ error: "Session invalide. Reconnectez-vous." }, 401);

  const { data: subscription, error } = await supabase.from("subscriptions")
    .select("stripe_customer_id").eq("user_id", user.id).maybeSingle();
  if (error) return json({ error: "Impossible de retrouver votre compte de facturation. Réessayez." }, 503);
  if (!subscription?.stripe_customer_id) return json({ error: "Aucun abonnement Stripe associé à ce compte." }, 409);

  const form = new URLSearchParams();
  form.set("customer", subscription.stripe_customer_id);
  form.set("return_url", appUrl + "/");
  const response = await fetch("https://api.stripe.com/v1/billing_portal/sessions", {
    method: "POST",
    headers: { Authorization: "Bearer " + stripeKey, "Content-Type": "application/x-www-form-urlencoded" },
    body: form,
    signal: AbortSignal.timeout(20000),
  });
  const result = await response.json();
  if (!response.ok || !result.url) {
    console.error("MIZAN Stripe portal error:", response.status, result?.error?.code || "unknown");
    return json({ error: "Impossible d'ouvrir la gestion de votre abonnement. Réessayez." }, 502);
  }
  return json({ url: result.url });
});
