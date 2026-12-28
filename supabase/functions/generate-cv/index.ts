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
  if (!apiKey) return json({ error: "Le service IA n'est pas encore configuré. Ajoutez OPENAI_API_KEY aux secrets Supabase." }, 503);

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
  const mode = ["create", "import", "tailor"].includes(body?.mode) ? body.mode : "tailor";
  const cv = body?.cv || {};
  const targetJob = String(body?.targetJob || "").slice(0, 300);
  const jobDescription = String(body?.jobDescription || "").slice(0, 7000);
  const sourceText = String(body?.sourceText || "").slice(0, 12000);
  const cvText = [
    "Nom : " + String(cv.name || "").slice(0, 120),
    "Poste recherché : " + String(cv.role || "").slice(0, 180),
    "Ville : " + String(cv.city || "").slice(0, 120),
    "E-mail : " + String(cv.email || "").slice(0, 180),
    "Téléphone : " + String(cv.phone || "").slice(0, 80),
    "Présentation : " + String(cv.summary || "").slice(0, 1800),
    "Expériences : " + String(cv.experience || "").slice(0, 5000),
    "Formation : " + String(cv.education || "").slice(0, 2500),
    "Compétences : " + String(cv.skills || "").slice(0, 1800),
  ].join("\n");
  if ((sourceText + cvText).replace(/\s/g, "").length < 30) {
    return json({ error: "Ajoutez quelques informations sur votre parcours ou importez un CV lisible avant de lancer l'IA." }, 400);
  }
  if (mode === "tailor" && !targetJob) return json({ error: "Indiquez le poste visé pour adapter votre CV." }, 400);
  if (mode === "import" && sourceText.length < 40) return json({ error: "Le texte du CV importé est trop court ou illisible. Essayez un PDF avec du texte sélectionnable." }, 400);

  const schema = {
    type: "object",
    properties: {
      name: { type: "string" },
      role: { type: "string" },
      city: { type: "string" },
      email: { type: "string" },
      phone: { type: "string" },
      summary: { type: "string" },
      experience: { type: "string" },
      education: { type: "string" },
      skills: { type: "string" },
      coverLetter: { type: "string" },
    },
    required: ["name", "role", "city", "email", "phone", "summary", "experience", "education", "skills", "coverLetter"],
    additionalProperties: false,
  };

  const modeInstruction = mode === "import"
    ? "MODE IMPORT : analyse le texte du CV fourni, récupère les informations exactes et range-les dans les bons champs. Corrige les fautes et améliore la lisibilité sans supprimer d'information importante. Si une donnée est absente ou illisible, laisse le champ vide."
    : mode === "create"
      ? "MODE CRÉATION : transforme uniquement les informations fournies par le candidat en un CV professionnel et clair. Tu peux améliorer la formulation et organiser les informations, mais tu ne dois inventer aucun employeur, diplôme, date, mission, compétence, chiffre ou résultat. Si le candidat n'a pas renseigné d'expérience, laisse ce champ vide et ne lui attribue pas d'expérience fictive."
      : "MODE ADAPTATION : adapte le CV à l'offre en mettant en avant et en réorganisant uniquement les expériences et compétences réellement présentes dans le parcours. Reprends les mots-clés pertinents de l'annonce seulement lorsqu'ils correspondent au profil. Ne supprime pas les informations importantes et n'invente rien.";

  const prompt = "Tu es un conseiller emploi francophone spécialisé dans les CV français. " + modeInstruction +
    " Respecte exactement les coordonnées personnelles fournies : ne les corrige pas et ne les complète pas. Garde un style professionnel, simple, naturel et lisible. Le CV doit être facile à parcourir par un recruteur et un logiciel ATS. Utilise des formulations concrètes, des puces courtes pour les expériences et une liste claire de compétences. Ne prétends jamais qu'une information est vérifiée si elle ne l'est pas. La lettre de motivation doit rester vide sauf en mode adaptation avec une offre identifiable. Retourne uniquement les champs du schéma JSON.\n\nINFORMATIONS DU CANDIDAT :\n" + cvText +
    (sourceText ? "\n\nTEXTE EXTRAIT DU CV IMPORTÉ :\n" + sourceText : "") +
    "\n\nPOSTE VISÉ :\n" + targetJob +
    "\n\nANNONCE :\n" + jobDescription;

  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: { Authorization: "Bearer " + apiKey, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: Deno.env.get("OPENAI_MODEL") || "gpt-6.2-sol",
      store: false,
      max_output_tokens: 3000,
      input: prompt,
      text: { format: { type: "json_schema", name: "mizan_cv_assistant", strict: true, schema } },
    }),
  });
  const result = await response.json();
  if (!response.ok) {
    console.error("MIZAN CV IA provider error:", response.status, result?.error?.code || "unknown");
    return json({ error: "Le service IA a rencontré une erreur. Vérifiez la clé API et le crédit disponible, puis réessayez." }, 502);
  }
  const output = (result.output || []).flatMap((item: any) => item.type === "message"
    ? (item.content || []).filter((c: any) => c.type === "output_text").map((c: any) => c.text) : []).join("\n");
  try { return json({ result: JSON.parse(output) }); }
  catch {
    console.error("MIZAN CV IA: invalid structured output");
    return json({ error: "La réponse IA n'a pas pu être interprétée. Réessayez." }, 502);
  }
});
