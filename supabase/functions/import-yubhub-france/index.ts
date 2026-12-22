import { withSupabase } from "npm:@supabase/server@^1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

function reviewFlags(job: any): string[] {
  const clean = (value: unknown) => String(value || "")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const companyAndSector = clean([
    job.companyName || job.company || job.hiringOrganization?.name,
    ...(Array.isArray(job.jobIndustry) ? job.jobIndustry : []),
    job.industry,
    job.occupationalCategory,
    job.category,
  ].filter(Boolean).join(" "));
  const allText = clean([
    job.jobTitle, job.title, job.jobExcerpt, job.jobDescription,
    job.skills, job.description,
  ].filter(Boolean).join(" "));

  const flags: string[] = [];
  // Les banques conventionnelles et les métiers de crédit/prêt sont exclus.
  const explicitBankOrRiba = /\b(banks?|banking|banques?|banquier|riba|credits?|loans?|lending|mortgages?|prets?|emprunts?|credit unions?)\b|courtier en (credits?|prets?)|consumer finance|consumer lending|mortgage lending|interest[ -]based|interest[ -]bearing|conventional banking|conventional finance/;
  const knownConventionalBanks = /\b(barclays|hsbc|jpmorgan|deutsche bank|santander|bnpparibas|bnp paribas|societe generale|credit agricole|natwest|lloyds|citigroup|bank of america|wells fargo|la banque postale|caisse d.epargne|banque populaire|credit mutuel|lcl|boursobank|fortuneo|bforbank|monabanq|hello bank)\b/;
  const bankingContext = clean([
    job.jobTitle, job.title, companyAndSector, job.industry, job.occupationalCategory, job.category,
  ].filter(Boolean).join(" "));
  if (explicitBankOrRiba.test(bankingContext) || knownConventionalBanks.test(bankingContext)) {
    flags.push("BLOCAGE CHARTE — banque, crédit, prêt à intérêts ou riba détecté");
  }
  const hardChecks: Array<[string, RegExp]> = [
    ["alcool", /\b(alcohol|beer|wine|spirits|brewery|distillery|winery)\b|\b(alcool|biere|vin|spiritueux)\b/],
    ["tabac / nicotine", /\b(tobacco|cigarette|vape|vaping|nicotine)\b|\b(tabac|vapoteuse)\b/],
    ["jeux d'argent", /\b(igaming|casino|gambling|betting|sportsbook|wager|lottery)\b|online gambling|online casino|gambling domain|pari[s]? sportifs|jeux d'argent/],
    ["armement", /\b(weapon|firearm|ammunition|arms manufacturer|military weapons)\b|\b(armement|armes|munitions)\b/],
    ["porc", /\b(pork|bacon|ham|pork products)\b|\b(porc)\b/],
    ["contenu adulte", /\b(porn|pornography|adult content|escort service)\b|\b(pornographie|contenu adulte)\b/],
  ];
  for (const [label, pattern] of hardChecks) {
    if (pattern.test(companyAndSector) || pattern.test(allText)) {
      flags.push("BLOCAGE CHARTE — activité exclue détectée : " + label);
    }
  }

  const checks: Array<[string, RegExp]> = [
    ["Finance / fintech à examiner", /\b(finance|financial|fintech|credit|credit|assurance)\b/],
    ["Alcool à examiner", /\b(alcohol|beer|wine|spirits|brewery|distillery|winery|beverages|boissons|alcool|biere|vin|spiritueux)\b/],
    ["Tabac / vapotage à examiner", /\b(tobacco|cigarette|vape|vaping|nicotine|tabac|vapoteuse)\b/],
    ["Jeux d'argent à examiner", /\b(casino|gambling|betting|sportsbook|wager|pari|paris sportifs|jeux d'argent)\b/],
    ["Armement / défense à examiner", /\b(weapon|firearm|ammunition|arms manufacturer|military weapons|defen[cs]e|armement|armes|munitions)\b/],
    ["Porc à examiner", /\b(pork|bacon|ham|pork products|porc|charcuterie)\b/],
    ["Contenu adulte à examiner", /\b(porn|pornography|adult content|escort service|pornographie|contenu adulte)\b/],
  ];
  const companyAndTitle = clean([
    job.jobTitle, job.title,
    job.companyName || job.company || job.hiringOrganization?.name,
    ...(Array.isArray(job.jobIndustry) ? job.jobIndustry : []),
    job.industry, job.occupationalCategory, job.category,
  ].filter(Boolean).join(" "));
  for (const [label, pattern] of checks) {
    const haystack = label.startsWith("Finance")
      ? companyAndTitle + " " + companyAndSector
      : label.startsWith("Armement")
        ? companyAndTitle
        : companyAndSector + " " + allText;
    if (pattern.test(haystack) && !flags.includes(label)) flags.push(label);
  }
  return flags;
}

function textValue(value: unknown): string {
  if (Array.isArray(value)) return value.map(textValue).filter(Boolean).join(" · ");
  if (value == null) return "";
  if (typeof value === "object") return "";
  return String(value).trim();
}

function contractType(label: string): string {
  const value = label.toLowerCase();
  if (/apprenticeship|apprentice|apprentissage|alternance|alternating|work.?study/.test(value)) return "Alternance";
  if (/internship|intern|stage/.test(value)) return "Stage";
  if (/part.?time|temps partiel/.test(value)) return "Temps partiel";
  if (/fixed.?term|temporary|cdd/.test(value)) return "CDD";
  if (/freelance|self.?employed|contractor/.test(value)) return "Freelance";
  // "FULL_TIME" is a work schedule, not proof of a permanent CDI.
  return "Autre";
}

function cityLabel(job: any): string {
  const location = Array.isArray(job.jobLocation) ? job.jobLocation[0] : job.jobLocation;
  const address = location?.address || {};
  const locality = textValue(address.addressLocality);
  const region = textValue(address.addressRegion);
  const country = textValue(address.addressCountry);
  const parts = [locality, region].filter(Boolean);
  if (parts.length) return [...new Set(parts)].join(", ").slice(0, 160);
  if (job.jobLocationType === "TELECOMMUTE") return "Télétravail · France";
  return country ? country.slice(0, 160) : "France · localisation à confirmer";
}

function mapJob(job: any) {
  const identifier = job.identifier?.value || job.identifier || job["x-job-id"];
  const title = textValue(job.title);
  const company = textValue(job.hiringOrganization?.name || job.hiringOrganization);
  const applicationUrl = textValue(job["x-apply-url"] || job.url);
  if (!identifier || !title || !company || !applicationUrl) return null;

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(applicationUrl);
    if (parsedUrl.protocol !== "https:") return null;
  } catch {
    return null;
  }

  const contractLabel = textValue(job["x-job-type"] || job.employmentType);
  const industry = textValue(job.industry);
  const category = textValue(job.occupationalCategory);
  const datePosted = job.datePosted && !Number.isNaN(Date.parse(job.datePosted))
    ? new Date(job.datePosted).toISOString()
    : null;
  const remote = job.jobLocationType === "TELECOMMUTE" ||
    ["remote", "hybrid"].includes(textValue(job["x-work-arrangement"]).toLowerCase());
  const experience = textValue(job["x-experience-level"]).toLowerCase();
  const salary = textValue(job["x-salary-range"]) || "Non communiqué";

  return {
    employer_id: null,
    company_name: company.slice(0, 240),
    title: title.slice(0, 240),
    // The YubHub CC BY 4.0 licence covers its data, not the employer's original advert text.
    // Keep only our own notice and send candidates/moderators to the employer's source page.
    description: "Annonce externe importée. Consultez la fiche de l’employeur pour le descriptif complet des missions.",
    city: cityLabel(job),
    contract_type: contractType([contractLabel, title].filter(Boolean).join(" ")),
    contract_label: contractLabel.slice(0, 120),
    salary_text: salary.slice(0, 120),
    activity_sector: (industry || category || "Activité à examiner").slice(0, 160),
    remote_possible: remote,
    entry_level: /entry|junior|graduate|intern/.test(experience),
    dress_code_policy: "",
    dress_code_status: "not_provided",
    status: "pending",
    source_type: "partner",
    source_name: "YubHub",
    source_id: "yubhub:" + String(identifier).slice(0, 180),
    source_url: parsedUrl.toString(),
    source_updated_at: datePosted,
    company_activity: industry || category || "",
    products_services: "",
    mission_details: "À examiner sur la fiche de poste publiée par l’employeur.",
    moderation_flags: [
      ...reviewFlags({ ...job, title, company, industry, category }),
      ...(!industry && !category ? ["Secteur d'activité non renseigné : vérification nécessaire"] : []),
    ],
    charter_status: "pending_review",
  };
}

const handler = withSupabase({ auth: "user" }, async (_req, ctx) => {
  const { data: moderator, error: moderatorError } = await ctx.supabase.rpc("is_mizan_moderator");
  if (moderatorError || moderator !== true) {
    return json({ error: "Import réservé à la modération MIZAN." }, 403);
  }

  const response = await fetch("https://feeds.yubhub.co/facet/country/france.json", {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(25000),
  });
  if (!response.ok) return json({ error: `YubHub a répondu HTTP ${response.status}.` }, 502);

  const payload = await response.json();
  if (!Array.isArray(payload?.jobs)) {
    return json({ error: "Flux YubHub invalide : tableau jobs absent." }, 502);
  }

  const rows = payload.jobs.map(mapJob).filter(Boolean);
  if (!rows.length) {
    return json({ source: "YubHub", received: payload.jobs.length, prepared: 0, inserted: 0, message: "Aucune annonce exploitable dans le flux France." });
  }

  const { data: inserted, error } = await ctx.supabaseAdmin
    .from("jobs")
    .upsert(rows, { onConflict: "source_type,source_id", ignoreDuplicates: true })
    .select("id");

  if (error) {
    return json({ error: "Échec de l'enregistrement des annonces YubHub.", detail: error.message }, 500);
  }

  const reviewedAt = new Date().toISOString();
  const blockedIds = rows.filter((row: any) => row.moderation_flags.some((flag: string) => flag.startsWith("BLOCAGE CHARTE"))).map((row: any) => row.source_id);
  const reviewIds = rows.filter((row: any) => row.moderation_flags.length > 0 && !row.moderation_flags.some((flag: string) => flag.startsWith("BLOCAGE CHARTE"))).map((row: any) => row.source_id);
  const approvedIds = rows.filter((row: any) => row.moderation_flags.length === 0).map((row: any) => row.source_id);

  let autoApproved = 0;
  let rejected = 0;
  if (blockedIds.length) {
    const { data, error: reviewError } = await ctx.supabaseAdmin.from("jobs")
      .update({ status: "rejected", charter_status: "rejected", charter_reviewed_at: reviewedAt,
        charter_review_note: "Refus automatique : mot-clé d'activité explicitement exclue détecté. Contrôle automatisé MIZAN, à corriger ou contester auprès de la modération." })
      .eq("source_type", "partner").eq("status", "pending").eq("charter_status", "pending_review")
      .in("source_id", blockedIds).select("id");
    if (reviewError) return json({ error: "Les annonces ont été importées, mais le blocage automatique a échoué.", detail: reviewError.message }, 500);
    rejected = data?.length || 0;
  }
  if (approvedIds.length) {
    const { data, error: reviewError } = await ctx.supabaseAdmin.from("jobs")
      .update({ status: "active", charter_status: "approved", charter_reviewed_at: reviewedAt,
        charter_review_note: "Prévalidation automatique MIZAN : aucun mot-clé exclu ni signal ambigu dans les champs fournis par YubHub. La source ne transmet pas le descriptif complet de l'employeur ; ce contrôle n'est pas une certification religieuse." })
      .eq("source_type", "partner").eq("status", "pending").eq("charter_status", "pending_review")
      .in("source_id", approvedIds).select("id");
    if (reviewError) return json({ error: "Les annonces ont été importées, mais la publication automatique a échoué.", detail: reviewError.message }, 500);
    autoApproved = data?.length || 0;
  }

  return json({
    source: "YubHub",
    feedCount: payload.jobs.length,
    received: payload.jobs.length,
    prepared: rows.length,
    inserted: inserted?.length || 0,
    autoApproved,
    rejected,
    pendingReview: reviewIds.length,
    attribution: "Data by YubHub (https://yubhub.co)",
    message: "Les offres sans signal sont publiées automatiquement ; les mots-clés exclus sont bloqués et les cas ambigus restent en attente.",
  });
});

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Méthode non autorisée." }, 405);
  try {
    const response = await handler(req);
    const headers = new Headers(response.headers);
    for (const [key, value] of Object.entries(corsHeaders)) headers.set(key, value);
    return new Response(response.body, { status: response.status, headers });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Erreur inattendue." }, 500);
  }
});
