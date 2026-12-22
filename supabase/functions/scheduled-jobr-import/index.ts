import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { XMLParser } from "npm:fast-xml-parser@4.5.3";

const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json"}});
const db=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}});
const clean=(v:unknown)=>String(v??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const text=(v:any):string=>{
 if(v==null)return "";
 if(typeof v==="string"||typeof v==="number"||typeof v==="boolean")return String(v).trim();
 if(typeof v==="object")return text(v.__cdata??v["#text"]??v.value??"");
 return "";
};
const first=(...values:any[])=>{for(const v of values){const s=text(v);if(s)return s;}return "";};
const arr=(v:any):any[]=>v==null?[]:Array.isArray(v)?v:[v];
const strip=(v:any)=>String(v??"").replace(/<script[\s\S]*?<\/script>/gi," ").replace(/<style[\s\S]*?<\/style>/gi," ").replace(/<br\s*\/?>/gi,"\n").replace(/<\/(p|div|li|h[1-6])>/gi,"\n").replace(/<[^>]*>/g," ").replace(/&nbsp;/gi," ").replace(/&amp;/gi,"&").replace(/&quot;/gi,'"').replace(/&#39;|&apos;/gi,"'").replace(/[ \t]+/g," ").replace(/\n{3,}/g,"\n\n").trim();
const httpsJobr=(v:any)=>{try{const u=new URL(text(v));return u.protocol==="https:"&&["jobr.pro","www.jobr.pro"].includes(u.hostname.toLowerCase())?u.href:"";}catch{return "";}};
function dateIso(v:any){if(!v)return null;const d=new Date(text(v));return Number.isNaN(d.getTime())?null:d.toISOString();}
function contract(v:string,title:string){
 const x=clean(v+" "+title);
 if(/apprent|altern/.test(x))return ["Alternance",v||"Alternance détectée dans le titre"];
 if(/intern|internship|stage/.test(x))return ["Stage",v||"Stage"];
 if(/permanent|full time|fulltime|indefinite|cdi/.test(x))return ["CDI",v||"CDI"];
 if(/fixed term|temporary|contract|cdd/.test(x))return ["CDD",v||"CDD"];
 if(/part time/.test(x))return ["Temps partiel",v];
 if(/freelance/.test(x))return ["Freelance",v];
 return ["Autre",v||"Contrat à préciser"];
}
function flags(j:any){
 const co=clean([j.company,j.sector].join(" "));
 const title=clean(j.title);
 const all=co+" "+title+" "+clean(j.description);
 const out:string[]=[];
 const bank=/\b(banks?|banking|banques?|banquier|riba|credits?|loans?|lending|mortgages?|prets?|emprunts?)\b|consumer finance|mortgage lending|interest based|interest bearing|conventional banking|conventional finance/;
 const banks=/\b(barclays|hsbc|jpmorgan|deutsche bank|santander|bnp paribas|societe generale|credit agricole|natwest|lloyds|citigroup|bank of america|wells fargo|la banque postale|caisse d epargne|banque populaire|credit mutuel|lcl|boursobank|fortuneo|bforbank|monabanq|hello bank)\b/;
 if(bank.test(co+" "+title)||banks.test(co))out.push("BLOCAGE CHARTE — banque, crédit, prêt à intérêts ou riba détecté");
 const hard:Array<[string,RegExp]>=[
  ["alcool",/\b(alcohol|beer|wine|spirits|brewery|distillery|winery|diageo|pernod ricard|heineken|carlsberg|alcool|biere|vin|spiritueux)\b/],
  ["tabac / nicotine",/\b(tobacco|cigarette|vape|vaping|nicotine|tabac)\b/],
  ["jeux d'argent",/\b(casino|gambling|betting|sportsbook|wager|lottery|pari sportifs|jeux d argent)\b/],
  ["armement",/\b(weapon|firearm|ammunition|arms manufacturer|military weapons|armement|armes|munitions)\b/],
  ["porc",/\b(pork|bacon|ham|porc|charcuterie)\b/],
  ["contenu adulte",/\b(porn|pornography|adult content|escort service|pornographie|contenu adulte)\b/]
 ];
 for(const [name,re] of hard)if(re.test(all))out.push("BLOCAGE CHARTE — activité exclue détectée : "+name);
 if(/\b(fintech|financial services|finance|insurance|assurance|investment|crypto|payment processor|payments)\b/.test(co+" "+title))out.push("Finance / activité à examiner");
 if(/\b(alcohol|beer|wine|spirits|brewery|alcool|biere|vin)\b/.test(all)&&!out.some(x=>x.startsWith("BLOCAGE")))out.push("Alcool à examiner");
 return [...new Set(out)];
}
const parser=new XMLParser({ignoreAttributes:false,removeNSPrefix:true,cdataPropName:"__cdata",textNodeName:"#text",parseTagValue:false,trimValues:true});
function mapJob(raw:any){
 const id=first(raw.id,raw.guid,raw.jobId);
 const title=first(raw.title,raw.jobTitle);
 const company=first(raw.company?.name,raw.companyName,raw.company);
 const sourceUrl=httpsJobr(first(raw.jobUrl,raw.jobURL,raw.url));
 if(!id||!title||!company||!sourceUrl)return null;
 const description=strip(first(raw.description,raw.content,raw.summary));
 const location=first(raw.location,raw.city,raw.address)||"France · localisation à confirmer";
 const type=first(raw.jobType,raw.type,raw.employmentType,raw.contractType);
 const [contractType,contractLabel]=contract(type,title);
 const salaryObj=raw.salary||{};
 const min=first(salaryObj.min,raw.salaryMin),max=first(salaryObj.max,raw.salaryMax);
 const currency=first(salaryObj["@_currency"],salaryObj.currency,raw.salaryCurrency);
 const salary=min||max?[min,max].filter(Boolean).join("–")+" "+currency:"Non communiqué";
 const remote=clean(first(raw.remote?.["#text"],raw.remote,raw.remoteType)).includes("true")||/remote|teletravail|hybrid/.test(clean(location));
 const published=first(raw.datePosted,raw.publishedAt,raw.publishDate,raw.postedAt,raw.date);
 const category=first(raw.category,raw.department,raw.industry,raw.experienceLevel)||"Secteur à préciser";
 const moderation=flags({company,title,description,sector:category});
 return {
  employer_id:null,company_name:company.slice(0,240),title:title.slice(0,240),
  description:description.slice(0,30000),city:location.slice(0,180),
  contract_type:contractType,contract_label:contractLabel.slice(0,120),salary_text:salary.slice(0,140),
  activity_sector:category.slice(0,160),remote_possible:remote,
  entry_level:/\b(entry level|junior|no experience|debutant|alternance|apprentice)\b/i.test(clean(title+" "+description)),
  dress_code_policy:"",dress_code_status:"not_provided",
  status:"pending",source_type:"partner",source_name:"Jobr.pro",source_id:"jobr:"+id,
  source_url:sourceUrl,source_updated_at:dateIso(published),
  company_activity:company.slice(0,4000),products_services:category.slice(0,1000),
  mission_details:description.slice(0,3000),moderation_flags:moderation,charter_status:"pending_review"
 };
}
Deno.serve(async(req:Request)=>{
 if(req.method!=="POST")return json({error:"Méthode non autorisée."},405);
 try{
  const payload=await req.json().catch(()=>({}));
  const {data:authorized,error:authError}=await db.rpc("validate_mizan_import_token",{p_token:String(payload.token||"")});
  if(authError||authorized!==true)return json({error:"Accès refusé."},401);
  const url="https://jobr.pro/feed.xml?location=FR&limit=500";
  const response=await fetch(url,{headers:{Accept:"application/xml,text/xml;q=0.9,*/*;q=0.8","User-Agent":"MIZAN-JobBoard/1.0 (+https://jobr.pro/job-feed)"},signal:AbortSignal.timeout(45000)});
  if(!response.ok)return json({source:"Jobr.pro",error:"Flux indisponible",status:response.status,detail:(await response.text()).slice(0,300)},502);
  const xml=await response.text();
  const parsed=parser.parse(xml);
  const rawJobs=arr(parsed?.jobs?.job??parsed?.feed?.job??parsed?.source?.job);
  if(!rawJobs.length)return json({source:"Jobr.pro",error:"Le flux ne contient aucune offre exploitable ou son format a changé.",xmlPreview:xml.slice(0,250)});
  const mapped=rawJobs.map(mapJob).filter(Boolean);
  const unique=new Map<string,any>();
  for(const row of mapped)if(!unique.has(row.source_id))unique.set(row.source_id,row);
  const rows=[...unique.values()];
  let inserted=0,approved=0,rejected=0,pendingReview=0;
  for(let offset=0;offset<rows.length;offset+=100){
   const batch=rows.slice(offset,offset+100);
   const {data:newRows,error:upsertError}=await db.from("jobs").upsert(batch,{onConflict:"source_type,source_id",ignoreDuplicates:true}).select("id,source_id,status");
   if(upsertError)return json({source:"Jobr.pro",error:"Enregistrement impossible",detail:upsertError.message,inserted},500);
   inserted+=newRows?.length||0;
   const ids=(newRows||[]).map((x:any)=>x.id);
   if(!ids.length)continue;
   const {data:reviewable,error:fetchError}=await db.from("jobs").select("id,source_id,moderation_flags,status").eq("source_type","partner").eq("source_name","Jobr.pro").eq("status","pending").eq("charter_status","pending_review").in("id",ids);
   if(fetchError)return json({source:"Jobr.pro",error:fetchError.message,inserted},500);
   for(const row of reviewable||[]){
    const flagsNow=Array.isArray(row.moderation_flags)?row.moderation_flags:[];
    const blocked=flagsNow.some((x:string)=>x.startsWith("BLOCAGE CHARTE"));
    if(flagsNow.length&&!blocked){pendingReview++;continue;}
    const decision=blocked?"rejected":"approved";
    const note=blocked
     ?"Refus automatique MIZAN : activité explicitement exclue détectée dans les données publiques."
     :"Prévalidation automatique MIZAN : aucun signal d'exclusion détecté dans les données disponibles. Ce contrôle n'est pas une certification religieuse ; vérifiez les missions et conditions auprès de l'employeur.";
    const {error:reviewError}=await db.rpc("review_mizan_imported_job",{p_job_id:row.id,p_decision:decision,p_note:note});
    if(reviewError)return json({source:"Jobr.pro",error:"Modération impossible",detail:reviewError.message,inserted},500);
    if(blocked)rejected++;else approved++;
   }
  }
  return json({source:"Jobr.pro",fetched:rawJobs.length,valid:rows.length,inserted,approved,rejected,pendingReview,attribution:"Offres via Jobr.pro",sourceUrl:"https://jobr.pro/job-feed",message:"Flux France importé. Les annonces liées à la musique sont automatiquement refusées par la règle centrale MIZAN."});
 }catch(error){return json({source:"Jobr.pro",error:error instanceof Error?error.message:"Erreur inattendue."},500);}
});
