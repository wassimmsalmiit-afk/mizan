import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { asyncBufferFromUrl, parquetMetadataAsync, parquetReadObjects } from "npm:hyparquet@1.35.3";
import { compressors } from "npm:hyparquet-compressors@1.1.5";
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json"}});
const safeUnicode=(v:unknown)=>{const s=String(v??"");let out="";for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);if(c>=0xd800&&c<=0xdbff){const n=s.charCodeAt(i+1);if(n>=0xdc00&&n<=0xdfff){out+=s[i]+s[i+1];i++;}else out+="�";}else if(c>=0xdc00&&c<=0xdfff)out+="�";else out+=s[i];}return out;};
const clean=(v:unknown)=>safeUnicode(v).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const txt=(v:unknown)=>safeUnicode(v).replace(/<[^>]*>/g," ").replace(/&nbsp;/gi," ").replace(/&amp;/gi,"&").replace(/&quot;/gi,'"').replace(/&#39;|&apos;/gi,"'").replace(/\s+/g," ").trim();
const html=(v:unknown)=>txt(String(v??"").replace(/<script[\s\S]*?<\/script>/gi," ").replace(/<style[\s\S]*?<\/style>/gi," ").replace(/<br\s*\/?>/gi,"\n").replace(/<\/(p|div|li|h[1-6])>/gi,"\n"));
function dateIso(v:any){if(!v)return null;const d=new Date(v);return Number.isNaN(d.getTime())?null:d.toISOString()}
function contract(v:string,title:string=""){const x=clean(v),t=clean(title);if(/apprent|altern/.test(t)||/apprent|altern/.test(x))return ["Alternance",v||"Alternance détectée dans le titre"];if(/intern|stage/.test(x))return ["Stage",v];if(/permanent|full time|fulltime|indefinite|cdi/.test(x))return ["CDI",v||"CDI"];if(/fixed term|temporary|contract|cdd/.test(x))return ["CDD",v];if(/part time/.test(x))return ["Temps partiel",v];if(/freelance|independent contractor/.test(x))return ["Freelance",v];return ["Autre",v||"Contrat à préciser"]}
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
function safeHttps(v:any){try{const u=new URL(String(v||""));return u.protocol==="https:"?u.href:""}catch{return ""}}
function normalizedUrl(v:string){try{const u=new URL(v);u.search="";u.hash="";u.pathname=u.pathname.replace(/\/apply\/?$/i,"").replace(/\/+$/,"");return u.href.toLowerCase()}catch{return v.toLowerCase()}}
const SOURCES=[{id:"softgarden",label:"Softgarden"},{id:"personio",label:"Personio"},{id:"eures",label:"EURES (lieux Eurostat NUTS CC BY 4.0)"},{id:"bundesagentur",label:"Bundesagentur für Arbeit"},{id:"breezy",label:"Breezy"},{id:"bamboohr",label:"BambooHR"},{id:"workday",label:"Workday"},{id:"successfactors",label:"SAP SuccessFactors"},{id:"oracle",label:"Oracle Recruiting Cloud"},{id:"smartrecruiters",label:"SmartRecruiters"},{id:"phenom",label:"Phenom"},{id:"builtin",label:"Built In"},{id:"pandape",label:"Pandapé"},{id:"beisen",label:"Beisen"},{id:"greenhouse",label:"Greenhouse"},{id:"manatal",label:"Manatal"},{id:"careerplug",label:"CareerPlug"},{id:"paycom",label:"Paycom"},{id:"paylocity",label:"Paylocity"},{id:"teamtailor",label:"Teamtailor"},{id:"workable",label:"Workable"},{id:"ukg",label:"UKG"},{id:"jazzhr",label:"JazzHR"},{id:"zoho_recruit",label:"Zoho Recruit"},{id:"eightfold",label:"Eightfold"},{id:"dayforce",label:"Dayforce"},{id:"talentbrew",label:"TalentBrew"},{id:"applitrack",label:"AppliTrack"},{id:"gupy",label:"Gupy"},{id:"ashby",label:"Ashby"},{id:"moka",label:"Moka"},{id:"recruitee",label:"Recruitee"},{id:"lever",label:"Lever"},{id:"avature",label:"Avature"},{id:"hrmos",label:"HRMOS"},{id:"hireology",label:"Hireology"},{id:"wintalent",label:"Wintalent"},{id:"cornerstone",label:"Cornerstone"},{id:"adp",label:"ADP"},{id:"talentsoft",label:"Talentsoft"},{id:"career_site",label:"Career Site"},{id:"clearcompany",label:"ClearCompany"},{id:"isolved_hire",label:"isolved Hire"},{id:"applicantpro",label:"ApplicantPro"},{id:"feishu_hire",label:"Feishu Hire"},{id:"taleo_enterprise",label:"Taleo Enterprise"},{id:"catsone",label:"CATS"},{id:"join_com",label:"JOIN"},{id:"hiringthing",label:"HiringThing"},{id:"pinpoint",label:"Pinpoint"},{id:"rippling",label:"Rippling"},{id:"darwinbox",label:"Darwinbox"},{id:"bite",label:"Bite"},{id:"keka",label:"Keka"},{id:"jobvite",label:"Jobvite"},{id:"herp",label:"HERP"},{id:"rexx",label:"rexx"},{id:"magnit",label:"Magnit"},{id:"pageup",label:"PageUp"},{id:"bizneo",label:"Bizneo"},{id:"taleo",label:"Taleo Business Edition"},{id:"peopleadmin",label:"PeopleAdmin"},{id:"onlyfy",label:"onlyfy"},{id:"recruiterbox",label:"Recruiterbox"},{id:"teaching_vacancies",label:"Teaching Vacancies"},{id:"paradox_olivia",label:"Paradox Olivia"},{id:"jobsch",label:"jobs.ch"},{id:"jobs_cz",label:"Jobs.cz"},{id:"wanted",label:"Wanted"},{id:"jobberman",label:"Jobberman"},{id:"varbi",label:"Varbi"},{id:"ycombinator",label:"Y Combinator"},{id:"brightermonday",label:"BrighterMonday"},{id:"comeet",label:"Comeet"},{id:"greeting",label:"Greeting"},{id:"ninehire",label:"Ninehire"},{id:"talentio",label:"Talentio"},{id:"emploitic",label:"Emploitic"},{id:"wellfound",label:"Wellfound"},{id:"pingan",label:"Pingan"},{id:"gem",label:"Gem"},{id:"tiktok",label:"TikTok"},{id:"hiretrue",label:"HireTrue"},{id:"jobtoolz",label:"Jobtoolz"},{id:"beisen_legacy",label:"Beisen legacy"},{id:"brassring",label:"Brassring"},{id:"onapply",label:"Onapply"},{id:"reachmee",label:"Reachmee"},{id:"google",label:"Google"},{id:"gusto",label:"Gusto"},{id:"gr8people",label:"GR8 People"},{id:"coveto",label:"Coveto"},{id:"applicantstack",label:"ApplicantStack"},{id:"meta",label:"Meta"},{id:"bytedance",label:"ByteDance"},{id:"jd",label:"JD.com"},{id:"getonbrd",label:"Get on Board"},{id:"uber",label:"Uber"},{id:"homerun",label:"Homerun"},{id:"dvinci",label:"d.vinci"},{id:"mercor",label:"Mercor"},{id:"shopify",label:"Shopify"},{id:"bending_spoons",label:"Bending Spoons"},{id:"programathor",label:"ProgramaThor"},{id:"manfred",label:"Manfred"},{id:"jobbankca",label:"Job Bank Canada"},{id:"paycor",label:"Paycor"},{id:"arbetsformedlingen",label:"Arbetsförmedlingen"},{id:"amazon",label:"Amazon"},{id:"tesla",label:"Tesla"},{id:"apple",label:"Apple"},{id:"taiwanjobs",label:"Taiwanjobs"},{id:"betterteam",label:"Betterteam"},{id:"recruiterflow",label:"Recruiterflow"},{id:"edjoin",label:"EdJoin"},{id:"paradox",label:"Paradox"},{id:"getonbrd",label:"Get on Board"}];
const PRIORITY_IDS=["workday","successfactors","oracle","smartrecruiters","phenom","teamtailor","workable","greenhouse","pandape","manatal","careerplug","paylocity","bamboohr","dayforce","eightfold","ukg","paycom","jazzhr","zoho_recruit","gupy","moka","recruitee","lever","ashby","avature","hrmos","hireology","cornerstone","adp","talentsoft","clearcompany","isolved_hire","applicantpro","feishu_hire","taleo_enterprise","catsone","hiringthing","pinpoint","rippling","darwinbox","bite","keka","jobvite","magnit","pageup","bizneo","taleo","peopleadmin","onlyfy","recruiterbox","teaching_vacancies","paradox_olivia","varbi","comeet","talentio","recruiterflow","breezy","personio","softgarden","coveto","homerun","hiretrue","applicantstack","meta","bytedance","jd","uber","amazon","tesla","apple","taiwanjobs","betterteam","shopify","bending_spoons","programathor","manfred","jobbankca","paycor","arbetsformedlingen","builtin","wellfound","ycombinator","getonbrd"];
const MAIN_SOURCES=SOURCES.filter(src=>!PRIORITY_IDS.includes(src.id));
const CHUNK=2000;
Deno.serve(async(req:Request)=>{
 if(req.method!=="POST")return json({error:"Méthode non autorisée"},405);
 try{
  const supabase=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}});
  const body=await req.json().catch(()=>({}));
  const {data:authorized,error:authError}=await supabase.rpc("validate_mizan_import_token",{p_token:String(body.token||"")});
  if(authError||authorized!==true)return json({error:"Accès refusé"},401);
  const {data:lockAcquired,error:lockError}=await supabase.rpc("claim_mizan_import_lock",{p_lock_name:"stapply-priority",p_lease_seconds:35});
  if(lockError)return json({error:"Verrouillage de l'import Stapply impossible",detail:lockError.message},500);
  if(lockAcquired!==true)return json({skipped:true,message:"Un autre import Stapply est déjà en cours."});
  const now=new Date(),nowIso=now.toISOString();
  let selected:any=null,selectedState:any=null,scanStartedAt=nowIso,offset=0;
  for(const src of SOURCES.filter(src=>PRIORITY_IDS.includes(src.id)).sort((a,b)=>PRIORITY_IDS.indexOf(a.id)-PRIORITY_IDS.indexOf(b.id))){
   const sourceName="Stapply · "+src.label;
   let {data:st,error:stErr}=await supabase.from("mizan_source_sync_state").select("*").eq("source_name","StapplyPriority:"+src.id).maybeSingle();
   if(stErr)return json({error:"Lecture du curseur Stapply impossible",detail:stErr.message},500);
   if(!st){const init=await supabase.from("mizan_source_sync_state").insert({source_name:"StapplyPriority:"+src.id,cursor:JSON.stringify({offset:0,scan_started_at:nowIso}),backfill_complete:false,updated_at:nowIso}).select("*").single();if(init.error)return json({error:"Initialisation du curseur Stapply impossible",detail:init.error.message},500);st=init.data;}
   const completedAt=st.last_run_started_at?new Date(st.last_run_started_at).getTime():0;
   if(st.backfill_complete&&completedAt>0&&now.getTime()-completedAt<20*60*60*1000)continue;
   if(st.backfill_complete){st.cursor=JSON.stringify({offset:0,scan_started_at:nowIso});st.backfill_complete=false;}
   let cursor:any={offset:0,scan_started_at:nowIso};try{cursor=JSON.parse(String(st.cursor||"{}"));}catch{}
   if(!Number.isFinite(Number(cursor.offset)))cursor.offset=0;
   if(!cursor.scan_started_at)cursor.scan_started_at=nowIso;
   selected=src;selectedState=st;offset=Number(cursor.offset);scanStartedAt=String(cursor.scan_started_at);break;
  }
  if(!selected)return json({skipped:true,message:"Tous les flux Stapply ont été parcourus récemment."});
  const sourceName="Stapply · "+selected.label;
  const closeStaleBatch=async()=>{
   let closed=0,more=false;
   for(let i=0;i<20;i++){
    const {data,error}=await supabase.rpc("close_stale_stapply_source_jobs",{p_source_name:sourceName,p_scan_started_at:scanStartedAt,p_limit:5000});
    if(error)throw new Error("Nettoyage des anciennes offres impossible: "+error.message);
    const n=Number(data||0);closed+=n;
    if(n===0){more=false;break;}
    if(i===19)more=true;
   }
   return {closed,more};
  };
  const url="https://storage.stapply.ai/jobs/v1/"+selected.id+"/jobs.parquet";
  const file=await asyncBufferFromUrl({url});
  const metadata=await parquetMetadataAsync(file);
  const totalRows=Number(metadata.num_rows);
  if(offset>=totalRows){
   const cleanup=await closeStaleBatch();
   if(cleanup.more){
    const pending=await supabase.from("mizan_source_sync_state").update({cursor:JSON.stringify({offset:totalRows,scan_started_at:scanStartedAt}),backfill_complete:false,updated_at:nowIso}).eq("source_name","StapplyPriority:"+selected.id);
    if(pending.error)return json({error:"Enregistrement du nettoyage restant impossible",detail:pending.error.message},500);
    return json({source:sourceName,totalRows,offset,completed:false,cleanupPending:true,expiredClosed:cleanup.closed});
   }
   const done=await supabase.from("mizan_source_sync_state").update({cursor:"0",backfill_complete:true,last_run_started_at:nowIso,updated_at:nowIso}).eq("source_name","StapplyPriority:"+selected.id);
   if(done.error)return json({error:"Clôture du parcours Stapply impossible",detail:done.error.message},500);
   return json({source:sourceName,totalRows,offset,completed:true,expiredClosed:cleanup.closed});
  }
  const end=Math.min(offset+CHUNK,totalRows);
  const rows=await parquetReadObjects({file,compressors,rowStart:offset,rowEnd:end,columns:["global_id","url","title","company","location","country_iso","region","is_remote","salary_summary","salary_min","salary_max","salary_currency","employment_type","department","team","description","posted_at","source_updated_at","apply_url","fetched_at","application_deadline","experience","job_category","is_stale"]});
  const eligible=rows.filter((x:any)=>{
   const loc=String(x.location||"");
   const country=String(x.country_iso||"").toUpperCase();
   const france=country==="FR"||/\bFrance\b|\bFrankreich\b/i.test(loc);
   const remote=Boolean(x.is_remote)&&/France|Europe|Worldwide|Global|EMEA|Anywhere/i.test(loc);
   const deadline=x.application_deadline?new Date(x.application_deadline):null;
   const description=html(x.description||"");
   return (france||remote)&&x.is_stale!==true&&(!deadline||Number.isNaN(deadline.getTime())||deadline.getTime()>=now.getTime())&&x.title&&x.company&&description.length>=80&&(safeHttps(x.apply_url)||safeHttps(x.url));
  });
  const candidateNorms=[...new Set(eligible.map((x:any)=>normalizedUrl(safeHttps(x.apply_url)||safeHttps(x.url))).filter(Boolean))];
  const existingRows:any[]=[];
  for(let i=0;i<candidateNorms.length;i+=500){
   const {data:found,error:foundError}=await supabase.rpc("find_existing_job_source_urls",{p_urls:candidateNorms.slice(i,i+500)});
   if(foundError)return json({error:"Déduplication des offres Stapply impossible",detail:foundError.message},500);
   existingRows.push(...(found||[]));
  }
  const urls=new Set(existingRows.map((x:any)=>String(x.source_url_normalized||"")).filter(Boolean));
  const sourceIds=eligible.map((x:any)=>String(x.global_id||x.url));
  const newRows:any[]=[];
  let duplicateSkipped=0;
  for(const x of eligible){
   const id=String(x.global_id||x.url);
   const sourceId="stapply:"+selected.id+":"+id;
   const sourceUrl=safeHttps(x.apply_url)||safeHttps(x.url);
   const norm=normalizedUrl(sourceUrl);
   const description=html(x.description||"");
   if(urls.has(norm)){duplicateSkipped++;continue}
   urls.add(norm);
   const category=safeUnicode(x.job_category||x.department||x.team||"Secteur à préciser");
   const ct=contract(safeUnicode(x.employment_type||""),safeUnicode(x.title||""));
   const salary=x.salary_summary||((x.salary_min||x.salary_max)?[x.salary_min,x.salary_max].filter(Boolean).join("–")+" "+String(x.salary_currency||""):"Non communiqué");
   const f=flags({title:x.title,description,company:x.company,sector:category,department:x.department});
   newRows.push({employer_id:null,company_name:safeUnicode(x.company).slice(0,240),title:safeUnicode(x.title).slice(0,240),description:description.slice(0,30000),city:safeUnicode(x.location||"France · localisation à confirmer").slice(0,180),contract_type:ct[0],contract_label:ct[1],salary_text:safeUnicode(salary).slice(0,140),activity_sector:category.slice(0,160),remote_possible:Boolean(x.is_remote),entry_level:/entry|junior|intern|graduate|debutant/i.test(clean(String(x.title)+" "+String(x.experience||""))),dress_code_policy:"",dress_code_status:"not_provided",status:"pending",source_type:"partner",source_name:sourceName,source_id:sourceId,source_url:sourceUrl,source_updated_at:dateIso(x.source_updated_at||x.posted_at||x.fetched_at),source_status:"active",source_status_checked_at:nowIso,company_activity:category,products_services:"",mission_details:description.slice(0,3000),moderation_flags:f,charter_status:"pending_review"});
  }
  const currentSourceIds=sourceIds.map(id=>"stapply:"+selected.id+":"+id);
  if(currentSourceIds.length){const seen=await supabase.rpc("mark_mizan_source_jobs_seen",{p_source_name:sourceName,p_source_ids:currentSourceIds,p_checked_at:nowIso});if(seen.error)return json({error:"Mise à jour des offres existantes impossible",detail:seen.error.message},500)}
  let inserted=0;
  for(let i=0;i<newRows.length;i+=100){const r=await supabase.from("jobs").upsert(newRows.slice(i,i+100),{onConflict:"source_type,source_id",ignoreDuplicates:true}).select("id");if(r.error)return json({error:"Import Stapply impossible",detail:r.error.message},500);inserted+=(r.data||[]).length}
  let approved=0,rejected=0,pendingReview:number|null=null;
  if(inserted>0){
   for(let i=0;i<4;i++){
    const {data:reviewResult,error:reviewError}=await supabase.rpc("review_mizan_imported_jobs_batch",{p_source_name:sourceName,p_limit:500});
    if(reviewError)return json({error:"Modération en lot Stapply impossible",detail:reviewError.message},500);
    const a=Number(reviewResult?.approved||0),r=Number(reviewResult?.rejected||0);
    approved+=a;rejected+=r;
    if(a+r===0)break;
   }
   const {count:pendingCount,error:pendingError}=await supabase.from("jobs").select("id",{count:"exact",head:true}).eq("source_name",sourceName).eq("status","pending");
   if(pendingError)return json({error:"Comptage des annonces en attente impossible",detail:pendingError.message},500);
   pendingReview=pendingCount||0;
  }
  const nextCursor=JSON.stringify({offset:end,scan_started_at:scanStartedAt});
  let complete=end>=totalRows,expiredClosed=0,cleanupPending=false;
  if(complete){
   const cleanup=await closeStaleBatch();
   expiredClosed=cleanup.closed;cleanupPending=cleanup.more;
   if(cleanup.more)complete=false;
  }
  const saved=await supabase.from("mizan_source_sync_state").upsert({source_name:"StapplyPriority:"+selected.id,cursor:complete?"0":nextCursor,backfill_complete:complete,last_run_started_at:complete?nowIso:selectedState.last_run_started_at,updated_at:nowIso},{onConflict:"source_name"});
  if(saved.error)return json({error:"Enregistrement du curseur Stapply impossible",detail:saved.error.message},500);
  return json({source:sourceName,totalRows,offset,end,eligible:eligible.length,inserted,duplicateSkipped,approved,rejected,pendingReview,completed:complete,cleanupPending,expiredClosed,license:"CC0 1.0",updatedAt:nowIso});
 }catch(e){return json({error:e instanceof Error?e.message:String(e)},500)}
});