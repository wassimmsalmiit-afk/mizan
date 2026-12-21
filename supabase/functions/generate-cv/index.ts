import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": new URL(Deno.env.get("APP_URL") || "https://wassimmsalmiit-afk.github.io/mizan/").origin,
  "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: cors });
function getPublishableKey() {
  const keys = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS");
  if (keys) { try { return JSON.parse(keys).default; } catch { /* use legacy key */ } }
  return Deno.env.get("SUPABASE_ANON_KEY") || "";
}
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Méthode non autorisée." }, 405);
  const apiKey = Deno.env.get("OPENAI_API_KEY");
  if (!apiKey) return json({ error: "Le service IA n'est pas encore configuré. La clé OpenAI doit être ajoutée aux secrets Supabase." }, 503);
  const auth = req.headers.get("Authorization") || "";
  const token = auth.replace(/^Bearer\s+/i, "");
  if (!token) return json({ error: "Connexion requise." }, 401);
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, getPublishableKey(), {
    global: { headers: { Authorization: auth } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: { user }, error: authError } = await supabase.auth.getUser(token);
  if (authError || !user) return json({ error: "Session invalide. Reconnectez-vous." }, 401);
  const { data: subscription, error: subscriptionError } = await supabase.from("subscriptions")
    .select("status,current_period_end").eq("user_id", user.id).maybeSingle();
  if (subscriptionError) return json({ error: "Impossible de vérifier votre abonnement. Réessayez." }, 503);
  const active = subscription && ["active", "trialing"].includes(subscription.status)
    && (!subscription.current_period_end || new Date(subscription.current_period_end).getTime() > Date.now());
  if (!active) return json({ error: "Le CV IA est réservé à MIZAN Premium (9,99 €/mois). Le CV classique reste gratuit." }, 402);
  let body: any;
  try { body = await req.json(); } catch { return json({ error: "Corps de requête invalide." }, 400); }
  const cv = body?.cv || {};
  const targetJob = String(body?.targetJob || "").slice(0, 300);
  const jobDescription = String(body?.jobDescription || "").slice(0, 7000);
  const cvText = [
    "Nom : " + String(cv.name || "").slice(0, 120),
    "Poste recherché : " + String(cv.role || "").slice(0, 180),
    "Ville : " + String(cv.city || "").slice(0, 120),
    "Présentation : " + String(cv.summary || "").slice(0, 1800),
    "Expériences : " + String(cv.experience || "").slice(0, 5000),
    "Formation : " + String(cv.education || "").slice(0, 2500),
    "Compétences : " + String(cv.skills || "").slice(0, 1800),
  ].join("\n");
  if (cvText.length < 60) return json({ error: "Renseignez au moins votre parcours ou vos compétences avant de lancer l'IA." }, 400);
  const schema = {
    type: "object",
    properties: {
      summary: { type: "string" },
      experience: { type: "string" },
      skills: { type: "string" },
      coverLetter: { type: "string" },
    },
    required: ["summary", "experience", "skills", "coverLetter"],
    additionalProperties: false,
  };
  const prompt = "Tu es un conseiller emploi francophone. Améliore le CV et rédige une lettre adaptée au poste. N'invente JAMAIS diplôme, employeur, date, compétence, chiffre, responsabilité ou résultat. Si une information manque, reste prudent et signale le manque dans le texte plutôt que de l'inventer. Conserve toutes les informations vérifiables. Utilise un français professionnel naturel, sans clichés. Retourne uniquement les champs demandés.\n\nPARCOURS CANDIDAT :\n" + cvText + "\n\nPOSTE CIBLÉ :\n" + targetJob + "\n\nANNONCE :\n" + jobDescription;
  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: { Authorization: "Bearer " + apiKey, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: Deno.env.get("OPENAI_MODEL") || "gpt-6.3-astra",
      store: false,
      max_output_tokens: 1800,
      input: prompt,
      text: { format: { type: "json_schema", name: "mizan_cv_adaptation", strict: true, schema } },
    }),
  });
  const result = await response.json();
  if (!response.ok) return json({ error: "Le service IA a rencontré une erreur. Réessayez plus tard." }, 502);
  const text = (result.output || []).flatMap((item: any) => item.type === "message" ? (item.content || []).filter((c: any) => c.type === "output_text").map((c: any) => c.text) : []).join("\n");
  try { return json({ result: JSON.parse(text) }); }
  catch { return json({ error: "La réponse IA n'a pas pu être interprétée. Réessayez." }, 502); }
});
