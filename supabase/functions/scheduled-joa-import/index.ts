import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const json=(x:unknown,s=200)=>new Response(JSON.stringify(x),{status:s,headers:{"Content-Type":"application/json"}});
const clean=(v:unknown)=>String(v??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const html=(v:unknown)=>String(v??"").replace(/<script[\s\S]*?<\/script>/gi," ").replace(/<style[\s\S]*?<\/style>/gi," ").replace(/<[^>]*>/g," ").replace(/&nbsp;/gi," ").replace(/&amp;/gi,"&").replace(/&quot;/gi,'"').replace(/&#39;|&apos;/gi,"'").replace(/\s+/g," ").trim();
const safeHttps=(v:any)=>{try{const u=new URL(String(v||""));return u.protocol==="https:"?u.href:""}catch{return ""}};
const iso=(v:any)=>{if(!v)return null;const d=new Date(v);return Number.isNaN(d.getTime())?null:d.toISOString()};
const normalizedUrl=(v:string)=>{try{const u=new URL(v);u.search="";u.hash="";u.pathname=u.pathname.replace(/\/+$/,"");return u.href.toLowerCase()}catch{return v.toLowerCase()}};
function contractType(j:any){
 const c=Array.isArray(j.contract_category)?j.contract_category.map((x:any)=>String(x).toLowerCase()):[];
 if(c.includes("apprenticeship"))return "Alternance";
 if(c.includes("internship"))return "Stage";
 if(c.includes("permanent"))return "CDI";
 if(c.includes("fixed_term")||c.includes("seasonal")||c.includes("project_based"))return "CDD";
 return "Autre";
}
function flags(j:any){
 const co=clean([j.company,j.sector,j.department].join(" ")),td=clean(j.title+" "+j.description),all=co+" "+td,reviewContext=co+" "+clean(j.title),out:string[]=[];
 const bank=/\b(banks?|banking|banques?|banquier|riba|credits?|loans?|lending|mortgages?|prets?|emprunts?|credit unions?)\b|consumer finance|mortgage lending|interest based|interest bearing|conventional banking|conventional finance/;
 const banks=/\b(barclays|hsbc|jpmorgan|deutsche bank|santander|bnp paribas|societe generale|credit agricole|natwest|lloyds|citigroup|bank of america|wells fargo|la banque postale|caisse d epargne|banque populaire|credit mutuel|lcl|boursobank|fortuneo|bforbank|monabanq|hello bank)\b/;
 if(bank.test(co+" "+clean(j.title))||banks.test(co))out.push("BLOCAGE CHARTE — banque, crédit, prêt à intérêts ou riba détecté");
 const hard:Array<[string,RegExp]>=[["alcool",/\b(alcohol|beer|wine|spirits|brewery|distillery|winery|diageo|pernod ricard|heineken|carlsberg|alcool|biere|vin|spiritueux)\b/],["tabac / nicotine",/\b(tobacco|cigarette|vape|vaping|nicotine|tabac)\b/],["jeux d'argent",/\b(casino|gambling|betting|sportsbook|wager|lottery|pari sportifs|jeux d argent)\b/],["armement",/\b(weapon|firearm|ammunition|arms manufacturer|military weapons|armement|armes|munitions)\b/],["porc",/\b(pork|bacon|ham|porc|charcuterie)\b/],["contenu adulte",/\b(porn|pornography|adult content|escort service|pornographie)\b/]];
 for(const [name,re] of hard)if(re.test(all))out.push("BLOCAGE CHARTE — activité exclue détectée : "+name);
 const review:Array<[string,RegExp]>=[["Finance / fintech à examiner",/\b(fintech|financial services|financial institution|insurance|investment|investissement|crypto|cryptocurrency|payments|payment processor|asset management|wealth management|brokerage|assurance (vie|auto|habitation|emprunteur|sante|iard)|assureur|courtier en assurance|gestionnaire en assurance|conseiller assurance|souscripteur assurance)\b/],["Alcool à examiner",/\b(beverage|boissons|alcohol|beer|wine|spirits|brewery|alcool|biere|vin)\b/],["Tabac / vapotage à examiner",/\b(tobacco|cigarette|vape|nicotine|tabac)\b/],["Jeux d'argent à examiner",/\b(casino|gambling|betting|sportsbook|pari|jeux d argent)\b/],["Armement / défense à examiner",/\b(military|weapon|firearm|ammunition|defense|defence|armement|armes)\b/],["Porc à examiner",/\b(pork|bacon|ham|porc|charcuterie)\b/]];
 for(const [name,re] of review){
  const target=name==="Finance / fintech à examiner"||name==="Armement / défense à examiner"?reviewContext:all;
  if(re.test(target)&&!out.includes(name))out.push(name);
 }
 return [...new Set(out)];
}
Deno.serve(async(req:Request)=>{
 if(req.method!=="POST")return json({error:"Méthode non autorisée"},405);
 try{
  const supabase=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}});
  const body=await req.json().catch(()=>({}));
  const {data:authorized,error:authError}=await supabase.rpc("validate_mizan_import_token",{p_token:String(body.token||"")});
  if(authError||authorized!==true)return json({error:"Accès refusé"},401);
  const apiKey=Deno.env.get("JOA_API_KEY");
  if(!apiKey)return json({skipped:true,reason:"JOA_API_KEY is not configured. No external API request was made."});
  const headers={Authorization:"Bearer "+apiKey,Accept:"application/json"};
  const meResponse=await fetch("https://api.jobopportunitiesapi.org/v1/me",{headers,signal:AbortSignal.timeout(15000)});
  if(!meResponse.ok)return json({error:"Clé JOA refusée ou indisponible",status:meResponse.status},meResponse.status);
  const me=await meResponse.json();
  const plan=String(me.plan||"").toLowerCase();
  if(!plan.includes("explore")&&plan!=="free")return json({skipped:true,reason:"Only the no-card Explore/free key is allowed; no paid plan will be used.",plan});
  if(me.status!=="active")return json({skipped:true,reason:"JOA key is not active."});
  const now=new Date(),nowIso=now.toISOString(),stateName="JOA:FR:employer_direct";
  let {data:state,error:stateError}=await supabase.from("mizan_source_sync_state").select("*").eq("source_name",stateName).maybeSingle();
  if(stateError)return json({error:"Lecture du curseur JOA impossible",detail:stateError.message},500);
  let stateCursor:any={mode:"seed",cursor:null,last_sync_at:nowIso};
  if(state?.cursor){try{stateCursor=JSON.parse(String(state.cursor))}catch{}}
  const seedMode=stateCursor.mode!=="incremental";
  const pageSize=20;
  const filterParams=new URLSearchParams({
   country:"FR",
   source_type:"ats,career_site,public_agency",
   language:"fr",
   has_description:"true",
   include_description:"true",
   limit:String(pageSize)
  });
  const estimateUrl="https://api.jobopportunitiesapi.org/v1/me/export-estimate?"+filterParams.toString();
  const estimateResponse=await fetch(estimateUrl,{headers,signal:AbortSignal.timeout(15000)});
  if(!estimateResponse.ok)return json({error:"Vérification du quota JOA impossible",status:estimateResponse.status},502);
  const estimateJson=await estimateResponse.json();
  const estimate=estimateJson.data||estimateJson;
  const remaining=Number(estimate.remaining_this_month??0);
  if(estimate.remaining_unlimited===true||remaining<=0)return json({skipped:true,reason:"No free monthly records remain. MIZAN will not use a paid allowance.",remaining});
  const allowed=Math.max(0,Math.min(pageSize,remaining));
  if(!allowed)return json({skipped:true,reason:"Monthly free allowance exhausted.",remaining});
  const params=new URLSearchParams(filterParams);
  params.set("limit",String(allowed));
  if(stateCursor.cursor)params.set("cursor",String(stateCursor.cursor));
  if(!seedMode)params.set("listed_after",String(stateCursor.last_sync_at||new Date(now.getTime()-24*60*60*1000).toISOString()));
  const response=await fetch("https://api.jobopportunitiesapi.org/v1/jobs?"+params.toString(),{headers,signal:AbortSignal.timeout(25000)});
  if(response.status===402)return json({skipped:true,reason:"JOA monthly record allowance reached. No paid upgrade will be attempted."});
  if(response.status===429)return json({retry:true,status:429,retryAfter:response.headers.get("Retry-After")});
  if(!response.ok)return json({error:"Import JOA impossible",status:response.status,detail:(await response.text()).slice(0,1000)},502);
  const payload=await response.json();
  const jobs=Array.isArray(payload.data)?payload.data:(Array.isArray(payload.jobs)?payload.jobs:[]);
  const nextCursor=payload.next_cursor||null,hasMore=Boolean(payload.has_more);
  const rows:any[]=[];
  for(const j of jobs){
   if(String(j.country||"").toUpperCase()!=="FR"||!["ats","career_site","public_agency"].includes(String(j.source_type||""))||!j.has_description||(j.country_confidence&&j.country_confidence!=="high"))continue;
   const sourceUrl=safeHttps(j.canonical_url||j.apply_url);
   const description=html(j.description||"");
   if(!sourceUrl||description.length<80)continue;
   const provider=String(j.provider||"");
   const attribution=String(j.attribution||"");
   const sourceLabel=attribution||provider||String(j.source||j.source_type||"Employer direct");
   const publicSource=attribution==="Emploi-Territorial"||attribution==="Choisir le service public"
    ? attribution
    : provider==="emploiterritorial"?"Emploi-Territorial"
    : provider==="choisirleservicepublic"?"Choisir le service public":null;
   const sourceName=publicSource||"JOA · "+sourceLabel;
   const company=String(j.company||"Employeur public").slice(0,240);
   const sector=String(j.category||j.esco_occupation_label||"Secteur à préciser").slice(0,160);
   const lastVerified=iso(j.last_verified_at||j.first_seen_at||j.posted_at)||nowIso;
   const posted=iso(j.posted_at);
   const note="\n\nSource : "+sourceLabel+". Dernière vérification à la source : "+lastVerified+". Données via Job Opportunities API.";
   const fullDescription=(description+note).slice(0,30000);
   const seniority=Array.isArray(j.seniority)?j.seniority.join(" "):String(j.seniority||"");
   const salaryMin=j.salary_min??j.salary?.min??null,salaryMax=j.salary_max??j.salary?.max??null;
   const salaryCurrency=j.salary_currency||j.salary?.currency||"";
   const salaryPeriod=j.salary_period||j.salary?.period||"";
   const salaryText=(typeof j.salary_text==="string"&&j.salary_text)||(typeof j.salary==="string"&&j.salary)||((salaryMin!==null||salaryMax!==null)?[salaryMin,salaryMax].filter(x=>x!==null&&x!==undefined).join("–")+" "+salaryCurrency+(salaryPeriod?"/"+salaryPeriod:""):"Non communiqué");
   const flagsFound=flags({company,title:j.title,description,sector,department:""});
   rows.push({
    employer_id:null,
    company_name:company,
    title:String(j.title||"").slice(0,240),
    description:fullDescription,
    city:String(j.location||j.city||j.region||"France · localisation à confirmer").slice(0,180),
    contract_type:contractType(j),
    contract_label:String(j.employment_type||((Array.isArray(j.contract_category)?j.contract_category.join(", "):"")||"Contrat à préciser")).slice(0,120),
    salary_text:String(salaryText).slice(0,140),
    activity_sector:sector,
    remote_possible:["remote","hybrid"].includes(String(j.remote||"").toLowerCase()),
    entry_level:/entry|junior|intern|graduate|debutant/i.test(seniority+" "+String(j.title||"")),
    dress_code_policy:"",
    dress_code_status:"not_provided",
    status:"pending",
    source_type:"partner",
    source_name:sourceName,
    source_id:"joa:"+String(j.id),
    source_url:sourceUrl,
    source_updated_at:lastVerified,
    application_deadline:iso(j.application_deadline||j.valid_through),
    source_status:"active",
    source_status_checked_at:nowIso,
    company_activity:String(j.industry||j.category||"Activité à vérifier"),
    products_services:"",
    mission_details:description.slice(0,3000),
    moderation_flags:flagsFound,
    charter_status:"pending_review"
   });
  }
  const urls=rows.map(x=>x.source_url);
  let existingUrls:string[]=[];
  if(urls.length){
   const existing=await supabase.from("jobs").select("source_url").in("source_url",urls).in("status",["active","pending"]);
   if(existing.error)return json({error:"Vérification des doublons JOA impossible",detail:existing.error.message},500);
   existingUrls=(existing.data||[]).map((x:any)=>normalizedUrl(String(x.source_url||"")));
  }
  const existingSet=new Set(existingUrls);
  const filtered=rows.filter(x=>!existingSet.has(normalizedUrl(x.source_url)));
  let inserted=0;
  for(let i=0;i<filtered.length;i+=100){
   const r=await supabase.from("jobs").upsert(filtered.slice(i,i+100),{onConflict:"source_type,source_id",ignoreDuplicates:true}).select("id,source_id");
   if(r.error)return json({error:"Enregistrement des offres JOA impossible",detail:r.error.message},500);
   inserted+=(r.data||[]).length;
  }
  const sourceIds=rows.map(x=>x.source_id);
  if(sourceIds.length){
   const seen=await supabase.from("jobs").update({source_status:"active",source_status_checked_at:nowIso}).eq("source_type","partner").in("source_id",sourceIds).in("status",["active","pending"]);
   if(seen.error)return json({error:"Actualisation des offres JOA existantes impossible",detail:seen.error.message},500);
  }
  const sourceNames=[...new Set(filtered.map(x=>x.source_name))];
  let approved=0,rejected=0;
  for(const sourceName of sourceNames){
   const r=await supabase.rpc("review_mizan_imported_jobs_batch",{p_source_name:sourceName,p_limit:100});
   if(r.error)return json({error:"Modération des offres JOA impossible",detail:r.error.message},500);
   approved+=Number(r.data?.approved||0);rejected+=Number(r.data?.rejected||0);
  }
  const nextState=seedMode
   ? {mode:hasMore&&nextCursor?"seed":"incremental",cursor:hasMore?nextCursor:null,last_sync_at:nowIso}
   : {mode:"incremental",cursor:hasMore&&nextCursor?nextCursor:null,last_sync_at:hasMore&&nextCursor?String(stateCursor.last_sync_at||nowIso):nowIso};
  const save=await supabase.from("mizan_source_sync_state").upsert({source_name:stateName,cursor:JSON.stringify(nextState),backfill_complete:nextState.mode==="incremental",last_run_started_at:nowIso,updated_at:nowIso},{onConflict:"source_name"});
  if(save.error)return json({error:"Enregistrement du curseur JOA impossible",detail:save.error.message},500);
  return json({source:"Job Opportunities API · employeurs directs France",plan,remainingBefore:remaining,seedMode,received:jobs.length,eligible:rows.length,duplicates:rows.length-filtered.length,inserted,approved,rejected,hasMore,nextCursor:Boolean(nextCursor),updatedAt:nowIso});
 }catch(e){return json({error:e instanceof Error?e.message:String(e)},500)}
});