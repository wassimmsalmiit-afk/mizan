import { createClient } from "npm:@supabase/supabase-js@2";
import { XMLParser } from "npm:fast-xml-parser@4.5.3";

const corsHeaders = {"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS"};
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...corsHeaders,"Content-Type":"application/json"}});
const supabase=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}});
const parser=new XMLParser({ignoreAttributes:false,attributeNamePrefix:"@",cdataPropName:"__cdata",parseTagValue:false,trimValues:true});
const str=(v:any):string=>v==null?"":typeof v==="string"?v:Array.isArray(v)?v.map(str).filter(Boolean).join(" · "):typeof v==="object"?(v["#text"]??v.__cdata??v.value??"").toString():""+v;
const pick=(o:any,keys:string[])=>{for(const k of keys){const v=o?.[k];if(v!==undefined&&v!==null&&str(v).trim())return v;}return null;};
const clean=(s:string)=>s.replace(/<[^>]*>/g," ").replace(/\s+/g," ").trim().slice(0,30000);
const musicPattern=/(^|[^a-z])(musician|musicien(ne)?s?|disc jockey|dj|music producer|music production|music director|music teacher|music school|music industry|music label|music publishing|music supervisor|music licensing|music recording|record label|label musical|production musicale|professeur de musique|ecole de musique|edition musicale|editeur musical|studio d.enregistrement|recording studio|audio engineer|sound engineer|ingenieur du son|technicien son|regisseur son|promoteur de concerts|tour manager|tournee musicale|beatmaker|compositeur(trice)?s?|chanteur(se)?s?|instrument de musique|enregistrement musical|mixage audio|mastering|production de concerts|concerts solidaires|sony music|universal music|warner music|live ?nation|deezer|spotify|believe music|sacem|bmg|allegro musique|anacours musique|warner chappell)([^a-z]|$)/i;
const blockedHosts=["jobr.pro","onjob.io"];
function isFrenchLocation(location:string){
 const s=location.normalize("NFD").replace(/[\\u0300-\\u036f]/g,"").toLowerCase();
 if(/united kingdom|\\buk\\b|\\busa\\b|united states|canada|germany|deutschland|spain|espana|italy|italia|netherlands|nederland|india|australia|ireland|switzerland|belgium|poland|singapore|hong kong|new zealand/.test(s))return false;
 return /(france|\\bfr\\b|ile.?de.?france|hauts.?de.?france|normandie|bretagne|grand.?est|occitanie|nouvelle.?aquitaine|auvergne|bourgogne|centre.?val|pays.?de.?la.?loire|provence|corse|\\((0[1-9]|[1-8][0-9]|9[0-5]|2a|2b|97[1-6])\\)|paris|lyon|marseille|toulouse|nice|nantes|strasbourg|montpellier|bordeaux|lille|rennes|reims|toulon|grenoble|dijon|angers|avignon|rouen|caen|amiens|limoges|poitiers|orleans|versailles|nanterre|creteil|saint-denis|aix-en-provence|clermont-ferrand|metz|nancy|perpignan|besancon|tour(s)?|le havre|cannes|antibes|annecy|chambery|valence|pau|bayonne|la rochelle|lorient|quimper|saint-etienne|mulhouse|colmar|compiegne|beauvais|evry|cergy|pontoise|suresnes|neuilly|boulogne|courbevoie|nanterre|puteaux|elancourt|manosque|bollene|libourne|marignane|calais|dunkerque|falaises?)/.test(s);
}
function validUrl(v:any,host:string){try{const u=new URL(str(v));return u.protocol==="https:"&&(u.hostname===host||u.hostname.endsWith("."+host))?u.toString():null;}catch{return null;}}
function mapCommon(raw:any,source:string,id:string,title:string,company:string,description:string,location:string,url:string,contract:string,salary:string,posted:string){
 const sourceUrl=validUrl(url,source==="Jobr.pro"?"jobr.pro":"onjob.io");
 if(!id||!title||!company||!sourceUrl)return null;
 const flags:string[]=[];
 if(musicPattern.test([title,company,description].join(" ")))flags.push("BLOCAGE CHARTE: secteur musical exclu");
 const countryOk=/france|,\s*fr\b|\bfr\b/i.test(location);
 if(source==="OnJob.io"&&!countryOk)return null;
 return {company_name:company.slice(0,240),title:title.slice(0,240),description:clean(description),city:(location||"France · localisation à confirmer").slice(0,180),contract_type:/intern|stage/i.test(contract)?"Stage":/part|temps partiel/i.test(contract)?"Temps partiel":/freelance/i.test(contract)?"Freelance":/apprent|altern/i.test(contract)?"Alternance":"Autre",contract_label:(contract||"Non renseigné").slice(0,140),salary_text:(salary||"Non communiqué").slice(0,140),activity_sector:"À examiner",remote_possible:/remote|hybrid|télétravail/i.test(location),entry_level:/intern|junior|apprent|altern/i.test(title+" "+contract),dress_code_policy:"",dress_code_status:"not_provided",status:"pending",source_type:"partner",source_name:source,source_id:source.toLowerCase().replace(/[^a-z]/g,"")+":"+id,source_url:sourceUrl,company_activity:"",products_services:"",mission_details:"",moderation_flags:flags,charter_status:"pending_review"};
}
function parseJobr(xml:string){
 const parsed=parser.parse(xml);let jobs=parsed?.jobs?.job??parsed?.feed?.job??parsed?.job??[];
 if(!Array.isArray(jobs))jobs=[jobs];return jobs.map((j:any)=>{
  const company=str(j.company?.name??j.companyName??j.company);
  const title=str(j.title);const desc=str(j.description?.__cdata??j.description??j.summary);
  const loc=str(j.location);const id=str(j.id);const jobUrl=str(j.jobUrl??j.jobURL??j.url);
  const apply=str(j.applyUrl??j.applyURL);const url=jobUrl||apply;
  const salary=j.salary? [j.salary.min,j.salary.max].filter(Boolean).join("–")+" "+str(j.salary["@_currency"]):"";
  return mapCommon(j,"Jobr.pro",id,title,company,desc,loc,url,str(j.jobType??j.type),salary,str(j.publishDate??j.datePosted));
 }).filter(Boolean);
}
function getOnJobRows(root:any):any[]{
 if(Array.isArray(root))return root;
 for(const k of ["jobs","data","results","items","listings"]){if(Array.isArray(root?.[k]))return root[k];}
 if(root?.data&&typeof root.data==="object")return getOnJobRows(root.data);
 return [];
}
function parseOnJob(root:any){
 return getOnJobRows(root).map((j:any)=>{
  const loc=str(pick(j,["location","jobLocation","formattedLocation","city"]));
  const country=str(pick(j,["country","country_name","countryName","country_code","countryCode"]))||str(j.jobLocation?.address?.addressCountry);
  const location=[loc,country].filter(Boolean).join(", ");
  const company=str(pick(j,["company_name","companyName","company","hiringOrganization"]))||str(j.company?.name);
  const title=str(pick(j,["title","job_title","jobTitle","name"]));
  const desc=str(pick(j,["description","job_description","summary"]));
  const url=str(pick(j,["url","job_url","jobUrl","apply_url","applyUrl","link"]));
  const id=str(pick(j,["id","job_id","jobId","slug"]))||url;
  const contract=str(pick(j,["employment_type","employmentType","job_type","jobType","type"]));
  const salary=str(pick(j,["salary","salary_text","salaryText"]));
  return mapCommon(j,"OnJob.io",id,title,company,desc,location,url,contract,salary,str(pick(j,["date_posted","posted_at","publishedAt"])));
 }).filter(Boolean);
}
async function fetchText(url:string){const r=await fetch(url,{headers:{Accept:"application/xml, application/json;q=0.9, */*;q=0.8","User-Agent":"MIZAN-JobBoard/1.0 (job feed integration)"},signal:AbortSignal.timeout(25000)});if(!r.ok)throw new Error("HTTP "+r.status+" for "+new URL(url).hostname);return await r.text();}
async function upsertRows(rows:any[],source:string){
 let inserted=0,approved=0,rejected=0,pendingReview=0;
 for(let i=0;i<rows.length;i+=100){
  const batch=rows.slice(i,i+100);
  const {data,error}=await supabase.from("jobs").upsert(batch,{onConflict:"source_type,source_id",ignoreDuplicates:true}).select("source_id");
  if(error)throw new Error(source+" insert: "+error.message);
  const ids=(data||[]).map((x:any)=>x.source_id);inserted+=ids.length;
  if(ids.length){const {data:review,error:reviewError}=await supabase.rpc("review_mizan_imported_jobs_batch",{p_source_name:source,p_limit:Math.min(10000,ids.length+10)});if(reviewError)throw new Error(source+" moderation: "+reviewError.message);approved+=Number(review?.approved||0);rejected+=Number(review?.rejected||0);pendingReview+=Number(review?.pending||0);}
 }
 return {received:rows.length,inserted,approved,rejected,pendingReview};
}
async function touchAndCloseStale(source:string,rows:any[],ttlDays:number){
 const now=new Date().toISOString();
 const ids=[...new Set(rows.map((x:any)=>x.source_id).filter(Boolean))];
 for(let i=0;i<ids.length;i+=200){
  const {error}=await supabase.from("jobs").update({source_status_checked_at:now}).eq("source_name",source).in("source_id",ids.slice(i,i+200)).in("status",["active","pending"]);
  if(error)throw new Error(source+" source check update: "+error.message);
 }
 const {error:initError}=await supabase.from("jobs").update({source_status_checked_at:now}).eq("source_name",source).is("source_status_checked_at",null).in("status",["active","pending"]);
 if(initError)throw new Error(source+" initial source check: "+initError.message);
 const cutoff=new Date(Date.now()-ttlDays*86400000).toISOString();
 const {data,error}=await supabase.from("jobs").update({status:"closed",source_status:"closed",source_status_checked_at:now,updated_at:now})
  .eq("source_name",source).in("status",["active","pending"]).lt("source_status_checked_at",cutoff).select("id");
 if(error)throw new Error(source+" stale close: "+error.message);
 return (data||[]).length;
}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:corsHeaders});
 if(req.method!=="POST")return json({error:"Method not allowed"},405);
 try{
  const payload=await req.json().catch(()=>({}));
  const {data:authorized,error:authError}=await supabase.rpc("validate_mizan_import_token",{p_token:String(payload?.token||"")});
  if(authError||authorized!==true)return json({error:"Access denied"},401);
  const roles=["software engineer","sales","marketing","operations","customer support","design","human resources","finance","technician","construction","logistics","apprentice"];
  const jobrRows:any[]=[];const jobrErrors:string[]=[];
  for(let i=0;i<roles.length;i+=3){
   const group=roles.slice(i,i+3);
   const results=await Promise.all(group.map(async role=>{
    try{const u=new URL("https://jobr.pro/feed.xml");u.searchParams.set("location","FR");u.searchParams.set("limit","500");u.searchParams.set("role",role);return parseJobr(await fetchText(u.toString()));}
    catch(e){jobrErrors.push(role+": "+(e instanceof Error?e.message:String(e)));return [];}
   }));
   for(const a of results)jobrRows.push(...a);
  }
  const uniqueJobr=[...new Map(jobrRows.map((x:any)=>[x.source_id,x])).values()];
  const jobr=await upsertRows(uniqueJobr,"Jobr.pro");
  let jobrClosed=0;if(jobrErrors.length===0)jobrClosed=await touchAndCloseStale("Jobr.pro",uniqueJobr,14);
  let onjob={received:0,inserted:0,approved:0,rejected:0,pendingReview:0,pages:0};const onjobErrors:string[]=[];const onjobRows:any[]=[];
  let next="https://onjob.io/feeds/jobs.json";const seen=new Set<string>();
  for(let page=0;page<20&&next;page++){
   try{
    if(seen.has(next))break;seen.add(next);
    const raw=await fetchText(next);const root=JSON.parse(raw);
    const rows=parseOnJob(root);onjobRows.push(...rows);const result=await upsertRows(rows,"OnJob.io");
    onjob.received+=result.received;onjob.inserted+=result.inserted;onjob.approved+=result.approved;onjob.rejected+=result.rejected;onjob.pendingReview+=result.pendingReview;onjob.pages++;
    let pointer=str(root?.next??root?.pagination?.next??root?.links?.next??"");
    if(pointer){try{next=new URL(pointer,next).toString();}catch{next="";}}else next="";
   }catch(e){onjobErrors.push(e instanceof Error?e.message:String(e));next="";}
  }
  let onjobClosed=0;if(onjobErrors.length===0&&!next)onjobClosed=await touchAndCloseStale("OnJob.io",onjobRows,2);
  return json({success:true,jobr:{...jobr,closedStale:jobrClosed,queries:roles.length,errors:jobrErrors.slice(0,6),attribution:"Jobs via jobr.pro"},onjob:{...onjob,closedStale:onjobClosed,errors:onjobErrors,attribution:"Jobs via OnJob.io"},message:"Les offres sont importées en attente puis examinées selon la charte MIZAN. Les annonces OnJob ne sont conservées que si leur localisation indique la France."});
 }catch(e){return json({error:e instanceof Error?e.message:String(e)},500);}
});