import { createClient } from "npm:@supabase/supabase-js@2";
const corsHeaders = {"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS"};
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...corsHeaders,"Content-Type":"application/json"}});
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
  const companyKey = clean(job.company || job.companyName || job.hiringOrganization?.name);
  const titleKey = clean(job.title || job.jobTitle);
  const isEmployerPageTitle = companyKey && titleKey.includes(companyKey)
    && /\b(benefits|about us|company overview|life at|careers page|our culture)\b/.test(titleKey)
    && !/\b(specialist|manager|analyst|officer|director|assistant|lead|coordinator|partner|advisor|consultant|engineer)\b/.test(titleKey);
  if (isEmployerPageTitle) flags.push("Titre à vérifier — page de présentation employeur, pas un intitulé de poste clair");
  const explicitBankOrRiba = /\b(bank|banking|banque|riba)\b|interest[ -]based|interest[ -]bearing|conventional banking|conventional finance|pret[s]? a interet[s]?|credit[s]? a interet[s]?|consumer lending|mortgage lending|loan provider|\blender\b/;
  const knownConventionalBanks = /\b(barclays|hsbc|jpmorgan|deutsche bank|santander|bnpparibas|bnp paribas|societe generale|credit agricole|natwest|lloyds|citigroup|bank of america|wells fargo)\b/;
  const explicitRibaInDuties = /interest[ -]based|interest[ -]bearing|conventional banking|conventional finance|pret[s]? a interet[s]?|credit[s]? a interet[s]?|consumer lending|mortgage lending|loan provider|\blender\b/;
  if (explicitBankOrRiba.test(companyAndSector) || knownConventionalBanks.test(companyAndSector) || explicitRibaInDuties.test(allText)) {
    flags.push("BLOCAGE CHARTE — banque conventionnelle, prêt/crédit à intérêts ou riba détecté");
  }
  const hardChecks: Array<[string, RegExp]> = [
    ["alcool", /\b(alcohol|beer|wine|spirits|brewery|distillery|winery|diageo|pernod ricard|heineken|carlsberg|ab inbev|bacardi|brown forman|constellation brands|campari|castel|moet hennessy)\b|\b(alcool|biere|vin|spiritueux)\b/],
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
    ["Finance / fintech à examiner", /\b(finance|financial|fintech|credit|assurance|bank|banking|loan|lending|investment|crypto|cryptocurrency|payment processor|payments)\b|\b(visa|mastercard|paypal|stripe|mollie|airwallex|tide|bunq|gocardless|wise|revolut|klarna|adyen|worldpay|american express)\b/],
    ["Alcool à examiner", /\b(alcohol|beer|wine|spirits|brewery|distillery|winery|diageo|pernod ricard|heineken|carlsberg|ab inbev|bacardi|brown forman|constellation brands|campari|castel|moet hennessy|alcool|biere|vin|spiritueux)\b/],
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
      ? clean([job.jobTitle, job.title, job.companyName || job.company || job.hiringOrganization?.name].filter(Boolean).join(" "))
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
  const rawLocation = textValue(job.location || job.city);
  if (rawLocation) return rawLocation.slice(0, 160);
  const location = Array.isArray(job.jobLocation) ? job.jobLocation[0] : job.jobLocation;
  const address = location?.address || {};
  const locality = textValue(address.addressLocality);
  const region = textValue(address.addressRegion);
  const country = textValue(address.addressCountry);
  const parts = [locality, region].filter(Boolean);
  if (parts.length) return [...new Set(parts)].join(", ").slice(0, 160);
  if (job.jobLocationType === "TELECOMMUTE" || textValue(job.work_arrangement).toLowerCase() === "remote") return "Télétravail · France";
  return country ? country.slice(0, 160) : "France · localisation à confirmer";
}

function mapJob(job: any) {
  const identifier = job.identifier?.value || job.identifier || job["x-job-id"] || job.id || job.jobId;
  const title = textValue(job.title);
  const company = textValue(job.company || job.hiringOrganization?.name || job.hiringOrganization || job.companyName);
  const applicationUrl = textValue(job.source_url || job["x-apply-url"] || job.url || job.applyUrl || job.applicationUrl);
  if (!identifier || !title || !company || !applicationUrl) return null;

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(applicationUrl);
    if (parsedUrl.protocol !== "https:") return null;
  } catch {
    return null;
  }

  const contractMatch = title.match(/\b(CDI|CDD|stage|alternance|intérim|interim|freelance)\b/i);
  const contractLabel = textValue(job["x-job-type"] || job.employmentType || job.contract_type || job.contractLabel || contractMatch?.[0] || "");
  const industry = textValue(job.industry);
  const category = textValue(job.category || job.occupationalCategory);
  const datePosted = job.datePosted && !Number.isNaN(Date.parse(job.datePosted))
    ? new Date(job.datePosted).toISOString()
    : null;
  const remote = job.jobLocationType === "TELECOMMUTE" ||
    ["remote", "hybrid"].includes(textValue(job.work_arrangement || job["x-work-arrangement"]).toLowerCase());
  const experience = textValue(job["x-experience-level"] || job.experience_level).toLowerCase();
  const salary = textValue(job["x-salary-range"] || job.salary_range) || "Non communiqué";

  return {
    employer_id: null,
    company_name: company.slice(0, 240),
    title: title.slice(0, 240),
    // The YubHub CC BY 4.0 licence covers its data, not the employer's original advert text.
    // Keep only our own notice and send candidates/moderators to the employer's source page.
    description: "Annonce externe importée. Consultez la fiche de l’employeur pour le descriptif complet des missions.",
    city: cityLabel(job),
    contract_type: contractType([contractLabel, title].filter(Boolean).join(" ")),
    contract_label: (contractLabel || "Non renseigné").slice(0, 120),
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


const supabaseAdmin=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}});
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:corsHeaders});
 if(req.method!=="POST")return json({error:"Méthode non autorisée."},405);
 try{
  const payload=await req.json();
  const token=String(payload?.token||"");
  const {data:authorized,error:authorizationError}=await supabaseAdmin.rpc("validate_mizan_import_token",{p_token:token});
  if(authorizationError||authorized!==true)return json({error:"Accès refusé."},401);
  const page = Math.max(1, Math.min(4, Number(payload?.page) || Math.floor(new Date().getUTCHours() / 6) + 1));
  const allTerms = ["technicien support informatique", "technicien helpdesk", "technicien de proximite", "support utilisateurs", "technicien support N1", "technicien support N2", "femme de menage", "aide menagere", "agent de proprete", "employe de menage", "nettoyage bureaux", "agent de nettoyage", "technicien", "support", "assistant", "logistique", "manutentionnaire", "preparateur de commandes", "maintenance", "employe polyvalent", "aide a domicile", "gestionnaire", "ingenieur", "commercial", "comptable", "developpeur", "marketing", "alternance", "stage", "stage informatique", "stage comptabilite", "stage marketing", "stage ressources humaines", "stage logistique", "alternance informatique", "alternance comptabilite", "alternance ressources humaines", "alternance maintenance", "internship", "apprenticeship", "chauffeur livreur", "agent de securite", "cuisinier", "serveur", "ouvrier du batiment", "vente", "manager"];
  const batchIndex = (page - 1) % 4;
  const batchSize = Math.ceil(allTerms.length / 4);
  const terms = allTerms.slice(batchIndex * batchSize, (batchIndex + 1) * batchSize);
  const results: any[] = [];
  for (let offset = 0; offset < terms.length; offset += 2) {
    const batch = await Promise.all(terms.slice(offset, offset + 2).map(async (term) => {
    const url = new URL("https://api.yubhub.co/search");
    url.searchParams.set("q", term);
    url.searchParams.set("country", "FR");
    url.searchParams.set("perPage", "30");
    url.searchParams.set("page", "1");
    url.searchParams.set("sort", "newest");
    try {
      const response = await fetch(url, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(18000) });
      if (!response.ok) return { term, status: response.status, jobs: [] };
      const payload = await response.json();
      const list = Array.isArray(payload?.jobs) ? payload.jobs
        : Array.isArray(payload?.data?.jobs) ? payload.data.jobs
        : Array.isArray(payload?.results) ? payload.results
        : Array.isArray(payload?.data) ? payload.data
        : Array.isArray(payload?.items) ? payload.items : [];
      return { term, status: response.status, jobs: list };
    } catch (error) {
      return { term, status: 0, jobs: [], error: error instanceof Error ? error.message : "Erreur réseau" };
    }
    }));
    results.push(...batch);
    if (offset + 2 < terms.length) await new Promise(resolve => setTimeout(resolve, 1200));
  }

  const all = results.flatMap(result => result.jobs);
  const unique = new Map<string, any>();
  for (const job of all) {
    const key = String(job.identifier?.value || job.identifier || job["x-job-id"] || job.id || job.jobId || job.url || job["x-apply-url"] || "");
    if (key) unique.set(key, job);
  }
  const sourceJobs = [...unique.values()];
  if (!sourceJobs.length) {
    const statuses = results.map(r => ({ term: r.term, status: r.status, error: r.error || null }));
    return json({ error: "Aucune annonce renvoyée par la recherche YubHub.", statuses, hint: "Le format de réponse ou le filtre pays doit être vérifié avant de relancer." }, 502);
  }

  const rows = sourceJobs.map(mapJob).filter(Boolean);
  if (!rows.length) return json({ source: "YubHub", received: sourceJobs.length, prepared: 0, inserted: 0, termCounts: results.map(r => ({ term: r.term, count: r.jobs.length, status: r.status })), sampleKeys: Object.keys(sourceJobs[0] || {}), message: "Aucune annonce exploitable après normalisation." });

  const fingerprintPart = (value: unknown) => textValue(value).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const fingerprint = (row: any) => {
    const title = fingerprintPart(row.title).replace(/\b(h\s*\/?\s*f(?:\s*\/?\s*x)?|cdi|cdd|35h|temps plein|temps partiel|en extra)\b/g, " ").replace(/\s+/g, " ").trim();
    const company = fingerprintPart(row.company_name);
    const city = row.remote_possible ? "remote" : fingerprintPart(String(row.city || "").split(",")[0]);
    return [title, company, city].join("|");
  };
  const { data: existingJobs, error: existingError } = await supabaseAdmin.from("jobs")
    .select("title,company_name,city,remote_possible")
    .eq("source_name", "YubHub");
  if (existingError) return json({ error: "Impossible de vérifier les doublons YubHub.", detail: existingError.message }, 500);
  const seen = new Set((existingJobs || []).map((row: any) => fingerprint(row)));
  const dedupedRows: any[] = [];
  let duplicatesSkipped = 0;
  for (const row of rows) {
    const key = fingerprint(row);
    if (seen.has(key)) { duplicatesSkipped++; continue; }
    seen.add(key);
    dedupedRows.push(row);
  }

  let inserted: any[] = [];
  if (dedupedRows.length) {
    const { data, error } = await supabaseAdmin.from("jobs")
      .upsert(dedupedRows, { onConflict: "source_type,source_id", ignoreDuplicates: true }).select("id");
    if (error) return json({ error: "Échec de l'enregistrement des annonces YubHub.", detail: error.message }, 500);
    inserted = data || [];
  }

  const reviewedAt = new Date().toISOString();
  const bySource = new Map<string, any>(rows.map((row: any) => [row.source_id, row]));
  const sourceIds = rows.map((row: any) => row.source_id);
  const { data: reviewable, error: reviewFetchError } = await supabaseAdmin.from("jobs")
    .select("id,source_id")
    .eq("source_type", "partner")
    .eq("status", "pending")
    .eq("charter_status", "pending_review")
    .in("source_id", sourceIds);
  if (reviewFetchError) return json({ error: "Import effectué, mais impossible de récupérer les annonces à prévalider.", detail: reviewFetchError.message }, 500);

  let autoApproved = 0, rejected = 0, pendingReview = 0;
  const items = reviewable || [];
  for (let offset = 0; offset < items.length; offset += 20) {
    const batch = items.slice(offset, offset + 20);
    const outcomes = await Promise.all(batch.map(async (item: any) => {
      const row = bySource.get(item.source_id);
      if (!row) return { status: "skipped" };
      const { error: flagsUpdateError } = await supabaseAdmin.from("jobs")
        .update({ moderation_flags: row.moderation_flags })
        .eq("id", item.id);
      if (flagsUpdateError) return { status: "error", message: flagsUpdateError.message };
      const blocked = row.moderation_flags.some((flag: string) => flag.startsWith("BLOCAGE CHARTE"));
      const qualityReview = row.moderation_flags.some((flag: string) => flag.includes("page de présentation employeur"));
      if (qualityReview && !blocked) return { status: "pending" };
      const decision = blocked ? "rejected" : "approved";
      const note = blocked
        ? "Refus automatique : activité explicitement exclue détectée dans les métadonnées YubHub. Contrôle automatisé MIZAN, contestable auprès de la modération."
        : "Prévalidation automatique sur les métadonnées YubHub : aucun signal exclu ou ambigu détecté. La description complète doit être vérifiée chez l'employeur ; cette prévalidation n'est pas une certification religieuse.";
      const { error: reviewError } = await supabaseAdmin.rpc("review_mizan_imported_job", {
        p_job_id: item.id,
        p_decision: decision,
        p_note: note
      });
      if (reviewError) return { status: "error", message: reviewError.message };
      return { status: decision };
    }));
    const failed = outcomes.find((outcome: any) => outcome.status === "error");
    if (failed) return json({ error: "Import effectué, mais une décision automatique a échoué.", detail: failed.message }, 500);
    autoApproved += outcomes.filter((outcome: any) => outcome.status === "approved").length;
    rejected += outcomes.filter((outcome: any) => outcome.status === "rejected").length;
    pendingReview += outcomes.filter((outcome: any) => outcome.status === "pending").length;
  }

  return json({
    source: "YubHub",
    queries: terms.length,
    page,
    termCounts: results.map(r => ({ term: r.term, count: r.jobs.length, status: r.status })),
    received: all.length,
    unique: sourceJobs.length,
    prepared: dedupedRows.length,
    duplicatesSkipped,
    inserted: inserted?.length || 0,
    autoApproved,
    rejected,
    pendingReview,
    partialFailures: results.filter(r => r.status !== 200).map(r => ({ term: r.term, status: r.status, error: r.error || null })),
    attribution: "Data by YubHub (https://yubhub.co)",
    message: "Recherche élargie par mots-clés. Les offres sans signal sont prévalidées, les activités exclues bloquées et les cas ambigus mis en attente. La description complète doit être vérifiée chez l'employeur."
  });
 }catch(error){return json({error:error instanceof Error?error.message:"Erreur inattendue."},500);}
});
