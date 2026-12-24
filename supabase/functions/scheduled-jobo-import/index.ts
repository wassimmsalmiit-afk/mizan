import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...corsHeaders,"Content-Type":"application/json"}});
const supabaseAdmin=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}});
function textValue(value:unknown):string{
 if(Array.isArray(value))return value.map(textValue).filter(Boolean).join(" · ");
 if(value==null||typeof value==="object")return "";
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
  // Les banques conventionnelles et les métiers de crédit/prêt sont exclus sans validation manuelle.
  // Les accents sont déjà normalisés dans les champs analysés.
  const explicitBankOrRiba = /\b(banks?|banking|banques?|banquier|riba|credits?|loans?|lending|mortgages?|prets?|emprunts?|credit unions?)\b|courtier en (credits?|prets?)|consumer finance|consumer lending|mortgage lending|interest[ -]based|interest[ -]bearing|conventional banking|conventional finance/;
  const knownConventionalBanks = /\b(barclays|hsbc|jpmorgan|deutsche bank|santander|bnpparibas|bnp paribas|societe generale|credit agricole|natwest|lloyds|citigroup|bank of america|wells fargo|la banque postale|caisse d.epargne|banque populaire|credit mutuel|lcl|boursobank|fortuneo|bforbank|monabanq|hello bank)\b/;
  const bankingContext = clean([
    job.jobTitle, job.title, companyAndSector, job.industry, job.occupationalCategory, job.category,
  ].filter(Boolean).join(" "));
  if (explicitBankOrRiba.test(bankingContext) || knownConventionalBanks.test(bankingContext)) {
    flags.push("BLOCAGE CHARTE — banque, crédit, prêt à intérêts ou riba détecté");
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
      ? clean([job.jobTitle, job.title, job.companyName || job.company || job.hiringOrganization?.name, companyAndSector, job.industry, job.occupationalCategory, job.category].filter(Boolean).join(" "))
      : label.startsWith("Armement")
        ? companyAndTitle
        : companyAndSector + " " + allText;
    if (pattern.test(haystack) && !flags.includes(label)) flags.push(label);
  }
  return flags;
}

function httpsUrl(value:unknown):string|null{
 try{const u=new URL(textValue(value));return u.protocol==="https:"?u.toString():null}catch{return null}
}
function mapJob(job:any){
 const id=textValue(job.id),title=textValue(job.title),company=textValue(job.company?.name);
 if(!id||!title||!company)return null;
 const locations=Array.isArray(job.locations)?job.locations:[];
 const place=locations.find((x:any)=>/^(fr|france)$/i.test(textValue(x.country)))||locations[0]||{};
 const city=[textValue(place.city),textValue(place.region)].filter(Boolean).join(", ")
   ||(job.workplace_type==="remote"?"Télétravail · France":"France · localisation à confirmer");
 const category=textValue(job.occupation?.category||job.occupation?.subcategory||job.company?.industries?.[0]||"Autre / à préciser");
 const employment=textValue(job.employment_type).toLowerCase().replace(/[^a-z]+/g,"_").replace(/^_+|_+$/g,"");
 const contractLabel=({full_time:"Temps plein",part_time:"Temps partiel",contract:"Contrat",internship:"Stage",temporary:"Temporaire",freelance:"Freelance"} as Record<string,string>)[employment]||"Non renseigné";
 const contractType=employment==="internship"?"Stage":employment==="part_time"?"Temps partiel":employment==="freelance"?"Freelance":"Autre";
 const compensation=job.compensation||{};
 const amount=[compensation.min,compensation.max].filter((x:any)=>x!==null&&x!==undefined).map((x:any)=>Number(x).toLocaleString("fr-FR")).join("–");
 const salary=amount?[amount,textValue(compensation.currency),textValue(compensation.period)].filter(Boolean).join(" "):"Non communiqué";
 const description=textValue(job.description||job.summary||"Descriptif non communiqué.")
  .replace(/<[^>]*>/g," ")
  .replace(/!\[[^\]]*\]\([^)]*\)/g,"")
  .replace(/\[([^\]]+)\]\([^)]*\)/g,"$1")
  .replace(/(^|\n)\s{0,3}#{1,6}\s*/g,"$1")
  .replace(/[*_~\`]/g,"")
  .replace(/\r/g,"")
  .replace(/\n{3,}/g,"\n\n").trim();
 const updated=textValue(job.updated_at||job.date_posted||job.created_at);
 const normalizedForReview={
  title,jobTitle:title,company,companyName:company,
  industry:[category,...(job.company?.industries||[])],
  jobIndustry:[category,...(job.company?.industries||[])],
  description,jobDescription:description,jobExcerpt:textValue(job.summary),
  category,occupationalCategory:category,
 };
 const flags=reviewFlags(normalizedForReview);
 return {
  employer_id:null,company_name:company.slice(0,240),title:title.slice(0,240),
  description:description.slice(0,30000),city:city.slice(0,180),
  contract_type:contractType,contract_label:contractLabel,salary_text:salary.slice(0,140),
  activity_sector:category.slice(0,160),remote_possible:["remote","hybrid"].includes(textValue(job.workplace_type).toLowerCase()),
  entry_level:/entry|intern/i.test(textValue(job.experience_level)),
  dress_code_policy:"",dress_code_status:"not_provided",
  status:"pending",source_type:"partner",source_name:"Jobo",source_id:"jobo:"+id,
  source_url:httpsUrl(job.apply_url)||httpsUrl(job.listing_url),
  source_updated_at:updated?new Date(updated).toISOString():null,
  company_activity:textValue(job.company?.summary).slice(0,4000),
  products_services:Array.isArray(job.company?.industries)?job.company.industries.map(textValue).filter(Boolean).join(" · ").slice(0,1000):"",
  mission_details:textValue(job.summary).slice(0,3000),
  moderation_flags:flags,charter_status:"pending_review",
 };
}
async function closeExpiredJobs(apiKey:string,state:any,runStartedAt:string){
 if(!state.expired_cursor&&state.last_expired_sync_at&&Date.now()-new Date(state.last_expired_sync_at).getTime()<6*60*60*1000)return {closed:0,hasMore:false,skipped:true};
 const expiredSince=state.last_expired_sync_at||new Date(Date.now()-86400000).toISOString();
 const url=new URL("https://connect.jobo.world/api/jobs/expired");
 url.searchParams.set("expired_since",expiredSince);
 url.searchParams.set("batch_size","10000");
 if(state.expired_cursor)url.searchParams.set("cursor",state.expired_cursor);
 const response=await fetch(url,{headers:{"X-Api-Key":apiKey,Accept:"application/json"},signal:AbortSignal.timeout(30000)});
 if(!response.ok)return {error:"Expired jobs endpoint",status:response.status,detail:(await response.text()).slice(0,300)};
 const result=await response.json();
 const ids=Array.isArray(result.job_ids)?result.job_ids.map((id:string)=>"jobo:"+id):[];
 let closed=0;
 for(let i=0;i<ids.length;i+=500){
  const {data,error}=await supabaseAdmin.rpc("close_mizan_imported_jobs",{p_source_ids:ids.slice(i,i+500)});
  if(error)return {error:"Fermeture des offres expirées impossible",detail:error.message};
  closed+=Number(data||0);
 }
 const hasMore=Boolean(result.has_more);
 const nextCursor=result.next_cursor||null;
 if(hasMore&&!nextCursor)return {error:"Curseur manquant pour poursuivre le nettoyage des offres expirées."};
 if(!hasMore&&!result.synced_through)return {error:"Checkpoint synced_through absent de la réponse Jobo."};
 const patch=hasMore
  ?{expired_cursor:nextCursor,last_expired_sync_at:expiredSince,updated_at:new Date().toISOString()}
  :{expired_cursor:null,last_expired_sync_at:result.synced_through,updated_at:new Date().toISOString()};
 const {error:updateError}=await supabaseAdmin.from("mizan_source_sync_state").update(patch).eq("source_name","Jobo");
 if(updateError)return {error:"État de synchronisation des expirations impossible à enregistrer",detail:updateError.message};
 return {closed,hasMore};
}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:corsHeaders});
 if(req.method!=="POST")return json({error:"Méthode non autorisée."},405);
 try{
  const payload=await req.json().catch(()=>({}));
  const token=String(payload?.token||"");
  const {data:authorized,error:authError}=await supabaseAdmin.rpc("validate_mizan_import_token",{p_token:token});
  if(authError||authorized!==true)return json({error:"Accès refusé."},401);
  const commercialEnabled=Deno.env.get("JOBO_COMMERCIAL_ENABLED")==="true";
  if(!commercialEnabled)return json({source:"Jobo",configured:true,paused:true,message:"Import Jobo suspendu jusqu'à confirmation du premier rechargement du portefeuille ou d'un abonnement Jobo."});
  const apiKey=Deno.env.get("JOBO_API_KEY");
  if(!apiKey)return json({source:"Jobo",configured:false,message:"En attente de la clé JOBO_API_KEY dans les secrets Supabase."});
  const runStartedAt=new Date().toISOString();
  let {data:syncState,error:stateError}=await supabaseAdmin.from("mizan_source_sync_state").select("*").eq("source_name","Jobo").maybeSingle();
  if(stateError)return json({error:"Lecture de l'état Jobo impossible.",detail:stateError.message},500);
  if(!syncState){
   const initial={source_name:"Jobo",cursor:null,backfill_complete:false,last_run_started_at:null,expired_cursor:null,last_expired_sync_at:new Date(Date.now()-86400000).toISOString(),updated_at:runStartedAt};
   const created=await supabaseAdmin.from("mizan_source_sync_state").insert(initial).select("*").single();
   if(created.error)return json({error:"Initialisation de la synchronisation Jobo impossible.",detail:created.error.message},500);
   syncState=created.data;
  }
  const expiry=await closeExpiredJobs(apiKey,syncState,runStartedAt);
  if(expiry.error)return json(expiry,502);
  const backfill=!syncState.backfill_complete;
  const lastRun=syncState.last_run_started_at?new Date(new Date(syncState.last_run_started_at).getTime()-15*60000).toISOString():null;
  let cursor:string|null=syncState.cursor||null;
  let pages=0,received=0,inserted=0,approved=0,rejected=0,pendingReview=0;
  let hasMore=false;
  for(let page=0;page<1;page++){
   const body:any=cursor?{cursor}:{locations:[{country:"FR"}],batch_size:500,description_format:"markdown",stable_scan:true};
   if(!cursor&&!backfill&&lastRun)body.updated_after=lastRun;
   const response=await fetch("https://connect.jobo.world/api/jobs/feed",{
    method:"POST",headers:{"X-Api-Key":apiKey,"Content-Type":"application/json",Accept:"application/json"},
    body:JSON.stringify(body),signal:AbortSignal.timeout(120000)
   });
   if(response.status===402)return json({source:"Jobo",paused:true,message:"Crédits Jobo épuisés. Les offres déjà importées restent disponibles ; la synchronisation reprendra après ajout de crédits ou activation d'un forfait.",received,inserted,closed:expiry.closed||0},402);
   if(response.status===503)return json({error:"Jobo est temporairement indisponible.",retryAfter:response.headers.get("retry-after")||"5",received,inserted},503);
   if(!response.ok)return json({error:"Erreur API Jobo.",status:response.status,detail:(await response.text()).slice(0,500),received,inserted},502);
   const result=await response.json();
   if(!Array.isArray(result.jobs))return json({error:"Réponse Jobo inattendue.",received,inserted},502);
   received+=result.jobs.length;
   const rows=result.jobs.map(mapJob).filter(Boolean);
   for(let offset=0;offset<rows.length;offset+=100){
    const batch=rows.slice(offset,offset+100);
    const {data:newRows,error:insertError}=await supabaseAdmin.from("jobs")
      .upsert(batch,{onConflict:"source_type,source_id",ignoreDuplicates:true}).select("source_id");
    if(insertError)return json({error:"Enregistrement des offres Jobo impossible.",detail:insertError.message,received,inserted},500);
    const sourceIds=(newRows||[]).map((row:any)=>row.source_id);
    inserted+=sourceIds.length;
    if(sourceIds.length){
     const {data:reviewResult,error:reviewError}=await supabaseAdmin.rpc("review_mizan_jobo_batch",{p_source_ids:sourceIds});
     if(reviewError)return json({error:"Modération automatique des offres Jobo impossible.",detail:reviewError.message,received,inserted},500);
     approved+=Number(reviewResult?.approved||0);
     rejected+=Number(reviewResult?.rejected||0);
     pendingReview+=Number(reviewResult?.pending||0);
    }
   }
   pages++;
   cursor=result.next_cursor||null;
   hasMore=Boolean(result.has_more);
   const patch=hasMore
    ?{cursor,updated_at:new Date().toISOString()}
    :{cursor:null,backfill_complete:true,last_run_started_at:runStartedAt,updated_at:new Date().toISOString()};
   const {error:saveStateError}=await supabaseAdmin.from("mizan_source_sync_state").update(patch).eq("source_name","Jobo");
   if(saveStateError)return json({error:"Sauvegarde du curseur Jobo impossible.",detail:saveStateError.message,received,inserted},500);
   if(!hasMore)break;
  }
  return json({source:"Jobo",mode:backfill?"backfill":"incremental",pages,received,inserted,approved,rejected,pendingReview,closed:expiry.closed||0,hasMore,backfillComplete:!hasMore||syncState.backfill_complete,attribution:"Jobo",message:"Offres France synchronisées dans MIZAN. Les annonces sont examinées automatiquement selon la charte ; les offres fermées sont retirées."});
 }catch(error){return json({error:error instanceof Error?error.message:"Erreur inattendue."},500);}
});
