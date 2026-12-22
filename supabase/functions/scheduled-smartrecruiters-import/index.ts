import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
const supabaseAdmin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  { auth: { persistSession: false, autoRefreshToken: false } },
);

const textValue = (value: unknown): string => {
  if (Array.isArray(value)) return value.map(textValue).filter(Boolean).join(" · ");
  if (value == null || typeof value === "object") return "";
  return String(value).trim();
};
const clean = (value: unknown) => textValue(value).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const safeHttpsUrl = (value: unknown): string | null => {
  try {
    const url = new URL(textValue(value));
    if (url.protocol !== "https:" || !/(^|\.)smartrecruiters\.com$/i.test(url.hostname)) return null;
    return url.toString();
  } catch { return null; }
};
const stripHtml = (value: unknown) => textValue(value)
  .replace(/<script[\s\S]*?<\/script>/gi, " ")
  .replace(/<style[\s\S]*?<\/style>/gi, " ")
  .replace(/<[^>]*>/g, " ")
  .replace(/&nbsp;/gi, " ")
  .replace(/&amp;/gi, "&")
  .replace(/&lt;/gi, "<")
  .replace(/&gt;/gi, ">")
  .replace(/&quot;/gi, '"')
  .replace(/&#39;/gi, "'")
  .replace(/\s+/g, " ")
  .trim();

function moderationFlags(input: {
  title: string; company: string; industry: string; department: string; functionName: string; description: string;
}): string[] {
  const companyAndSector = clean([input.company, input.industry, input.department, input.functionName].join(" "));
  const titleAndDescription = clean([input.title, input.description].join(" "));
  const context = companyAndSector + " " + titleAndDescription;
  const reviewContext = companyAndSector + " " + clean(input.title);
  const flags: string[] = [];

  const bankOrRiba = /\b(banks?|banking|banques?|banquier|riba|credits?|loans?|lending|mortgages?|prets?|emprunts?|credit unions?)\b|courtier en (credits?|prets?)|consumer finance|consumer lending|mortgage lending|interest[ -]based|interest[ -]bearing|conventional banking|conventional finance/;
  const knownBanks = /\b(barclays|hsbc|jpmorgan|deutsche bank|santander|bnp paribas|bnpparibas|societe generale|credit agricole|natwest|lloyds|citigroup|bank of america|wells fargo|la banque postale|caisse d.epargne|banque populaire|credit mutuel|lcl|boursobank|fortuneo|bforbank|monabanq|hello bank)\b/;
  if (bankOrRiba.test(companyAndSector + " " + clean(input.title)) || knownBanks.test(companyAndSector)) {
    flags.push("BLOCAGE CHARTE — banque, crédit, prêt à intérêts ou riba détecté");
  }

  const hardChecks: Array<[string, RegExp]> = [
    ["alcool", /\b(alcohol|beer|wine|spirits|brewery|distillery|winery|diageo|pernod ricard|heineken|carlsberg|ab inbev|bacardi|campari|alcool|biere|vin|spiritueux)\b/],
    ["tabac / nicotine", /\b(tobacco|cigarette|vape|vaping|nicotine|tabac|vapoteuse)\b/],
    ["jeux d'argent", /\b(casino|gambling|betting|sportsbook|wager|lottery|pari[s]? sportifs|jeux d'argent)\b/],
    ["armement", /\b(weapon|firearm|ammunition|arms manufacturer|military weapons|armement|armes|munitions)\b/],
    ["porc", /\b(pork|bacon|ham|pork products|porc|charcuterie)\b/],
    ["contenu adulte", /\b(porn|pornography|adult content|escort service|pornographie|contenu adulte)\b/],
  ];
  for (const [label, pattern] of hardChecks) {
    if (pattern.test(context)) flags.push("BLOCAGE CHARTE — activité exclue détectée : " + label);
  }

  const reviewChecks: Array<[string, RegExp]> = [
    ["Finance / fintech à examiner", /\b(fintech|financial services|financial institution|insurance|investment|investissement|crypto|cryptocurrency|payment processor|payments|asset management|wealth management|brokerage|assurance (vie|auto|habitation|emprunteur|sante|iard)|assureur|courtier en assurance|gestionnaire (en )?assurance|conseiller (en )?assurance|souscripteur assurance)\b/],
    ["Alcool à examiner", /\b(beverage|boissons|alcohol|beer|wine|spirits|brewery|distillery|winery|alcool|biere|vin)\b/],
    ["Tabac / vapotage à examiner", /\b(tobacco|cigarette|vape|vaping|nicotine|tabac)\b/],
    ["Jeux d'argent à examiner", /\b(casino|gambling|betting|sportsbook|wager|pari|jeux d'argent)\b/],
    ["Armement / défense à examiner", /\b(military|weapon|firearm|ammunition|arms manufacturer|armement|armes|munitions)\b/],
    ["Porc à examiner", /\b(pork|bacon|ham|porc|charcuterie)\b/],
    ["Contenu adulte à examiner", /\b(porn|pornography|adult content|escort service|pornographie)\b/],
  ];
  for (const [label, pattern] of reviewChecks) {
    const target = label === "Finance / fintech à examiner" || label === "Armement / défense à examiner" ? reviewContext : context;
    if (pattern.test(target) && !flags.includes(label)) flags.push(label);
  }
  const defenseSectorContext = clean([input.company, input.title, input.industry, input.department, input.functionName].join(" "));
  const defenseDescriptionContext = /(?:aeronautique|aeronautics|naval|spatial|military|weapons?|armement)[\s\S]{0,120}\bdefense\b|\bdefense\b[\s\S]{0,120}(?:aeronautique|naval|spatial|military|weapons?|armement)/.test(titleAndDescription);
  if ((/\b(defense|defence)\b/.test(defenseSectorContext) || defenseDescriptionContext) && !flags.includes("Armement / défense à examiner")) {
    flags.push("Armement / défense à examiner");
  }
  return [...new Set(flags)];
}

function contractDetails(label: string): { type: string; label: string } {
  const value = clean(label);
  if (/apprent|altern/.test(value)) return { type: "Alternance", label };
  if (/intern|stage/.test(value)) return { type: "Stage", label };
  if (/permanent|indefinite|cdi/.test(value)) return { type: "CDI", label };
  if (/fixed.?term|temporary contract|cdd/.test(value)) return { type: "CDD", label };
  if (/temporary|interim/.test(value)) return { type: "Intérim", label };
  if (/freelance|self.?employed/.test(value)) return { type: "Freelance", label };
  if (/part.?time/.test(value)) return { type: "Temps partiel", label };
  return { type: "Autre", label: label || "Contrat à préciser" };
}

function getDescription(detail: any): string {
  const sections = detail?.jobAd?.sections || {};
  const parts = Object.entries(sections).map(([key, raw]: [string, any]) => {
    const title = textValue(raw?.title || key.replace(/([A-Z])/g, " $1"));
    const body = stripHtml(raw?.text || raw?.content || "");
    return [title, body].filter(Boolean).join("\n");
  }).filter(Boolean);
  return parts.join("\n\n").slice(0, 30000) || "Consultez la fiche employeur pour le descriptif complet des missions.";
}

async function fetchJson(url: string): Promise<any> {
  const response = await fetch(url, {
    headers: { Accept: "application/json", "User-Agent": "MIZAN-Job-Platform/1.0" },
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw new Error("SmartRecruiters HTTP " + response.status);
  return await response.json();
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Méthode non autorisée." }, 405);
  try {
    const payload = await req.json().catch(() => ({}));
    const token = String(payload?.token || "");
    const { data: authorized, error: authError } = await supabaseAdmin.rpc("validate_mizan_import_token", { p_token: token });
    if (authError || authorized !== true) return json({ error: "Accès refusé." }, 401);

    const seedRows:any[]=[];
    for(let start=0;start<20000;start+=1000){
      const page=await supabaseAdmin.from("jobs").select("company_name,source_url").in("source_name",["Jobo","YubHub","SmartRecruiters"]).like("source_url","%jobs.smartrecruiters.com%").order("id",{ascending:true}).range(start,start+999);
      if(page.error)return json({error:"Impossible de lire les employeurs SmartRecruiters déjà identifiés.",detail:page.error.message},500);
      seedRows.push(...(page.data||[]));if((page.data||[]).length<1000)break;
    }

    const { data: directorySeeds, error: directoryError } = await supabaseAdmin
      .from("mizan_ats_board_directory")
      .select("company_name,board_slug")
      .eq("provider","smartrecruiters")
      .eq("is_active",true);
    if(directoryError)return json({error:"Impossible de lire le répertoire SmartRecruiters.",detail:directoryError.message},500);
    for(const row of directorySeeds||[]){
      const slug=textValue(row.board_slug);
      if(!slug||!/^[a-z0-9_-]+$/i.test(slug))continue;
      seedRows.push({company_name:textValue(row.company_name)||slug,source_url:"https://jobs.smartrecruiters.com/"+slug+"/seed"});
    }

    const companies = new Map<string, string>();
    const joboIds = new Set<string>();
    for (const row of seedRows || []) {
      try {
        const url = new URL(row.source_url);
        const parts = url.pathname.split("/").filter(Boolean);
        if (!/(^|\.)smartrecruiters\.com$/i.test(url.hostname) || parts.length < 2) continue;
        const slug = parts[0];
        const id = (parts[1].split("-")[0] || "").trim();
        if (!/^[a-z0-9_-]+$/i.test(slug)) continue;
        if (!companies.has(slug)) companies.set(slug, textValue(row.company_name) || slug);
        if (id) joboIds.add(slug + ":" + id);
      } catch { /* ignore malformed source URLs */ }
    }
    const companyList = [...companies.entries()].sort((a, b) => a[0].localeCompare(b[0]));
    if (!companyList.length) return json({ source: "SmartRecruiters", companies: 0, inserted: 0, message: "Aucun employeur SmartRecruiters détecté dans les sources déjà importées." });

    const existingRows:any[]=[];
    for(let start=0;start<20000;start+=1000){
      const page=await supabaseAdmin.from("jobs").select("source_id").eq("source_name","SmartRecruiters").order("id",{ascending:true}).range(start,start+999);
      if(page.error)return json({error:"Impossible de vérifier les annonces déjà importées.",detail:page.error.message},500);
      existingRows.push(...(page.data||[]));if((page.data||[]).length<1000)break;
    }
    const existingIds = new Set((existingRows || []).map((row: any) => String(row.source_id || "").replace(/^smartrecruiters:/, "")));

    let { data: syncState, error: stateError } = await supabaseAdmin
      .from("mizan_source_sync_state").select("*").eq("source_name", "SmartRecruiters").maybeSingle();
    if (stateError) return json({ error: "Lecture de l'état SmartRecruiters impossible.", detail: stateError.message }, 500);
    if (!syncState) {
      const initial = { source_name: "SmartRecruiters", cursor: JSON.stringify({ companyIndex: 0, offset: 0 }), backfill_complete: false, last_run_started_at: null, expired_cursor: null, last_expired_sync_at: null, updated_at: new Date().toISOString() };
      const created = await supabaseAdmin.from("mizan_source_sync_state").insert(initial).select("*").single();
      if (created.error) return json({ error: "Initialisation de la synchronisation impossible.", detail: created.error.message }, 500);
      syncState = created.data;
    }

    let position = { companyIndex: 0, offset: 0 };
    try {
      if (syncState.cursor) position = { ...position, ...JSON.parse(syncState.cursor) };
    } catch { /* restart safely from first company */ }
    if (position.companyIndex >= companyList.length) position = { companyIndex: 0, offset: 0 };
    const [slug, fallbackCompany] = companyList[position.companyIndex];
    const listUrl = new URL("https://api.smartrecruiters.com/v1/companies/" + encodeURIComponent(slug) + "/postings");
    listUrl.searchParams.set("limit", "100");
    listUrl.searchParams.set("offset", String(position.offset));
    listUrl.searchParams.set("country", "fr");
    listUrl.searchParams.set("destination", "PUBLIC");

    let listing: any;
    try {
      listing = await fetchJson(listUrl.toString());
    } catch (error) {
      const message = error instanceof Error ? error.message : "Erreur API inconnue";
      if (/HTTP 404/.test(message)) {
        const nextIndex = (position.companyIndex + 1) % companyList.length;
        await supabaseAdmin.from("mizan_source_sync_state").update({
          cursor: JSON.stringify({ companyIndex: nextIndex, offset: 0 }),
          backfill_complete: nextIndex === 0,
          last_run_started_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        }).eq("source_name", "SmartRecruiters");
        return json({ source: "SmartRecruiters", company: slug, skipped: true, reason: message });
      }
      return json({ error: "Lecture du flux SmartRecruiters impossible.", company: slug, detail: message }, 502);
    }

    const postings = Array.isArray(listing?.content) ? listing.content : [];
    const candidates = postings.filter((posting: any) => {
      const id = textValue(posting.id || posting.uuid);
      return id && !joboIds.has(slug + ":" + id) && !existingIds.has(slug + ":" + id);
    });

    const details: any[] = [];
    for (let i = 0; i < candidates.length; i += 5) {
      const batch = candidates.slice(i, i + 5);
      const results = await Promise.all(batch.map(async (posting: any) => {
        try {
          const detailUrl = textValue(posting.ref) || ("https://api.smartrecruiters.com/v1/companies/" + encodeURIComponent(slug) + "/postings/" + encodeURIComponent(textValue(posting.id || posting.uuid)));
          const url = new URL(detailUrl);
          if (url.hostname !== "api.smartrecruiters.com" || url.protocol !== "https:") return null;
          return await fetchJson(url.toString());
        } catch { return null; }
      }));
      details.push(...results);
    }

    const rows: any[] = [];
    for (let i = 0; i < candidates.length; i++) {
      const posting = candidates[i];
      const detail = details[i];
      if (!detail) continue;
      const title = textValue(detail.name || posting.name);
      const company = textValue(detail.company?.name || detail.companyName || fallbackCompany);
      const location = detail.location || posting.location || {};
      const country = clean(location.country || "fr");
      if (country && country !== "fr" && country !== "france") continue;
      const city = textValue(location.fullLocation) || [textValue(location.city), textValue(location.region)].filter(Boolean).join(", ") || "France · localisation à confirmer";
      const industry = textValue(detail.industry?.label || posting.industry?.label || "");
      const department = textValue(detail.department?.label || posting.department?.label || "");
      const functionName = textValue(detail.function?.label || posting.function?.label || "");
      const employmentLabel = textValue(detail.typeOfEmployment?.label || posting.typeOfEmployment?.label);
      const contract = contractDetails(employmentLabel);
      const description = getDescription(detail);
      const applyUrl = safeHttpsUrl(detail.applyUrl) || safeHttpsUrl(detail.postingUrl) || safeHttpsUrl(posting.postingUrl);
      const id = textValue(detail.id || posting.id || posting.uuid);
      if (!title || !company || !id || !applyUrl) continue;
      const flags = moderationFlags({ title, company, industry, department, functionName, description });
      const released = textValue(detail.releasedDate || posting.releasedDate);
      const salary = textValue(detail.compensation?.label || detail.salary?.label || detail.salaryRange || "Non communiqué");
      const sourceId = "smartrecruiters:" + slug + ":" + id;
      rows.push({
        employer_id: null,
        company_name: company.slice(0, 240),
        title: title.slice(0, 240),
        description: description.slice(0, 30000),
        city: city.slice(0, 180),
        contract_type: contract.type,
        contract_label: contract.label,
        salary_text: salary.slice(0, 140),
        activity_sector: (industry || functionName || department || "Secteur à préciser").slice(0, 160),
        remote_possible: Boolean(location.remote || location.hybrid || /remote|hybrid|telecommute/i.test(textValue(location.remoteType))),
        entry_level: /entry|junior|intern|graduate/i.test(textValue(detail.experienceLevel?.label || posting.experienceLevel?.label)),
        dress_code_policy: "",
        dress_code_status: "not_provided",
        status: "pending",
        source_type: "partner",
        source_name: "SmartRecruiters",
        source_id: sourceId,
        source_url: applyUrl,
        source_updated_at: released && !Number.isNaN(Date.parse(released)) ? new Date(released).toISOString() : null,
        company_activity: [industry, department].filter(Boolean).join(" · ").slice(0, 1000),
        products_services: "",
        mission_details: description.slice(0, 3000),
        moderation_flags: flags,
        charter_status: "pending_review",
      });
    }

    let insertedRows: any[] = [];
    if (rows.length) {
      const { data, error } = await supabaseAdmin.from("jobs")
        .upsert(rows, { onConflict: "source_type,source_id", ignoreDuplicates: true })
        .select("id,source_id,moderation_flags");
      if (error) return json({ error: "Enregistrement des offres SmartRecruiters impossible.", detail: error.message }, 500);
      insertedRows = data || [];
    }

    let approved=0,rejected=0,pendingReview:number|null=null;
    if(insertedRows.length){
      const {data:reviewResult,error:reviewError}=await supabaseAdmin.rpc("review_mizan_imported_jobs_batch",{p_source_name:"SmartRecruiters",p_limit:10000});
      if(reviewError)return json({error:"Les offres sont importées, mais la prévalidation SmartRecruiters a échoué.",detail:reviewError.message},500);
      approved=Number(reviewResult?.approved||0);rejected=Number(reviewResult?.rejected||0);
      const {count:pending,error:pendingError}=await supabaseAdmin.from("jobs").select("id",{count:"exact",head:true}).eq("source_name","SmartRecruiters").eq("status","pending");
      if(pendingError)return json({error:"Comptage des annonces SmartRecruiters en attente impossible.",detail:pendingError.message},500);
      pendingReview=pending||0;
    }

    const nextOffset = position.offset + postings.length;
    const totalFound = Number(listing.totalFound || 0);
    const hasMoreForCompany = postings.length > 0 && nextOffset < totalFound;
    const nextPosition = hasMoreForCompany
      ? { companyIndex: position.companyIndex, offset: nextOffset }
      : { companyIndex: (position.companyIndex + 1) % companyList.length, offset: 0 };
    const cycleComplete = !hasMoreForCompany && nextPosition.companyIndex === 0;
    const now = new Date().toISOString();
    const { error: saveStateError } = await supabaseAdmin.from("mizan_source_sync_state").update({
      cursor: JSON.stringify(nextPosition),
      backfill_complete: Boolean(syncState.backfill_complete || cycleComplete),
      last_run_started_at: now,
      updated_at: now,
    }).eq("source_name", "SmartRecruiters");
    if (saveStateError) return json({ error: "Sauvegarde du curseur SmartRecruiters impossible.", detail: saveStateError.message }, 500);

    return json({
      source: "SmartRecruiters",
      company: fallbackCompany,
      companyIndex: position.companyIndex + 1,
      companies: companyList.length,
      offset: position.offset,
      received: postings.length,
      prepared: rows.length,
      inserted: insertedRows.length,
      approved,
      rejected,
      pendingReview,
      hasMoreForCompany,
      nextCompanyIndex: nextPosition.companyIndex + 1,
      message: "Offres publiques des pages carrières employeurs importées dans MIZAN. Les annonces sont préfiltrées selon la charte ; les cas ambigus restent en attente.",
    });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Erreur inattendue." }, 500);
  }
});