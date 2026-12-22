import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json"}});
const clean=(v:unknown)=>String(v??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const txt=(v:unknown)=>String(v??"").replace(/<[^>]*>/g," ").replace(/&nbsp;/gi," ").replace(/&amp;/gi,"&").replace(/&quot;/gi,'"').replace(/&#39;|&apos;/gi,"'").replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(Number(n))).replace(/&#x([0-9a-f]+);/gi,(_,n)=>String.fromCodePoint(parseInt(n,16))).replace(/\s+/g," ").trim();
const html=(v:unknown)=>txt(String(v??"").replace(/<script[\s\S]*?<\/script>/gi," ").replace(/<style[\s\S]*?<\/style>/gi," ").replace(/<br\s*\/?>/gi,"\n").replace(/<\/(p|div|li|h[1-6])>/gi,"\n"));
const dateIso=(v:any)=>{if(!v)return null;const d=new Date(v);return Number.isNaN(d.getTime())?null:d.toISOString()};
const normalizedUrl=(v:string)=>{try{const u=new URL(v);u.search="";u.hash="";u.pathname=u.pathname.replace(/\/+$/,"");return u.href.toLowerCase()}catch{return v.toLowerCase()}};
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
const API="https://himalayas.app/jobs/api/search";
const PAGE_SIZE=20;
const PAGES_PER_RUN=20;
const delay=(ms:number)=>new Promise(resolve=>setTimeout(resolve,ms));
Deno.serve(async(req:Request)=>{
 if(req.method!=="POST")return json({error:"Méthode non autorisée"},405);
 try{
  const supabase=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}});
  const body=await req.json().catch(()=>({}));
  const {data:authorized,error:authError}=await supabase.rpc("validate_mizan_import_token",{p_token:String(body.token||"")});
  if(authError||authorized!==true)return json({error:"Accès refusé"},401);
  const {data:locked,error:lockError}=await supabase.rpc("claim_mizan_import_lock",{p_lock_name:"himalayas-jobs",p_lease_seconds:65});
  if(lockError)return json({error:"Verrouillage Himalayas impossible",detail:lockError.message},500);
  if(locked!==true)return json({skipped:true,message:"Un import Himalayas est déjà en cours."});
  const now=new Date(),nowIso=now.toISOString(),stateName="Himalayas:FR",sourceName="Himalayas";
  let {data:state,error:stateError}=await supabase.from("mizan_source_sync_state").select("*").eq("source_name",stateName).maybeSingle();
  if(stateError)return json({error:"Lecture du curseur Himalayas impossible",detail:stateError.message},500);
  if(!state){
   const init=await supabase.from("mizan_source_sync_state").insert({source_name:stateName,cursor:JSON.stringify({page:2,scan_started_at:nowIso}),backfill_complete:false,updated_at:nowIso}).select("*").single();
   if(init.error)return json({error:"Initialisation du curseur Himalayas impossible",detail:init.error.message},500);
   state=init.data;
  }
  let cursor:any={page:2,scan_started_at:nowIso};
  try{cursor=JSON.parse(String(state.cursor||"{}"))}catch{}
  const lastComplete=state.last_run_started_at?new Date(state.last_run_started_at).getTime():0;
  const fullScanDue=state.backfill_complete!==true||!lastComplete||now.getTime()-lastComplete>=20*60*60*1000;
  if(!fullScanDue)cursor={page:2,scan_started_at:nowIso};
  const scanStartedAt=fullScanDue?String(cursor.scan_started_at||nowIso):nowIso;
  const pages=fullScanDue?[1,...Array.from({length:PAGES_PER_RUN},(_,i)=>Number(cursor.page||2)+i)]:[1];
  const jobs:any[]=[],pageResults:any[]=[];
  let nextPage=Number(cursor.page||2),complete=false,rateLimited=false,totalCount:number|null=null;
  for(const page of pages){
   const u=new URL(API);u.searchParams.set("country","FR");u.searchParams.set("sort","recent");u.searchParams.set("ai_training","hide");u.searchParams.set("page",String(page));
   const response=await fetch(u,{headers:{Accept:"application/json","User-Agent":"MIZAN/1.0"},signal:AbortSignal.timeout(20000)});
   if(response.status===429){rateLimited=true;break}
   if(!response.ok)return json({error:"API Himalayas indisponible",status:response.status,page},502);
   const payload=await response.json();
   const pageJobs=Array.isArray(payload?.jobs)?payload.jobs:[];
   totalCount=Number(payload?.totalCount||0)||totalCount;
   pageResults.push({page,count:pageJobs.length});
   if(page===1){}else nextPage=page+1;
   if(pageJobs.length===0&&page!==1){complete=true;break}
   jobs.push(...pageJobs);
   if(page!==1)await delay(1400);
  }
  const rows:any[]=[],currentIds:string[]=[],candidateUrls:string[]=[];
  for(const j of jobs){
   const guid=String(j.guid||"").trim(),apply=String(j.applicationLink||"").trim();
   const title=txt(j.title),company=txt(j.companyName);
   const expiry=Number(j.expiryDate||0),published=Number(j.pubDate||0);
   if(!guid||!title||!company||!/^https:\/\//i.test(apply)||!/^https:\/\//i.test(guid))continue;
   if(expiry&&expiry*1000<=now.getTime())continue;
   const description=html(j.description||j.excerpt||"").slice(0,30000);
   if(description.length<40)continue;
   const restrictions=Array.isArray(j.locationRestrictions)?j.locationRestrictions:[];
   const location=restrictions.length?("Remote · "+(restrictions.includes("France")?"France":"Europe / pays éligibles")):"Remote · Worldwide";
   const categories=Array.isArray(j.categories)?j.categories:[];
   const parents=Array.isArray(j.parentCategories)?j.parentCategories:[];
   const sector=txt(parents[0]||categories[0]||"Remote");
   const employment=txt(j.employmentType||"");
   const emp=clean(employment);
   let contractType="Autre";
   if(/contractor/.test(emp))contractType="Freelance";
   else if(/temporary/.test(emp))contractType="CDD";
   else if(/intern/.test(emp))contractType="Stage";
   else if(/part time/.test(emp))contractType="Temps partiel";
   const salary=(j.minSalary||j.maxSalary)?[j.minSalary,j.maxSalary].filter((x:any)=>x!==null&&x!==undefined).join("–")+" "+String(j.currency||"")+" / "+String(j.salaryPeriod||"annual"):"Non communiqué";
   const sourceId="himalayas:"+guid;
   const f=flags({company,sector,department:parents.join(" "),title,description});
   rows.push({employer_id:null,company_name:company.slice(0,240),title:title.slice(0,240),description,city:location,contract_type:contractType,contract_label:employment||"Remote",salary_text:String(salary).slice(0,140),activity_sector:sector.slice(0,160),remote_possible:true,entry_level:(Array.isArray(j.seniority)&&j.seniority.some((x:string)=>clean(x)==="entry level"))||/junior|entry level|graduate|intern/i.test(clean(title)),dress_code_policy:"",dress_code_status:"not_provided",status:"pending",source_type:"partner",source_name:sourceName,source_id:sourceId,source_url:apply,source_updated_at:published?new Date(published*1000).toISOString():null,source_expires_at:expiry?new Date(expiry*1000).toISOString():null,source_status:"active",source_status_checked_at:nowIso,company_activity:"Remote employer",products_services:"",mission_details:description.slice(0,3000),moderation_flags:f,charter_status:"pending_review"});
   currentIds.push(sourceId);candidateUrls.push(normalizedUrl(apply));
  }
  let duplicateSkipped=0;
  if(candidateUrls.length){
   const existing:string[]=[];
   for(let i=0;i<candidateUrls.length;i+=500){
    const {data,error}=await supabase.rpc("find_existing_job_source_urls",{p_urls:candidateUrls.slice(i,i+500)});
    if(error)return json({error:"Déduplication Himalayas impossible",detail:error.message},500);
    existing.push(...(data||[]).map((x:any)=>String(x.source_url_normalized||"")));
   }
   const seen=new Set(existing);
   for(let i=rows.length-1;i>=0;i--){
    const norm=normalizedUrl(rows[i].source_url);
    if(seen.has(norm)){rows.splice(i,1);duplicateSkipped++}else seen.add(norm);
   }
  }
  let inserted=0;
  for(let i=0;i<rows.length;i+=100){
   const {data,error}=await supabase.from("jobs").upsert(rows.slice(i,i+100),{onConflict:"source_type,source_id",ignoreDuplicates:true}).select("id");
   if(error)return json({error:"Import Himalayas impossible",detail:error.message},500);
   inserted+=(data||[]).length;
  }
  for(let i=0;i<currentIds.length;i+=200){
   const {error}=await supabase.from("jobs").update({source_status:"active",source_status_checked_at:nowIso}).eq("source_name",sourceName).in("source_id",currentIds.slice(i,i+200)).in("status",["active","pending"]);
   if(error)return json({error:"Mise à jour des offres Himalayas existantes impossible",detail:error.message},500);
  }
  let approved=0,rejected=0,pendingReview:number|null=null;
  if(inserted>0){
   for(let i=0;i<4;i++){
    const {data,error}=await supabase.rpc("review_mizan_imported_jobs_batch",{p_source_name:sourceName,p_limit:500});
    if(error)return json({error:"Prévalidation Himalayas impossible",detail:error.message},500);
    const a=Number(data?.approved||0),r=Number(data?.rejected||0);approved+=a;rejected+=r;if(a+r===0)break;
   }
   const {count,error}=await supabase.from("jobs").select("id",{count:"exact",head:true}).eq("source_name",sourceName).eq("status","pending");
   if(error)return json({error:"Comptage des annonces Himalayas en attente impossible",detail:error.message},500);
   pendingReview=count||0;
  }
  let expiredClosed=0;
  if(fullScanDue&&complete){
   for(let i=0;i<10;i++){
    const {data,error}=await supabase.rpc("close_stale_stapply_source_jobs",{p_source_name:sourceName,p_scan_started_at:scanStartedAt,p_limit:5000});
    if(error)return json({error:"Fermeture des offres Himalayas périmées impossible",detail:error.message},500);
    const n=Number(data||0);expiredClosed+=n;if(n===0)break;
   }
  }
  if(fullScanDue){
   const stateCursor=complete?"0":JSON.stringify({page:nextPage,scan_started_at:scanStartedAt});
   const saved=await supabase.from("mizan_source_sync_state").upsert({source_name:stateName,cursor:stateCursor,backfill_complete:complete,last_run_started_at:complete?nowIso:state.last_run_started_at,updated_at:nowIso},{onConflict:"source_name"});
   if(saved.error)return json({error:"Enregistrement du curseur Himalayas impossible",detail:saved.error.message},500);
  }
  return json({source:sourceName,totalCount,pages:pageResults,received:jobs.length,eligible:rows.length,inserted,duplicateSkipped,approved,rejected,pendingReview,expiredClosed,fullScanDue,complete,rateLimited,nextPage,updatedAt:nowIso,license:"Public Himalayas API terms; MIZAN's own job board only"});
 }catch(e){return json({error:e instanceof Error?e.message:String(e)},500)}
});