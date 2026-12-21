import { withSupabase } from "npm:@supabase/server@^1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

function textValue(value: unknown): string {
  if (Array.isArray(value)) return value.map(textValue).filter(Boolean).join(" · ");
  if (value == null || typeof value === "object") return "";
  return String(value).trim();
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


function translatedTitle(original: string): string {
  const title = original.trim();
  const rules: Array<[RegExp, string]> = [
    [/\b(IT support|help ?desk|service desk|desktop support)\b/i, "Technicien support informatique"],
    [/\b(software engineer|software developer)\b/i, "Développeur logiciel"],
    [/\b(front ?end developer)\b/i, "Développeur front-end"],
    [/\b(back ?end developer)\b/i, "Développeur back-end"],
    [/\b(full ?stack developer)\b/i, "Développeur full stack"],
    [/\b(data analyst)\b/i, "Analyste de données"],
    [/\b(data scientist)\b/i, "Scientifique des données"],
    [/\b(customer service representative|customer service agent)\b/i, "Conseiller clientèle"],
    [/\b(customer support specialist|customer support agent)\b/i, "Agent support client"],
    [/\b(customer success manager)\b/i, "Responsable relation client"],
    [/\b(sales associate|retail sales associate)\b/i, "Vendeur / Vendeuse"],
    [/\b(store associate|retail associate)\b/i, "Employé de magasin"],
    [/\b(warehouse associate|warehouse worker|warehouse operative)\b/i, "Agent d'entrepôt"],
    [/\b(order picker|order preparer)\b/i, "Préparateur de commandes"],
    [/\b(delivery driver|van driver)\b/i, "Chauffeur-livreur"],
    [/\b(cleaner|cleaning operative|cleaning assistant)\b/i, "Agent de nettoyage"],
    [/\b(maintenance technician)\b/i, "Technicien de maintenance"],
    [/\b(care assistant|home care assistant|caregiver)\b/i, "Aide à domicile"],
    [/\b(administrative assistant|office assistant)\b/i, "Assistant administratif"],
    [/\b(receptionist|front desk agent)\b/i, "Agent d'accueil"],
    [/\b(waiter|waitress|restaurant server)\b/i, "Serveur / Serveuse"],
    [/\b(chef|cook|line cook)\b/i, "Cuisinier / Cuisinière"],
    [/\b(security guard|security officer)\b/i, "Agent de sécurité"],
    [/\b(accountant)\b/i, "Comptable"],
    [/\b(project manager)\b/i, "Chef de projet"],
    [/\b(marketing manager)\b/i, "Responsable marketing"],
    [/\b(human resources assistant|HR assistant)\b/i, "Assistant ressources humaines"],
    [/\b(recruiter|talent acquisition specialist)\b/i, "Chargé de recrutement"],
    [/\b(driver)\b/i, "Chauffeur"],
    [/\b(nurse)\b/i, "Infirmier / Infirmière"],
    [/\b(cashier)\b/i, "Caissier / Caissière"],
    [/\b(technician)\b/i, "Technicien / Technicienne"],
    [/\b(engineer)\b/i, "Ingénieur / Ingénieure"],
    [/\b(developer)\b/i, "Développeur / Développeuse"],
    [/\b(assistant)\b/i, "Assistant / Assistante"],
    [/\b(intern|trainee)\b/i, "Stagiaire"],
  ];
  for (const [pattern, translation] of rules) if (pattern.test(title)) return title.replace(pattern, translation);
  return title;
}
function sectorLabel(industry: unknown): string {
  const raw = textValue(industry);
  const key = raw.toLowerCase().replace(/[^a-z0-9]+/g, "_");
  const map: Record<string,string> = {
    technology_software:"Informatique et logiciels", information_technology:"Informatique",
    healthcare:"Santé", medical:"Santé", retail:"Commerce et vente", logistics:"Logistique et transport",
    transportation:"Transport", hospitality:"Hôtellerie-restauration", food_beverage:"Restauration et alimentation",
    construction:"Bâtiment et travaux publics", manufacturing:"Industrie et production",
    education:"Éducation et formation", finance:"Finance", insurance:"Assurance",
    customer_service:"Service client", human_resources:"Ressources humaines",
    marketing:"Marketing et communication", sales:"Commerce et vente",
    administration:"Administration", professional_services:"Services aux entreprises",
    facilities:"Entretien et maintenance", security:"Sécurité", agriculture:"Agriculture",
  };
  return map[key] || raw.replace(/_/g," ").replace(/\b\w/g,m=>m.toUpperCase()) || "Secteur non renseigné";
}
function mapJob(job: any) {
  const id = textValue(job.id);
  const originalTitle = textValue(job.title);
  const company = textValue(job.companies?.[0]?.name);
  if (!id || !originalTitle || !company) return null;
  const title = translatedTitle(originalTitle);
  const locations = Array.isArray(job.locations) ? job.locations : [];
  const place = locations.find((x:any)=>x.addressCountry==="FR") || locations[0] || {};
  const city = [textValue(place.addressLocality),textValue(place.addressRegion)].filter(Boolean).join(", ")
    || (["remote","hybrid","flexible"].includes(textValue(job.insights?.remoteType || job.remoteType).toLowerCase()) ? "Télétravail · France" : "France · localisation à confirmer");
  const remoteType = textValue(job.insights?.remoteType || job.remoteType || place.workLocation).toLowerCase();
  const remote = ["remote","hybrid","flexible"].includes(remoteType);
  const insights = job.insights || {};
  const industryValues = Array.isArray(insights.industry) ? insights.industry : Array.isArray(job.industry) ? job.industry : [job.industry].filter(Boolean);
  const industry = textValue(industryValues[0]);
  const employment = textValue(insights.employmentType || job.employmentType).toLowerCase();
  const contractLabel = ({full_time:"Temps plein",part_time:"Temps partiel",contract:"Contrat",internship:"Stage",seasonal:"Saisonnier",temporary:"Temporaire",per_diem:"À la journée",volunteer:"Bénévolat"} as Record<string,string>)[employment] || "Non renseigné";
  const contractType = employment==="internship" ? "Stage" : employment==="temporary" ? "CDD" : employment==="contract" ? "Freelance" : employment==="part_time" ? "Temps partiel" : "Autre";
  const salaryRanges = job.salary?.ranges || [];
  const salary = salaryRanges.length ? salaryRanges.map((r:any)=>[r.min,r.max].filter((x:any)=>x!=null).join("–")+" "+textValue(r.currency)+" / "+textValue(r.period)).join(" · ") : "Non communiqué";
  const description = textValue(job.descriptionPlain || job.descriptionMarkdown || job.description || insights.summary || "Descriptif non communiqué.");
  const applyUrl = textValue(job.applyUrl);
  let sourceUrl: string | null = null;
  try { const u = new URL(applyUrl); if (u.protocol==="https:") sourceUrl=u.toString(); } catch {}
  const posted = Number(job.listedAt || job.postedAt || 0);
  const updatedAt = posted>0 ? new Date(posted*1000).toISOString() : null;
  const normalizedForReview = {
    title: originalTitle, jobTitle: originalTitle, company, companyName: company,
    industry: industryValues, jobIndustry: industryValues, description,
    jobDescription: description, jobExcerpt: textValue(insights.summary),
    category: industry, occupationalCategory: industry,
  };
  const flags = reviewFlags(normalizedForReview);
  return {
    employer_id:null, company_name:company.slice(0,240), title:title.slice(0,240),
    description: description.slice(0,18000),
    city:city.slice(0,160), contract_type:contractType, contract_label:contractLabel,
    salary_text:salary.slice(0,120), activity_sector:sectorLabel(industry),
    remote_possible:remote, entry_level:insights.experienceLevel==="entry" || Number(insights.role?.yearsExperience?.min||99)<=1,
    dress_code_policy:"", dress_code_status:"not_provided",
    status:"pending", source_type:"partner", source_name:"Jobven",
    source_id:"jobven:"+id, source_url:sourceUrl, source_updated_at:updatedAt,
    company_activity:sectorLabel(industry), products_services:"", mission_details:textValue(insights.summary).slice(0,2000),
    moderation_flags:flags, charter_status:"pending_review",
  };
}

const handler = withSupabase({ auth: "user" }, async (req, ctx) => {
  const { data: moderator, error: moderatorError } = await ctx.supabase.rpc("is_mizan_moderator");
  if (moderatorError || moderator !== true) return json({error:"Import réservé à la modération MIZAN."},403);
  const apiKey = Deno.env.get("JOBVEN_API_KEY");
  if (!apiKey) return json({error:"Clé JOBVEN_API_KEY absente. Crée une clé API Jobven gratuite puis ajoute-la aux secrets Supabase."},503);
  const payload = await req.json().catch(()=>({}));
  const maxPages = Math.max(1,Math.min(25,Number(payload?.maxPages)||5));
  const limit = 100;
  const all:any[]=[];
  let cursor:string|null=null, pages=0, totalAvailable:number|null=null;
  for(let page=0;page<maxPages;page++){
    const url=new URL("https://api.jobven.com/v1/public/jobs");
    url.searchParams.set("country","FR");
    url.searchParams.set("status","active");
    url.searchParams.set("sortBy","listedAt");
    url.searchParams.set("order","DESC");
    url.searchParams.set("descriptionFormat","plain");
    url.searchParams.set("limit",String(limit));
    if(page===0)url.searchParams.set("includeTotal","true");
    if(cursor)url.searchParams.set("cursor",cursor);
    const response=await fetch(url,{headers:{"X-API-Key":apiKey,Accept:"application/json"},signal:AbortSignal.timeout(25000)});
    if(response.status===429)return json({error:"Quota Jobven atteint.",pages,received:all.length,retryAfter:response.headers.get("retry-after")},429);
    if(!response.ok)return json({error:"Jobven a refusé la requête.",status:response.status,detail:(await response.text()).slice(0,500)},502);
    const result=await response.json();
    if(!Array.isArray(result.data))return json({error:"Réponse Jobven inattendue."},502);
    all.push(...result.data);
    totalAvailable=typeof result.meta?.total==="number"?result.meta.total:totalAvailable;
    pages++;
    cursor=result.meta?.nextCursor||null;
    if(!cursor || result.meta?.hasMore===false)break;
  }
  const unique=new Map<string,any>();
  for(const job of all){if(job?.id)unique.set(String(job.id),job);}
  const rows=[...unique.values()].map(mapJob).filter(Boolean);
  let inserted=0,autoApproved=0,rejected=0,pendingReview=0,duplicatesSkipped=0;
  for(let offset=0;offset<rows.length;offset+=100){
    const batch=rows.slice(offset,offset+100);
    const {data,error}=await ctx.supabaseAdmin.from("jobs").upsert(batch,{onConflict:"source_type,source_id",ignoreDuplicates:true}).select("id,source_id");
    if(error)return json({error:"Erreur lors de l'enregistrement Jobven.",detail:error.message,inserted},500);
    inserted+=data?.length||0;
    const sourceIds=batch.map((r:any)=>r.source_id);
    const {data:reviewable,error:fetchError}=await ctx.supabaseAdmin.from("jobs").select("id,source_id")
      .eq("source_type","partner").eq("status","pending").eq("charter_status","pending_review").in("source_id",sourceIds);
    if(fetchError)return json({error:"Impossible de charger les annonces à modérer.",detail:fetchError.message,inserted},500);
    const bySource=new Map(batch.map((r:any)=>[r.source_id,r]));
    const outcomes=await Promise.all((reviewable||[]).map(async(item:any)=>{
      const row:any=bySource.get(item.source_id);if(!row)return "skipped";
      const {error:flagError}=await ctx.supabaseAdmin.from("jobs").update({moderation_flags:row.moderation_flags}).eq("id",item.id);
      if(flagError)throw new Error(flagError.message);
      const blocked=row.moderation_flags.some((f:string)=>f.startsWith("BLOCAGE CHARTE"));
      const quality=row.moderation_flags.some((f:string)=>f.includes("page de présentation employeur"));
      if(quality&&!blocked)return "pending";
      const decision=blocked?"rejected":"approved";
      const note=blocked
        ?"Refus automatique : signal d'activité explicitement exclue détecté dans les métadonnées Jobven."
        :"Prévalidation automatique MIZAN : aucun signal d'activité exclue détecté dans les données disponibles. Ce contrôle automatisé n'est pas une certification religieuse ; vérifiez les missions et conditions chez l'employeur.";
      const {error}=await ctx.supabaseAdmin.rpc("review_mizan_imported_job",{p_job_id:item.id,p_decision:decision,p_note:note});
      if(error)throw new Error(error.message);
      return decision;
    }));
    autoApproved+=outcomes.filter(x=>x==="approved").length;
    rejected+=outcomes.filter(x=>x==="rejected").length;
    pendingReview+=outcomes.filter(x=>x==="pending").length;
  }
  return json({source:"Jobven",pages,received:all.length,unique:unique.size,prepared:rows.length,inserted,autoApproved,rejected,pendingReview,totalAvailable,attribution:"Jobven",message:"Offres France importées. Les intitulés courants sont traduits en français ; les autres restent dans leur langue d'origine. Les offres sans signal d'exclusion sont prévalidées automatiquement, sans certification religieuse."});
});

Deno.serve(async(req:Request)=>{
  if(req.method==="OPTIONS")return new Response("ok",{headers:corsHeaders});
  if(req.method!=="POST")return json({error:"Méthode non autorisée."},405);
  try{
    const response=await handler(req);
    const headers=new Headers(response.headers);
    for(const [key,value] of Object.entries(corsHeaders))headers.set(key,value);
    return new Response(response.body,{status:response.status,headers});
  }catch(error){return json({error:error instanceof Error?error.message:"Erreur inattendue."},500);}
});
