import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json"}});
const value=(x:any)=>x&&typeof x==="object"&&"value" in x?x.value:null;
const clean=(v:unknown)=>String(v??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const safeHttps=(v:any)=>{try{const u=new URL(String(v||""));return u.protocol==="https:"?u.href:""}catch{return ""}};
const iso=(v:any)=>{if(!v)return null;const d=new Date(v);return Number.isNaN(d.getTime())?null:d.toISOString()};
const normalizedUrl=(v:string)=>{try{const u=new URL(v);u.search="";u.hash="";u.pathname=u.pathname.replace(/\/+$/,"");return u.href.toLowerCase()}catch{return v.toLowerCase()}};
function contractType(v:any){const c=clean(v);if(/apprent|altern/.test(c))return "Alternance";if(/intern|stage/.test(c))return "Stage";if(/permanent|full.?time|regular|cdi/.test(c))return "CDI";if(/fixed.?term|temporary|seasonal|contract|cdd/.test(c))return "CDD";if(/part.?time/.test(c))return "Temps partiel";if(/freelance|contractor/.test(c))return "Freelance";return "Autre"}
function flags(j:any){
 const co=clean(j.company),title=clean(j.title),ctx=clean(j.title+" "+j.company+" "+j.source),all=clean(j.title+" "+j.company+" "+j.sector+" "+j.source);
 const out:string[]=[];
 const block=(label:string,re:RegExp)=>{if(re.test(all))out.push("BLOCAGE CHARTE — activité exclue détectée : "+label)};
 block("banque / crédit / riba",/\b(bank|banks|banking|banque|banques|riba|credit|credits|loan|loans|lending|mortgage|mortgages|pret a interet|prets a interet|interest based|interest bearing|conventional finance)\b/);
 block("PayPal / paiement financier",/\bpaypal\b/);
 block("alcool",/\b(alcohol|beer|wine|spirits|brewery|distillery|winery|diageo|pernod ricard|heineken|carlsberg|alcool|biere|vin|spiritueux)\b/);
 block("tabac / nicotine",/\b(tobacco|cigarette|vape|vaping|nicotine|tabac)\b/);
 block("jeux d'argent",/\b(casino|gambling|betting|sportsbook|wager|lottery|pari sportifs|jeux d argent)\b/);
 block("armement",/\b(weapon|firearm|ammunition|arms manufacturer|military weapons|armement|armes|munitions)\b/);
 block("porc",/\b(pork|bacon|ham|porc|charcuterie)\b/);
 block("contenu adulte",/\b(porn|pornography|adult content|escort service|pornographie)\b/);
 block("musique / industrie musicale",/\b(music|musician|musicians|musical|musique|musicien|musicienne|dj|disc jockey|record label|recording studio|music production|music producer|music teacher|music school|music publisher|music licensing|concert promoter|tour manager|beatmaker|singer|songwriter|composer|chanteur|chanteuse|studio d enregistrement|production musicale|professeur de musique|ecole de musique|label musical|edition musicale|sacem|spotify|deezer|sony music|universal music|warner music|believe music|live nation)\b/);
 block("grande distribution / supermarché",/\b(carrefour|auchan|lidl|aldi|e leclerc|leclerc|intermarche|monoprix|franprix|super u|u express|netto|cora|grocery store|supermarket|hypermarket|grande distribution)\b/);
 const review:Array<[string,RegExp]>=[
  ["Finance / fintech à examiner",/\b(fintech|financial services|financial institution|insurance|investment|investissement|crypto|cryptocurrency|payments|payment processor|asset management|wealth management|brokerage|assurance|assureur|courtier en assurance)\b/],
  ["Défense / sécurité à examiner",/\b(military|defense|defence|aerospace|defense contractor)\b/]
 ];
 for(const [label,re] of review)if(re.test(ctx)&&!out.some(x=>x.startsWith(label)))out.push(label);
 return [...new Set(out)];
}
function parseJob(j:any,nowIso:string){
 if(j.currentness!=="current"||j.stale===true)return null;
 const locs=(Array.isArray(j.locations)?j.locations:[]).map((x:any)=>value(x)).filter((x:any)=>x&&String(x.country||"").toUpperCase()==="FR");
 if(!locs.length)return null;
 const postings=(Array.isArray(j.postings)?j.postings:[]).filter((p:any)=>p.posting_status==="listed");
 const p=postings.find((x:any)=>String(value(x.location)?.country||"").toUpperCase()==="FR"&&safeHttps(value(x.application_url)||value(x.posting_url)))||
         postings.find((x:any)=>safeHttps(value(x.application_url)||value(x.posting_url)));
 if(!p)return null;
 const sourceUrl=safeHttps(value(p.application_url)||value(p.posting_url));
 if(!sourceUrl)return null;
 const title=String(value(j.title)||"").trim(),company=String(value(j.employer_name)||"").trim();
 if(!title||!company)return null;
 const loc=value(p.location)||locs[0]||{};
 const city=[loc.city,loc.state,loc.region].filter(Boolean).join(", ")||[locs[0]?.city,locs[0]?.region].filter(Boolean).join(", ")||"France";
 const sd=p.source_data||{};
 const employment=String(sd.employment_type||"");
 const pay=value(p.pay)||{};
 const salary=pay.min!=null||pay.max!=null?[pay.min,pay.max].filter(x=>x!=null).join("–")+" "+String(pay.currency||"")+(pay.interval?"/"+pay.interval:""):"Non communiqué";
 const source=String(p.source||"site carrière");
 const updated=iso(j.job_updated_at||p.last_completed_fetch_at||p.first_seen_at)||nowIso;
 const moderation=flags({title,company,source});
 return {
  employer_id:null,company_name:company.slice(0,240),title:title.slice(0,240),
  description:"La description complète et les missions sont consultables sur l’annonce d’origine de l’employeur.",
  city:String(city).slice(0,180),contract_type:contractType(employment),contract_label:employment.slice(0,120)||"Contrat à préciser",
  salary_text:salary.slice(0,140),activity_sector:"Secteur à préciser",
  remote_possible:String(value(j.work_arrangement)||"").toLowerCase()==="remote"||String(value(j.work_arrangement)||"").toLowerCase()==="hybrid",
  entry_level:/entry|junior|intern|graduate|debutant/i.test(title+" "+employment),
  dress_code_policy:"",dress_code_status:"not_provided",status:"pending",source_type:"partner",
  source_name:"Headcount Labs · "+source,source_id:"headcount:"+String(j.job_id),source_url:sourceUrl,
  source_updated_at:updated,source_status:"active",source_status_checked_at:nowIso,
  company_activity:"Activité à vérifier auprès de l’employeur",products_services:"",
  mission_details:"Consultez les missions détaillées sur le site de candidature de l’employeur.",
  moderation_flags:moderation,charter_status:"pending_review"
 };
}
Deno.serve(async(req:Request)=>{
 if(req.method!=="POST")return json({error:"Méthode non autorisée"},405);
 try{
  const supabase=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}});
  const body=await req.json().catch(()=>({}));
  const {data:authorized,error:authError}=await supabase.rpc("validate_mizan_import_token",{p_token:String(body.token||"")});
  if(authError||authorized!==true)return json({error:"Accès refusé"},401);
  const apiKey=Deno.env.get("HEADCOUNT_API_KEY");
  if(!apiKey)return json({skipped:true,reason:"HEADCOUNT_API_KEY is not configured; no external request made."});
  const {data:lock,error:lockError}=await supabase.rpc("claim_mizan_import_lock",{p_lock_name:"headcount-import",p_lease_seconds:240});
  if(lockError)return json({error:"Verrouillage de l’import Headcount impossible",detail:lockError.message},500);
  if(lock!==true)return json({skipped:true,reason:"Un import Headcount est déjà en cours."});
  const headers={Authorization:"Bearer "+apiKey,Accept:"application/json"};
  const now=new Date(),nowIso=now.toISOString(),monthStart=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),1)).toISOString();
  const usageUrl="https://api.headcountlabs.com/v1/usage/analytics?"+new URLSearchParams({from:monthStart,to:nowIso});
  const usageResponse=await fetch(usageUrl,{headers,signal:AbortSignal.timeout(15000)});
  if(!usageResponse.ok)return json({error:"Impossible de vérifier le quota gratuit Headcount; import stoppé par sécurité.",status:usageResponse.status},502);
  const usage=await usageResponse.json();
  if(!Array.isArray(usage.data))return json({error:"Réponse de quota Headcount illisible; aucun enregistrement demandé."},502);
  const used=usage.data.reduce((sum:number,row:any)=>sum+Number(row.returned_records??(Number(row.job_records_returned||0)+Number(row.company_records_returned||0))),0);
  const FREE_CAP=98000;
  const remaining=Math.max(0,FREE_CAP-used);
  if(remaining<=0)return json({skipped:true,reason:"Plafond de sécurité gratuit atteint. Aucun dépassement payant ne sera demandé.",used,freeSafetyCap:FREE_CAP});
  const stateName="Headcount:FR";
  let {data:state,error:stateError}=await supabase.from("mizan_source_sync_state").select("*").eq("source_name",stateName).maybeSingle();
  if(stateError)return json({error:"Lecture du curseur Headcount impossible",detail:stateError.message},500);
  let cursor:string|null=null,backfillComplete=false,lastRefreshAt="";
  if(state?.cursor){try{const parsed=JSON.parse(String(state.cursor));cursor=parsed.cursor||null;backfillComplete=Boolean(parsed.backfill_complete);lastRefreshAt=String(parsed.last_refresh_at||"")}catch{}}
  const refreshing=backfillComplete;
  const refreshOnly=refreshing&&lastRefreshAt&&now.getTime()-new Date(lastRefreshAt).getTime()<24*60*60*1000;
  if(refreshOnly)return json({skipped:true,reason:"Backfill France terminé; prochaine actualisation quotidienne non échue.",used,remaining});
  const countUrl="https://api.headcountlabs.com/v1/jobs/count?"+new URLSearchParams({country:"FR",currentness:"current",stale:"false",has_application_url:"true"});
  let franceCount:number|null=null;
  if(!state){
   const countResponse=await fetch(countUrl,{headers,signal:AbortSignal.timeout(20000)});
   if(!countResponse.ok)return json({error:"Comptage gratuit des offres françaises impossible",status:countResponse.status},502);
   const countPayload=await countResponse.json();franceCount=Number(countPayload.count||0);
  }
  const params=new URLSearchParams({
   country:"FR",currentness:"current",stale:"false",has_application_url:"true",
   limit:String(Math.min(250,remaining)),
   fields:"job_id,currentness,stale,employer_name,title,work_arrangement,locations,job_updated_at,postings",
   include:"source_data"
  });
  if(cursor&&!backfillComplete)params.set("cursor",cursor);
  const response=await fetch("https://api.headcountlabs.com/v1/jobs?"+params.toString(),{headers,signal:AbortSignal.timeout(45000)});
  if(response.status===429)return json({skipped:true,reason:"Headcount a refusé la page (quota ou limite de débit). Aucun nouvel essai payant.",used,status:429,detail:"Réessayer au prochain passage."});
  if(!response.ok)return json({error:"Lecture des offres Headcount impossible",status:response.status,detail:(await response.text()).slice(0,800)},502);
  const payload=await response.json(),jobs=Array.isArray(payload.data)?payload.data:[];
  const parsed=jobs.map((j:any)=>parseJob(j,nowIso)).filter(Boolean);
  const urls=[...new Set(parsed.map((x:any)=>x.source_url))];
  const existingUrls:string[]=[];
  for(let i=0;i<urls.length;i+=200){
   const found=await supabase.from("jobs").select("source_url").in("source_url",urls.slice(i,i+200)).in("status",["active","pending"]);
   if(found.error)return json({error:"Déduplication Headcount impossible",detail:found.error.message},500);
   existingUrls.push(...(found.data||[]).map((x:any)=>normalizedUrl(String(x.source_url||""))));
  }
  const seen=new Set(existingUrls);
  const newRows=parsed.filter((x:any)=>!seen.has(normalizedUrl(x.source_url)));
  const existingIds=parsed.map((x:any)=>x.source_id);
  if(existingIds.length){
   const updated=await supabase.from("jobs").update({source_status:"active",source_status_checked_at:nowIso}).eq("source_type","partner").in("source_id",existingIds).in("status",["active","pending"]);
   if(updated.error)return json({error:"Actualisation des annonces Headcount existantes impossible",detail:updated.error.message},500);
  }
  let inserted=0;const insertedRows:any[]=[];
  for(let i=0;i<newRows.length;i+=100){
   const saved=await supabase.from("jobs").upsert(newRows.slice(i,i+100),{onConflict:"source_type,source_id",ignoreDuplicates:true}).select("id,source_name,moderation_flags");
   if(saved.error)return json({error:"Import des annonces Headcount impossible",detail:saved.error.message},500);
   inserted+=(saved.data||[]).length;insertedRows.push(...(saved.data||[]));
  }
  let approved=0,rejected=0,pendingReview=0;
  const reviewable=insertedRows.filter((row:any)=>{const f=Array.isArray(row.moderation_flags)?row.moderation_flags:[];return f.length===0||f.some((x:string)=>x.startsWith("BLOCAGE CHARTE"));});
  for(let i=0;i<reviewable.length;i+=20){
   const results=await Promise.all(reviewable.slice(i,i+20).map(async(row:any)=>{
    const f=Array.isArray(row.moderation_flags)?row.moderation_flags:[];
    const blocked=f.some((x:string)=>x.startsWith("BLOCAGE CHARTE"));
    const decision=blocked?"rejected":"approved";
    const result=await supabase.rpc("review_mizan_imported_job",{p_job_id:row.id,p_decision:decision,p_note:blocked?"Refus automatique MIZAN : activité explicitement exclue détectée dans les métadonnées publiques Headcount Labs.":"Prévalidation automatique MIZAN à partir des métadonnées publiques Headcount Labs. La description reste chez l’employeur. Ce contrôle n’est pas une certification religieuse ; vérifiez les missions et les activités de l’employeur."});
    return {error:result.error,decision};
   }));
   const failed=results.find((x:any)=>x.error);if(failed)return json({error:"Modération MIZAN Headcount impossible",detail:failed.error.message},500);
   approved+=results.filter((x:any)=>x.decision==="approved").length;rejected+=results.filter((x:any)=>x.decision==="rejected").length;
  }
  pendingReview=insertedRows.length-reviewable.length;
  const nextCursor=payload.next_cursor||null;
  const done=refreshing||!nextCursor;
  const nextState={cursor:refreshing||done?null:nextCursor,backfill_complete:done,last_refresh_at:done?nowIso:"",snapshot_watermark:payload.snapshot_watermark||null};
  const stateSave=await supabase.from("mizan_source_sync_state").upsert({source_name:stateName,cursor:JSON.stringify(nextState),backfill_complete:done,last_run_started_at:nowIso,updated_at:nowIso},{onConflict:"source_name"});
  if(stateSave.error)return json({error:"Enregistrement du curseur Headcount impossible",detail:stateSave.error.message},500);
  return json({source:"Headcount Labs · France",count:franceCount,usedBefore:used,freeSafetyCap:FREE_CAP,remainingBefore:remaining,received:jobs.length,eligible:parsed.length,duplicates:parsed.length-newRows.length,inserted,approved,rejected,pendingReview,backfillComplete:done,nextPage:Boolean(nextCursor),snapshot:payload.snapshot_watermark||null,license:"ODbL 1.0; employer descriptions not imported",updatedAt:nowIso});
 }catch(e){return json({error:e instanceof Error?e.message:String(e)},500)}
});