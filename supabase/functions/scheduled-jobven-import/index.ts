import { createClient } from "npm:@supabase/supabase-js@2";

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
    [/\b(furniture assembler|furniture assembly operative|furniture installer|furniture fitter)\b/i, "Monteur / Monteuse de meubles"],
    [/\b(removal operative|mover|moving assistant|moving helper)\b/i, "Aide au déménagement"],
    [/\b(material handler|loader|unloader|general labourer)\b/i, "Manutentionnaire"],
    [/\b(handyman|maintenance assistant|facilities assistant)\b/i, "Agent polyvalent de maintenance"],
    [/\b(groundskeeper|grounds maintenance operative|gardener|landscape labourer)\b/i, "Agent d’entretien des espaces verts"],
    [/\b(domestic cleaner|housekeeper|cleaner)\b/i, "Agent de ménage"],
    [/\b(dishwasher|kitchen porter|dishwashing operative)\b/i, "Plongeur / Plongeuse"],
    [/\b(event staff|event crew|event steward|event assistant)\b/i, "Agent événementiel"],
    [/\b(shelf stacker|stock replenishment|stock assistant)\b/i, "Employé de mise en rayon"],
    [/\b(packer|packaging operative|packing assistant|warehouse packer)\b/i, "Agent de conditionnement"],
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
    facilities:"Entretien et maintenance", security:"Sécurité", agriculture:"Agriculture", construction_and_trades:"Bâtiment et petits travaux", events:"Événementiel", food_service:"Restauration",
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


const supabaseAdmin=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}});
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:corsHeaders});
 if(req.method!=="POST")return json({error:"Méthode non autorisée."},405);
 try{
  const payload=await req.json().catch(()=>({}));
  const token=String(payload?.token||"");
  const {data:authorized,error:authorizationError}=await supabaseAdmin.rpc("validate_mizan_import_token",{p_token:token});
  if(authorizationError||authorized!==true)return json({error:"Accès refusé."},401);
  const apiKey = Deno.env.get("JOBVEN_API_KEY");
  if (!apiKey) return json({source:"Jobven",configured:false,message:"En attente de la clé JOBVEN_API_KEY dans les secrets Supabase."});
  const maxPages = 10;
  const all:any[]=[];
  let cursor:string|null=null, pages=0, totalAvailable:number|null=null;
  const {data:latestJob,error:latestError}=await supabaseAdmin.from("jobs")
    .select("source_updated_at").eq("source_name","Jobven").not("source_updated_at","is",null)
    .order("source_updated_at",{ascending:false}).limit(1).maybeSingle();
  if(latestError)return json({error:"Impossible de lire le dernier point de synchronisation Jobven.",detail:latestError.message},500);
  const listedAfter=latestJob?.source_updated_at?Math.floor(new Date(latestJob.source_updated_at).getTime()/1000):null;
  let budget=1,pageSize=25;
  for(let page=0;page<maxPages;page++){
    const url=new URL("https://api.jobven.com/v1/public/jobs");
    url.searchParams.set("country","FR");
    url.searchParams.set("status","active");
    url.searchParams.set("sortBy","listedAt");
    url.searchParams.set("order","ASC");
    url.searchParams.set("descriptionFormat","plain");
    if(listedAfter!==null)url.searchParams.set("listedAfter",String(listedAfter));
    const remainingBudget=Math.max(1,budget-all.length);
    const requestedLimit=page===0?1:Math.min(pageSize,remainingBudget);
    url.searchParams.set("limit",String(requestedLimit));
    if(cursor)url.searchParams.set("cursor",cursor);
    const response=await fetch(url,{headers:{"X-API-Key":apiKey,Accept:"application/json"},signal:AbortSignal.timeout(25000)});
    if(response.status===429)return json({error:"Quota Jobven atteint. La synchronisation reprendra après le renouvellement du quota.",pages,received:all.length,retryAfter:response.headers.get("retry-after")},429);
    if(!response.ok)return json({error:"Jobven a refusé la requête.",status:response.status,detail:(await response.text()).slice(0,500)},502);
    const result=await response.json();
    if(!Array.isArray(result.data))return json({error:"Réponse Jobven inattendue."},502);
    all.push(...result.data);
    pages++;
    cursor=result.meta?.nextCursor||null;
    if(page===0){
      const monthlyLimit=Number(response.headers.get("x-ratelimit-limit"))||300;
      const remaining=Number(response.headers.get("x-ratelimit-remaining"))||0;
      const resetAt=Number(response.headers.get("x-ratelimit-reset"))||Math.floor(Date.now()/1000)+30*86400;
      const runsRemaining=Math.max(1,Math.ceil((resetAt*1000-Date.now())/(6*60*60*1000)));
      pageSize=monthlyLimit<=2500?25:monthlyLimit<=10000?50:100;
      budget=Math.max(1,Math.min(pageSize*(maxPages-1)+1,Math.floor((remaining+1)/runsRemaining)));
    }
    if(!cursor||result.meta?.hasMore===false||all.length>=budget)break;
  }
  const unique=new Map<string,any>();
  for(const job of all){if(job?.id)unique.set(String(job.id),job);}
  const rows=[...unique.values()].map(mapJob).filter(Boolean);
  let inserted=0,autoApproved=0,rejected=0,pendingReview=0,duplicatesSkipped=0;
  for(let offset=0;offset<rows.length;offset+=100){
    const batch=rows.slice(offset,offset+100);
    const {data,error}=await supabaseAdmin.from("jobs").upsert(batch,{onConflict:"source_type,source_id",ignoreDuplicates:true}).select("id,source_id");
    if(error)return json({error:"Erreur lors de l'enregistrement Jobven.",detail:error.message,inserted},500);
    inserted+=data?.length||0;
    const sourceIds=batch.map((r:any)=>r.source_id);
    const {data:reviewable,error:fetchError}=await supabaseAdmin.from("jobs").select("id,source_id")
      .eq("source_type","partner").eq("status","pending").eq("charter_status","pending_review").in("source_id",sourceIds);
    if(fetchError)return json({error:"Impossible de charger les annonces à modérer.",detail:fetchError.message,inserted},500);
    const bySource=new Map(batch.map((r:any)=>[r.source_id,r]));
    const outcomes=await Promise.all((reviewable||[]).map(async(item:any)=>{
      const row:any=bySource.get(item.source_id);if(!row)return "skipped";
      const {error:flagError}=await supabaseAdmin.from("jobs").update({moderation_flags:row.moderation_flags}).eq("id",item.id);
      if(flagError)throw new Error(flagError.message);
      const blocked=row.moderation_flags.some((f:string)=>f.startsWith("BLOCAGE CHARTE"));
      const quality=row.moderation_flags.some((f:string)=>f.includes("page de présentation employeur"));
      if(quality&&!blocked)return "pending";
      const decision=blocked?"rejected":"approved";
      const note=blocked
        ?"Refus automatique : signal d'activité explicitement exclue détecté dans les métadonnées Jobven."
        :"Prévalidation automatique MIZAN : aucun signal d'activité exclue détecté dans les données disponibles. Ce contrôle automatisé n'est pas une certification religieuse ; vérifiez les missions et conditions chez l'employeur.";
      const {error}=await supabaseAdmin.rpc("review_mizan_imported_job",{p_job_id:item.id,p_decision:decision,p_note:note});
      if(error)throw new Error(error.message);
      return decision;
    }));
    autoApproved+=outcomes.filter(x=>x==="approved").length;
    rejected+=outcomes.filter(x=>x==="rejected").length;
    pendingReview+=outcomes.filter(x=>x==="pending").length;
  }
  return json({source:"Jobven",pages,received:all.length,unique:unique.size,prepared:rows.length,inserted,autoApproved,rejected,pendingReview,totalAvailable,attribution:"Jobven",message:"Offres France importées. Les intitulés courants sont traduits en français ; les autres restent dans leur langue d'origine. Les offres sans signal d'exclusion sont prévalidées automatiquement, sans certification religieuse."});

 }catch(error){return json({error:error instanceof Error?error.message:"Erreur inattendue."},500);}
});
