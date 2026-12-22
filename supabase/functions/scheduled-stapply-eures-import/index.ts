import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { asyncBufferFromUrl, parquetMetadataAsync, parquetReadObjects } from "npm:hyparquet@1.35.3";
import { compressors } from "npm:hyparquet-compressors@1.1.5";
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json"}});
const clean=(v:unknown)=>String(v??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const txt=(v:unknown)=>String(v??"").replace(/<[^>]*>/g," ").replace(/&nbsp;/gi," ").replace(/&amp;/gi,"&").replace(/&quot;/gi,'"').replace(/&#39;|&apos;/gi,"'").replace(/\s+/g," ").trim();
const html=(v:unknown)=>txt(String(v??"").replace(/<script[\s\S]*?<\/script>/gi," ").replace(/<style[\s\S]*?<\/style>/gi," ").replace(/<br\s*\/?>/gi,"\n").replace(/<\/(p|div|li|h[1-6])>/gi,"\n"));
const dateIso=(v:any)=>{if(!v)return null;const d=new Date(v);return Number.isNaN(d.getTime())?null:d.toISOString()};
const safeHttps=(v:any)=>{try{const u=new URL(String(v||""));return u.protocol==="https:"?u.href:""}catch{return ""}};
const normalizedUrl=(v:string)=>{try{const u=new URL(v);u.search="";u.hash="";u.pathname=u.pathname.replace(/\/apply\/?$/i,"").replace(/\/+$/,"");return u.href.toLowerCase()}catch{return v.toLowerCase()}};
function contract(v:string){const x=clean(v);if(/apprent|altern/.test(x))return ["Alternance",v];if(/intern|stage/.test(x))return ["Stage",v];if(/permanent|full time|fulltime|indefinite|cdi/.test(x))return ["CDI",v||"CDI"];if(/fixed term|temporary|contract|cdd/.test(x))return ["CDD",v];if(/part time/.test(x))return ["Temps partiel",v];if(/freelance|independent contractor/.test(x))return ["Freelance",v];return ["Autre",v||"Contrat à préciser"]}
function cleanEuresDescription(v:any){return html(v).replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,"[adresse e-mail masquée]").replace(/\b(?:tel(?:ephone)?|phone|téléphone)\s*[:\-]?\s*\+?[\d\s().-]{7,}/gi,"[téléphone masqué]").replace(/\s+/g," ").trim()}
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
const SOURCE="EURES · Stapply CC0";
const CHUNK=20000;
Deno.serve(async(req:Request)=>{
 if(req.method!=="POST")return json({error:"Méthode non autorisée"},405);
 try{
  const supabase=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}});
  const body=await req.json().catch(()=>({}));
  const {data:authorized,error:authError}=await supabase.rpc("validate_mizan_import_token",{p_token:String(body.token||"")});
  if(authError||authorized!==true)return json({error:"Accès refusé"},401);
  const now=new Date(),nowIso=now.toISOString();
  let {data:state,error:stateError}=await supabase.from("mizan_source_sync_state").select("*").eq("source_name","Stapply:eures").maybeSingle();
  if(stateError)return json({error:"Lecture du curseur EURES impossible",detail:stateError.message},500);
  if(!state){const init=await supabase.from("mizan_source_sync_state").insert({source_name:"Stapply:eures",cursor:JSON.stringify({offset:0,scan_started_at:nowIso}),backfill_complete:false,updated_at:nowIso}).select("*").single();if(init.error)return json({error:"Initialisation du curseur EURES impossible",detail:init.error.message},500);state=init.data}
  const completedAt=state.last_run_started_at?new Date(state.last_run_started_at).getTime():0;
  if(state.backfill_complete&&completedAt>0&&now.getTime()-completedAt<20*60*60*1000)return json({skipped:true,message:"Le snapshot EURES a déjà été parcouru aujourd'hui."});
  let cursor:any={offset:0,scan_started_at:nowIso};try{cursor=JSON.parse(String(state.cursor||"{}"))}catch{}
  if(state.backfill_complete||!Number.isFinite(Number(cursor.offset))){cursor={offset:0,scan_started_at:nowIso}}
  if(!cursor.scan_started_at)cursor.scan_started_at=nowIso;
  const offset=Number(cursor.offset);
  const file=await asyncBufferFromUrl({url:"https://storage.stapply.ai/jobs/v1/eures/jobs.parquet"});
  const metadata=await parquetMetadataAsync(file);
  const totalRows=Number(metadata.num_rows);
  if(offset>=totalRows){
   let closed=0;
   for(let i=0;i<100;i++){const r=await supabase.rpc("close_stale_mizan_source_jobs",{p_source_name:SOURCE,p_scan_started_at:String(cursor.scan_started_at),p_limit:5000});if(r.error)return json({error:"Nettoyage des anciennes offres EURES impossible",detail:r.error.message},500);const n=Number(r.data||0);closed+=n;if(n===0)break}
   const done=await supabase.from("mizan_source_sync_state").update({cursor:"0",backfill_complete:true,last_run_started_at:nowIso,updated_at:nowIso}).eq("source_name","Stapply:eures");
   if(done.error)return json({error:"Clôture du parcours EURES impossible",detail:done.error.message},500);
   return json({source:SOURCE,totalRows,offset,completed:true,closed});
  }
  const end=Math.min(offset+CHUNK,totalRows);
  const rows=await parquetReadObjects({file,compressors,rowStart:offset,rowEnd:end,columns:["global_id","url","title","company","location","country_iso","region","is_remote","salary_summary","salary_min","salary_max","salary_currency","employment_type","department","team","description","posted_at","source_updated_at","apply_url","fetched_at","application_deadline","experience","job_category","is_stale"]});
  const eligible=rows.filter((x:any)=>{
   const loc=String(x.location||"");
   const country=String(x.country_iso||"").toUpperCase();
   const france=country==="FR"||/\bFrance\b|\bFrankreich\b/i.test(loc);
   const remote=Boolean(x.is_remote)&&/France|Europe|Worldwide|Global|EMEA|Anywhere/i.test(loc);
   const deadline=x.application_deadline?new Date(x.application_deadline):null;
   const description=cleanEuresDescription(x.description||"");
   return (france||remote)&&x.is_stale!==true&&(!deadline||Number.isNaN(deadline.getTime())||deadline.getTime()>=now.getTime())&&x.title&&description.length>=80&&safeHttps(x.apply_url||x.url);
  });
  const existingUrls:string[]=[];
  for(let start=0;start<20000;start+=1000){
   const page=await supabase.from("jobs").select("source_url").neq("source_name",SOURCE).in("status",["active","pending"]).order("id",{ascending:true}).range(start,start+999);
   if(page.error)return json({error:"Lecture des offres existantes impossible",detail:page.error.message},500);
   existingUrls.push(...(page.data||[]).map((x:any)=>normalizedUrl(String(x.source_url||""))).filter(Boolean));
   if((page.data||[]).length<1000)break;
  }
  const urlSet=new Set(existingUrls),seen=new Set<string>(),newRows:any[]=[],currentIds:string[]=[];
  let duplicateSkipped=0;
  for(const x of eligible){
   const sourceId="stapply:eures:"+String(x.global_id||x.url);
   const sourceUrl=safeHttps(x.apply_url)||safeHttps(x.url);
   const norm=normalizedUrl(sourceUrl);
   if(urlSet.has(norm)||seen.has(norm)){duplicateSkipped++;continue}
   seen.add(norm);urlSet.add(norm);currentIds.push(sourceId);
   const description=cleanEuresDescription(x.description||"");
   const category=String(x.job_category||x.department||x.team||"Secteur à préciser");
   const ct=contract(String(x.employment_type||""));
   const salary=x.salary_summary||((x.salary_min||x.salary_max)?[x.salary_min,x.salary_max].filter(Boolean).join("–")+" "+String(x.salary_currency||""):"Non communiqué");
   const f=flags({title:x.title,description,company:x.company,sector:category,department:x.department});
   newRows.push({employer_id:null,company_name:String(x.company||"Employeur non renseigné").slice(0,240),title:String(x.title).slice(0,240),description:description.slice(0,30000),city:String(x.location||x.region||"France · localisation à confirmer").slice(0,180),contract_type:ct[0],contract_label:ct[1],salary_text:String(salary).slice(0,140),activity_sector:category.slice(0,160),remote_possible:Boolean(x.is_remote),entry_level:/entry|junior|intern|graduate|debutant/i.test(clean(String(x.title)+" "+String(x.experience||""))),dress_code_policy:"",dress_code_status:"not_provided",status:"pending",source_type:"partner",source_name:SOURCE,source_id:sourceId,source_url:sourceUrl,source_updated_at:dateIso(x.source_updated_at||x.posted_at||x.fetched_at),source_status:"active",source_status_checked_at:nowIso,company_activity:category,products_services:"",mission_details:description.slice(0,3000),application_deadline:dateIso(x.application_deadline),moderation_flags:f,charter_status:"pending_review"});
  }
  for(let i=0;i<currentIds.length;i+=200){const ids=currentIds.slice(i,i+200);const r=await supabase.from("jobs").update({source_status:"active",source_status_checked_at:nowIso}).eq("source_name",SOURCE).in("source_id",ids).in("status",["active","pending"]);if(r.error)return json({error:"Mise à jour des offres EURES existantes impossible",detail:r.error.message},500)}
  let inserted=0;
  for(let i=0;i<newRows.length;i+=200){const r=await supabase.from("jobs").upsert(newRows.slice(i,i+200),{onConflict:"source_type,source_id",ignoreDuplicates:true}).select("id");if(r.error)return json({error:"Import EURES impossible",detail:r.error.message},500);inserted+=(r.data||[]).length}
  let approved=0,rejected=0;
  for(let i=0;i<8;i++){const r=await supabase.rpc("review_mizan_imported_jobs_batch",{p_source_name:SOURCE,p_limit:5000});if(r.error)return json({error:"Modération en lot EURES impossible",detail:r.error.message},500);const d=r.data||{};const a=Number(d.approved||0),rej=Number(d.rejected||0);approved+=a;rejected+=rej;if(a+rej===0)break}
  const complete=end>=totalRows;
  if(complete){
   let closed=0;
   for(let i=0;i<100;i++){const r=await supabase.rpc("close_stale_mizan_source_jobs",{p_source_name:SOURCE,p_scan_started_at:String(cursor.scan_started_at),p_limit:5000});if(r.error)return json({error:"Nettoyage des anciennes offres EURES impossible",detail:r.error.message},500);const n=Number(r.data||0);closed+=n;if(n===0)break}
  }
  const saved=await supabase.from("mizan_source_sync_state").upsert({source_name:"Stapply:eures",cursor:complete?"0":JSON.stringify({offset:end,scan_started_at:String(cursor.scan_started_at)}),backfill_complete:complete,last_run_started_at:complete?nowIso:state.last_run_started_at,updated_at:nowIso},{onConflict:"source_name"});
  if(saved.error)return json({error:"Enregistrement du curseur EURES impossible",detail:saved.error.message},500);
  return json({source:SOURCE,totalRows,offset,end,rowsRead:rows.length,eligible:eligible.length,inserted,duplicateSkipped,approved,rejected,completed:complete,license:"CC0 1.0; Eurostat NUTS CC BY 4.0",updatedAt:nowIso});
 }catch(e){return json({error:e instanceof Error?e.message:String(e)},500)}
});