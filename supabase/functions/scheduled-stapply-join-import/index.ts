import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { asyncBufferFromUrl, parquetReadObjects } from "npm:hyparquet@1.35.3";
import { compressors } from "npm:hyparquet-compressors@1.1.5";
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json"}});
const clean=(v:unknown)=>String(v??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const txt=(v:unknown)=>String(v??"").replace(/<[^>]*>/g," ").replace(/&nbsp;/gi," ").replace(/&amp;/gi,"&").replace(/&quot;/gi,'"').replace(/&#39;|&apos;/gi,"'").replace(/\s+/g," ").trim();
const html=(v:unknown)=>txt(String(v??"").replace(/<script[\s\S]*?<\/script>/gi," ").replace(/<style[\s\S]*?<\/style>/gi," ").replace(/<br\s*\/?>/gi,"\n").replace(/<\/(p|div|li|h[1-6])>/gi,"\n"));
function dateIso(v:any){if(!v)return null;const d=new Date(v);return Number.isNaN(d.getTime())?null:d.toISOString()}
function contract(v:string){const x=clean(v);if(/apprent|altern/.test(x))return ["Alternance",v];if(/intern|stage/.test(x))return ["Stage",v];if(/permanent|full time|fulltime|indefinite|cdi/.test(x))return ["CDI",v||"CDI"];if(/fixed term|temporary|contract|cdd/.test(x))return ["CDD",v];if(/part time/.test(x))return ["Temps partiel",v];if(/freelance|independent contractor/.test(x))return ["Freelance",v];return ["Autre",v||"Contrat à préciser"]}
function flags(j:any){
 const co=clean([j.company,j.sector,j.department].join(" ")),td=clean(j.title+" "+j.description),all=co+" "+td,out:string[]=[];
 const bank=/\b(banks?|banking|banques?|banquier|riba|credits?|loans?|lending|mortgages?|prets?|emprunts?|credit unions?)\b|consumer finance|mortgage lending|interest based|interest bearing|conventional banking|conventional finance/;
 const banks=/\b(barclays|hsbc|jpmorgan|deutsche bank|santander|bnp paribas|societe generale|credit agricole|natwest|lloyds|citigroup|bank of america|wells fargo|la banque postale|caisse d epargne|banque populaire|credit mutuel|lcl|boursobank|fortuneo|bforbank|monabanq|hello bank)\b/;
 if(bank.test(co+" "+clean(j.title))||banks.test(co))out.push("BLOCAGE CHARTE — banque, crédit, prêt à intérêts ou riba détecté");
 const hard:Array<[string,RegExp]>=[["alcool",/\b(alcohol|beer|wine|spirits|brewery|distillery|winery|diageo|pernod ricard|heineken|carlsberg|alcool|biere|vin|spiritueux)\b/],["tabac / nicotine",/\b(tobacco|cigarette|vape|vaping|nicotine|tabac)\b/],["jeux d'argent",/\b(casino|gambling|betting|sportsbook|wager|lottery|pari sportifs|jeux d argent)\b/],["armement",/\b(weapon|firearm|ammunition|arms manufacturer|military weapons|armement|armes|munitions)\b/],["porc",/\b(pork|bacon|ham|porc|charcuterie)\b/],["contenu adulte",/\b(porn|pornography|adult content|escort service|pornographie)\b/]];
 for(const [name,re] of hard)if(re.test(all))out.push("BLOCAGE CHARTE — activité exclue détectée : "+name);
 const review:Array<[string,RegExp]>=[["Finance / fintech à examiner",/\b(fintech|financial services|financial institution|insurance|assurance|investment|investissement|crypto|cryptocurrency|payments|payment processor|asset management|wealth management|brokerage)\b/],["Alcool à examiner",/\b(beverage|boissons|alcohol|beer|wine|spirits|brewery|alcool|biere|vin)\b/],["Tabac / vapotage à examiner",/\b(tobacco|cigarette|vape|nicotine|tabac)\b/],["Jeux d'argent à examiner",/\b(casino|gambling|betting|sportsbook|pari|jeux d argent)\b/],["Armement / défense à examiner",/\b(military|weapon|firearm|ammunition|defense|defence|armement|armes)\b/],["Porc à examiner",/\b(pork|bacon|ham|porc|charcuterie)\b/]];
 for(const [name,re] of review)if(re.test(all)&&!out.includes(name))out.push(name);
 return [...new Set(out)];
}
function safeHttps(v:any){try{const u=new URL(String(v||""));return u.protocol==="https:"?u.href:""}catch{return ""}}
Deno.serve(async(req:Request)=>{
 if(req.method!=="POST")return json({error:"Méthode non autorisée"},405);
 try{
  const supabase=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}});
  const body=await req.json().catch(()=>({}));
  const {data:authorized,error:authError}=await supabase.rpc("validate_mizan_import_token",{p_token:String(body.token||"")});
  if(authError||authorized!==true)return json({error:"Accès refusé"},401);
  const now=new Date(),nowIso=now.toISOString();
  const url="https://storage.stapply.ai/jobs/v1/join_com/jobs.parquet";
  const file=await asyncBufferFromUrl({url});
  const data=await parquetReadObjects({file,compressors,columns:["global_id","url","title","company","location","country_iso","region","is_remote","salary_summary","employment_type","department","team","description","posted_at","apply_url","fetched_at","application_deadline","experience","job_category","source_updated_at","is_stale"]});
  const eligible=data.filter((x:any)=>{
   const loc=String(x.location||"");
   const country=String(x.country_iso||"").toUpperCase();
   const france=country==="FR";
   const remote=Boolean(x.is_remote)&&/France|Europe|Worldwide|Global|EMEA|Anywhere/i.test(loc);
   const deadline=x.application_deadline?new Date(x.application_deadline):null;
   return (france||remote)&&x.is_stale!==true&&(!deadline||Number.isNaN(deadline.getTime())||deadline.getTime()>=now.getTime())&&x.title&&x.company&&safeHttps(x.apply_url||x.url);
  });
  const {data:existing,error:existingError}=await supabase.from("jobs").select("id,source_id,status").eq("source_name","Stapply · JOIN").range(0,9999);
  if(existingError)return json({error:"Lecture des offres JOIN existantes impossible",detail:existingError.message},500);
  const currentIds=new Set(eligible.map((x:any)=>"stapply:join_com:"+String(x.global_id||x.url)));
  const existingRows=existing||[];
  const present=existingRows.filter((x:any)=>currentIds.has(String(x.source_id))).map((x:any)=>x.id);
  const missing=existingRows.filter((x:any)=>!currentIds.has(String(x.source_id))&&(x.status==="active"||x.status==="pending")).map((x:any)=>x.id);
  for(let i=0;i<present.length;i+=200){const r=await supabase.from("jobs").update({source_status:"active",source_status_checked_at:nowIso}).in("id",present.slice(i,i+200));if(r.error)return json({error:"Actualisation des offres JOIN impossible",detail:r.error.message},500)}
  for(let i=0;i<missing.length;i+=200){const r=await supabase.from("jobs").update({status:"closed",source_status:"closed",source_status_checked_at:nowIso,updated_at:nowIso}).in("id",missing.slice(i,i+200));if(r.error)return json({error:"Fermeture des offres JOIN expirées impossible",detail:r.error.message},500)}
  const existingSet=new Set(existingRows.map((x:any)=>String(x.source_id)));
  const rows:any[]=[];
  for(const x of eligible){
   const id=String(x.global_id||x.url);
   const sourceId="stapply:join_com:"+id;
   if(existingSet.has(sourceId))continue;
   const sourceUrl=safeHttps(x.apply_url)||safeHttps(x.url);
   const description=html(x.description||"");
   const type=String(x.employment_type||"");
   const ct=contract(type);
   const salary=String(x.salary_summary||"Non communiqué");
   const category=String(x.job_category||x.department||x.team||"Secteur à préciser");
   const f=flags({title:x.title,description,company:x.company,sector:category,department:x.department});
   rows.push({employer_id:null,company_name:String(x.company).slice(0,240),title:String(x.title).slice(0,240),description:description.slice(0,30000),city:String(x.location||"France · localisation à confirmer").slice(0,180),contract_type:ct[0],contract_label:ct[1],salary_text:salary.slice(0,140),activity_sector:category.slice(0,160),remote_possible:Boolean(x.is_remote),entry_level:/entry|junior|intern|graduate|debutant/i.test(clean(String(x.title)+" "+String(x.experience||""))),dress_code_policy:"",dress_code_status:"not_provided",status:"pending",source_type:"partner",source_name:"Stapply · JOIN",source_id:sourceId,source_url:sourceUrl,source_updated_at:dateIso(x.source_updated_at||x.posted_at||x.fetched_at),source_status:"active",source_status_checked_at:nowIso,company_activity:category,products_services:"",mission_details:description.slice(0,3000),moderation_flags:f,charter_status:"pending_review"});
  }
  let inserted:any[]=[];
  for(let i=0;i<rows.length;i+=200){const r=await supabase.from("jobs").upsert(rows.slice(i,i+200),{onConflict:"source_type,source_id",ignoreDuplicates:true}).select("id,moderation_flags");if(r.error)return json({error:"Import JOIN impossible",detail:r.error.message},500);inserted.push(...(r.data||[]))}
  let approved=0,rejected=0,pendingReview=0;
  const {data:reviewQueue,error:reviewQueueError}=await supabase.from("jobs").select("id,moderation_flags").eq("source_name","Stapply · JOIN").eq("status","pending").limit(1000);
  if(reviewQueueError)return json({error:"Lecture de la file de validation JOIN impossible",detail:reviewQueueError.message},500);
  for(const row of reviewQueue||[]){const f=Array.isArray(row.moderation_flags)?row.moderation_flags:[];const blocked=f.some((x:string)=>x.startsWith("BLOCAGE CHARTE"));const decision=blocked?"rejected":f.length===0?"approved":"pending_review";if(decision==="pending_review"){pendingReview++;continue}const r=await supabase.rpc("review_mizan_imported_job",{p_job_id:row.id,p_decision:decision,p_note:blocked?"Refus automatique MIZAN : activité explicitement exclue détectée dans les données publiques de l'employeur.":"Prévalidation automatique MIZAN à partir des données publiques Stapply CC0 / JOIN. Ce contrôle n'est pas une certification religieuse ; vérifiez les missions et conditions auprès de l'employeur."});if(r.error)return json({error:"Validation des offres JOIN impossible",detail:r.error.message},500);if(blocked)rejected++;else approved++}
  return json({source:"Stapply · JOIN",snapshotRows:data.length,eligible:eligible.length,existingUpdated:present.length,expiredClosed:missing.length,inserted:inserted.length,approved,rejected,pendingReview,license:"CC0 1.0",updatedAt:nowIso});
 }catch(e){return json({error:e instanceof Error?e.message:String(e)},500)}
});