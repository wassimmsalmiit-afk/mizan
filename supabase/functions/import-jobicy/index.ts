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
    .slice(0, 10000);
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
  const types = Array.isArray(job.jobTypeSlugs) ? job.jobTypeSlugs
    : Array.isArray(job.jobType) ? job.jobType.map((x: any) => String(x).toLowerCase()) : [];
  if (types.some((x: string) => /internship|intern|stage/.test(x))) return "Stage";
  if (types.some((x: string) => /part.?time|temps partiel/.test(x))) return "Temps partiel";
  if (types.some((x: string) => /apprentice|apprentissage|alternance/.test(x))) return "Alternance";
  if (types.some((x: string) => /full.?time|permanent|cdi/.test(x))) return "CDI";
  if (types.some((x: string) => /fixed.?term|temporary|cdd/.test(x))) return "CDD";
  if (types.some((x: string) => /freelance/.test(x))) return "Freelance";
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

  const { data: claimed, error: claimError } = await supabaseAdmin.rpc("claim_jobicy_sync");
  if (claimError) return json({ error: "Impossible de vérifier le délai de synchronisation." }, 500);
  if (claimed !== true) {
    return json({ error: "Import déjà effectué récemment. Réessaie dans environ une heure." }, 429);
  }

  const collected = new Map<string, any>();
  const geoStats: any[] = [];
  let received = 0;
  const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
  for (const geo of ["france", "europe"]) {
    const stateName = "Jobicy:" + geo;
    let { data: syncState, error: stateError } = await supabaseAdmin.from("mizan_source_sync_state").select("*").eq("source_name", stateName).maybeSingle();
    if (stateError) { await supabaseAdmin.rpc("release_jobicy_sync"); return json({ error: "Lecture du curseur Jobicy impossible.", detail: stateError.message }, 500); }
    if (!syncState) {
      const created = await supabaseAdmin.from("mizan_source_sync_state").insert({ source_name: stateName, cursor: "", backfill_complete: false, updated_at: new Date().toISOString() }).select("*").single();
      if (created.error) { await supabaseAdmin.rpc("release_jobicy_sync"); return json({ error: created.error.message }, 500); }
      syncState = created.data;
    }
    let cursor = String(syncState.cursor || "");
    if (syncState.updated_at && Date.now() - new Date(syncState.updated_at).getTime() > 23 * 60 * 60 * 1000) cursor = "";
    let pages = 0, geoReceived = 0, complete = false;
    for (; pages < 10; pages++) {
      const params = new URLSearchParams({ count: "100", geo, order: "newest" });
      if (cursor) params.set("cursor", cursor);
      const url = "https://jobicy.com/api/jobs?" + params.toString();
      let response: Response;
      try {
        response = await fetch(url, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(10000) });
      } catch (error) {
        await supabaseAdmin.rpc("release_jobicy_sync");
        return json({ error: "Connexion à Jobicy impossible.", detail: error instanceof Error ? error.message : "Erreur réseau" }, 502);
      }
      if (!response.ok) {
        const retryAfter = response.headers.get("Retry-After");
        await supabaseAdmin.rpc("release_jobicy_sync");
        return json({ error: `Jobicy a répondu HTTP ${response.status}.`, retryAfter }, response.status === 429 ? 429 : 502);
      }
      const payload = await response.json();
      if (payload?.success !== true || !Array.isArray(payload.jobs)) {
        await supabaseAdmin.rpc("release_jobicy_sync");
        return json({ error: "Réponse Jobicy invalide." }, 502);
      }
      received += payload.jobs.length;
      geoReceived += payload.jobs.length;
      for (const job of payload.jobs) {
        const id = job?.id == null ? "" : String(job.id);
        if (id) collected.set(id, job);
      }
      const nextCursor = String(payload.nextCursor || "");
      if (!nextCursor) { cursor = ""; complete = true; pages++; break; }
      if (nextCursor === cursor) break;
      cursor = nextCursor;
      if (pages < 9) await sleep(1100); // Jobicy : au moins 1 requête/seconde/IP.
    }
    const savedState = await supabaseAdmin.from("mizan_source_sync_state").update({
      cursor: cursor || "",
      backfill_complete: complete,
      updated_at: new Date().toISOString(),
      last_run_started_at: new Date().toISOString(),
    }).eq("source_name", stateName);
    if (savedState.error) { await supabaseAdmin.rpc("release_jobicy_sync"); return json({ error: "Sauvegarde du curseur Jobicy impossible.", detail: savedState.error.message }, 500); }
    geoStats.push({ geo, pages, received: geoReceived, hasMore: Boolean(cursor) });
  }
  const jobs = [...collected.values()];
  if (!jobs.length) return json({ source: "Jobicy", received, inserted: 0, geoStats, message: "Aucune nouvelle annonce dans les pages parcourues." });

  const rows = jobs.flatMap((job: any) => {
    const title = String(job.jobTitle || "").trim();
    const company = String(job.companyName || "").trim();
    const sourceId = job.id == null ? "" : String(job.id);
    let sourceUrl = "";
    try {
      const parsed = new URL(String(job.url || ""));
      if (parsed.protocol !== "https:" || !parsed.hostname.endsWith("jobicy.com")) return [];
      sourceUrl = parsed.toString();
    } catch {
      return [];
    }
    if (!title || !company || !sourceId) return [];

    const description = plainText(job.jobDescription || job.jobExcerpt || title);
    const industries = Array.isArray(job.jobIndustry) ? job.jobIndustry : [];
    const contractLabel = Array.isArray(job.jobType) ? job.jobType.join(" · ") : "";
    const published = job.pubDate && !Number.isNaN(Date.parse(job.pubDate))
      ? new Date(job.pubDate).toISOString()
      : null;

    return [{
      employer_id: null,
      company_name: company,
      title,
      description: description || title,
      city: String(job.jobGeo || "Télétravail · France").slice(0, 160),
      contract_type: mapContract(job),
      contract_label: contractLabel,
      salary_text: salaryLabel(job),
      activity_sector: String(industries[0] || "Activité à examiner").slice(0, 160),
      remote_possible: true,
      entry_level: (Array.isArray(job.jobLevelSlugs) ? job.jobLevelSlugs : [])
        .some((level: string) => ["entry-level", "junior"].includes(level)),
      dress_code_policy: "",
      dress_code_status: "not_provided",
      status: "pending",
      source_type: "partner",
      source_name: "Jobicy",
      source_id: sourceId,
      source_url: sourceUrl,
      source_updated_at: published,
      company_activity: "",
      products_services: "",
      mission_details: description || title,
      moderation_flags: [
        ...reviewFlags(job),
        ...(!industries.length ? ["Secteur d'activité non renseigné : vérification nécessaire"] : []),
        ...(!(job.jobDescription || job.jobExcerpt) ? ["Descriptif de missions absent : vérification nécessaire"] : []),
      ],
      charter_status: "pending_review",
    }];
  });

  if (rows.length === 0) {
    return json({ source: "Jobicy", received, inserted: 0, message: "Aucune annonce exploitable dans ce flux." });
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
  if((data||[]).length){
    for(let i=0;i<4;i++){
      const {data:reviewResult,error:reviewError}=await supabaseAdmin.rpc("review_mizan_imported_jobs_batch",{p_source_name:"Jobicy",p_limit:500});
      if(reviewError){await supabaseAdmin.rpc("release_jobicy_sync");return json({error:"Les annonces sont importées, mais la prévalidation Jobicy a échoué.",detail:reviewError.message},500);}
      const a=Number(reviewResult?.approved||0),r=Number(reviewResult?.rejected||0);
      autoApproved+=a;rejected+=r;
      if(a+r===0)break;
    }
    const {count:pending,error:pendingError}=await supabaseAdmin.from("jobs").select("id",{count:"exact",head:true}).eq("source_name","Jobicy").eq("status","pending");
    if(pendingError){await supabaseAdmin.rpc("release_jobicy_sync");return json({error:"Comptage des annonces Jobicy en attente impossible.",detail:pendingError.message},500);}
    pendingReview=pending||0;
  }

  return json({
    source: "Jobicy",
    received,
    prepared: rows.length,
    inserted: inserted?.length || 0,
    autoApproved,
    rejected,
    pendingReview: reviewIds.length,
    geoStats,
    message: "Les offres sans signal sont publiées automatiquement ; les mots-clés exclus sont bloqués et les cas ambigus restent en attente.",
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
