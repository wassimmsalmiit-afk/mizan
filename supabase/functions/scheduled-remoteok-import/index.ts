import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const supabaseAdmin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false, autoRefreshToken: false } });

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

function plainText(html: string): string {
  return String(html || "")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 20000);
}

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

function mapContract(job: any): string {
  const types = Array.isArray(job.jobTypeSlugs) ? job.jobTypeSlugs : [];
  if (types.includes("internship")) return "Stage";
  if (types.includes("part-time")) return "Temps partiel";
  if (types.includes("contract")) return "Autre";
  return "Autre";
}

function salaryLabel(job: any): string {
  const min = job.salaryMin;
  const max = job.salaryMax;
  if (min == null && max == null) return "Non communiqué";
  const currency = String(job.salaryCurrency || "").trim();
  const period = String(job.salaryPeriod || "").trim();
  const range = min != null && max != null ? `${min}–${max}` : String(min ?? max);
  return [range, currency, period].filter(Boolean).join(" ");
}

const handler = async (req: Request) => {
  const body = await req.json().catch(() => ({}));
  const { data: authorized, error: authError } = await supabaseAdmin.rpc("validate_mizan_import_token", { p_token: String(body?.token || "") });
  if (authError || authorized !== true) return json({ error: "Accès refusé." }, 401);

  const url = "https://remoteok.com/api";
  let response: Response;
  try {
    response = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(25000),
    });
  } catch (error) {
    throw error;
  }
  if (!response.ok) {
    await supabaseAdmin.rpc("release_jobicy_sync");
    return json({ error: `Jobicy a répondu HTTP ${response.status}.` }, 502);
  }
  const payload = await response.json();
  const jobs = Array.isArray(payload) ? payload.slice(1).filter((item: any) => item && item.id && item.position) : [];
  if (!Array.isArray(payload) || jobs.length === 0) return json({ source: "RemoteOK", received: 0, inserted: 0, message: "Flux RemoteOK vide ou indisponible." }, 502);

  const rows = jobs.flatMap((job: any) => {
    const title = String(job.position || "").trim();
    const company = String(job.company || "").trim();
    const sourceId = job.id == null ? "" : String(job.id);
    let sourceUrl = "";
    try {
      const parsed = new URL(String(job.url || job.apply_url || ""));
      if (parsed.protocol !== "https:" || !/(^|\.)remoteok\.com$/i.test(parsed.hostname)) return [];
      sourceUrl = parsed.toString();
    } catch { return []; }
    const location = String(job.location || "").trim();
    const locationKey = location.toLowerCase();
    if (!/(france|europe|emea|worldwide|anywhere|global|european union|eu only|remote - eu)/.test(locationKey)) return [];
    if (!title || !company || !sourceId) return [];

    const description = plainText(job.description || title);
    const tags = Array.isArray(job.tags) ? job.tags : [];
    const contractLabel = tags.join(" · ");
    const contractKey = contractLabel.normalize("NFD").replace(/[\\u0300-\\u036f]/g, "").toLowerCase();
    const contractType = /intern|internship|stage/.test(contractKey) ? "Stage"
      : /apprentice|apprentissage|alternance/.test(contractKey) ? "Alternance"
      : /part.?time/.test(contractKey) ? "Temps partiel"
      : /contract|freelance/.test(contractKey) ? "Autre"
      : /full.?time/.test(contractKey) ? "Autre" : "Autre";
    const published = job.date && !Number.isNaN(Date.parse(job.date)) ? new Date(job.date).toISOString()
      : job.epoch ? new Date(Number(job.epoch) * 1000).toISOString() : null;
    const salaryMin = Number(job.salary_min || 0), salaryMax = Number(job.salary_max || 0);
    const salaryText = salaryMin > 0 || salaryMax > 0
      ? [salaryMin > 0 ? salaryMin : "", salaryMax > 0 ? salaryMax : "", "USD"].filter(Boolean).join("–")
      : "Non communiqué";
    const normalized = { title, company, jobTitle: title, companyName: company, jobIndustry: tags, description, jobDescription: description };
    return [{
      employer_id: null,
      company_name: company,
      title,
      description,
      city: location || "Télétravail · zone à confirmer",
      contract_type: contractType,
      contract_label: contractLabel || "Non renseigné",
      salary_text: salaryText,
      activity_sector: String(tags[0] || "Activité à examiner").slice(0, 160),
      remote_possible: true,
      entry_level: /junior|entry|intern|graduate/.test(contractKey + " " + title.toLowerCase()),
      dress_code_policy: "",
      dress_code_status: "not_provided",
      status: "pending",
      source_type: "partner",
      source_name: "RemoteOK",
      source_id: "remoteok:" + sourceId,
      source_url: sourceUrl,
      source_updated_at: published,
      company_activity: String(tags.join(" · ")).slice(0, 300),
      products_services: "",
      mission_details: description || title,
      moderation_flags: [
        ...reviewFlags(normalized),
        ...(!tags.length ? ["Secteur d'activité non renseigné : vérification nécessaire"] : []),
        ...(!description ? ["Descriptif de missions absent : vérification nécessaire"] : []),
      ],
      charter_status: "pending_review",
    }];
  });

  if (rows.length === 0) {
    return json({ source: "RemoteOK", received: jobs.length, inserted: 0, message: "Aucune annonce France/Europe/monde éligible dans ce flux." });
  }

  const { data: inserted, error } = await supabaseAdmin
    .from("jobs")
    .upsert(rows, { onConflict: "source_type,source_id", ignoreDuplicates: true })
    .select("id");

  if (error) {
    await supabaseAdmin.rpc("release_jobicy_sync");
    return json({ error: "Échec de l'enregistrement des annonces.", detail: error.message }, 500);
  }

  let autoApproved=0,rejected=0,pendingReview:number|null=null;
  if((inserted||[]).length){
    const {data:reviewResult,error:reviewError}=await supabaseAdmin.rpc("review_mizan_imported_jobs_batch",{p_source_name:"RemoteOK",p_limit:10000});
    if(reviewError)return json({error:"Les annonces RemoteOK sont importées, mais la prévalidation a échoué.",detail:reviewError.message},500);
    autoApproved=Number(reviewResult?.approved||0);rejected=Number(reviewResult?.rejected||0);
    const {count:pending,error:pendingError}=await supabaseAdmin.from("jobs").select("id",{count:"exact",head:true}).eq("source_name","RemoteOK").eq("status","pending");
    if(pendingError)return json({error:"Comptage des annonces RemoteOK en attente impossible.",detail:pendingError.message},500);
    pendingReview=pending||0;
  }
  return json({
    source: "RemoteOK",
    received: jobs.length,
    prepared: rows.length,
    inserted: inserted?.length || 0,
    autoApproved,
    rejected,
    pendingReview,
    message: "RemoteOK est crédité comme source ; seules les offres éligibles France/Europe/monde sont importées, les cas ambigus restent en attente.",
  });
};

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
