import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const db=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}});
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json"}});
const clean=(v:unknown)=>String(v??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const str=(v:any):string=>{if(v==null)return "";if(typeof v==="string"||typeof v==="number"||typeof v==="boolean")return String(v).trim();return "";};
const first=(...v:any[])=>{for(const x of v){const s=str(x);if(s)return s;}return "";};
const arr=(v:any):any[]=>v==null?[]:Array.isArray(v)?v:[v];
const html=(v:any)=>String(v??"").replace(/<script[\s\S]*?<\/script>/gi," ").replace(/<style[\s\S]*?<\/style>/gi," ").replace(/<br\s*\/?>/gi,"\n").replace(/<\/(p|div|li|h[1-6])>/gi,"\n").replace(/<[^>]*>/g," ").replace(/&nbsp;/gi," ").replace(/&amp;/gi,"&").replace(/&quot;/gi,'"').replace(/&#39;|&apos;/gi,"'").replace(/[ \t]+/g," ").replace(/\n{3,}/g,"\n\n").trim();
const onJobUrl=(v:any)=>{const s=str(v);if(!s)return "";try{const u=new URL(s,"https://onjob.io");return u.protocol==="https:"&&["onjob.io","www.onjob.io"].includes(u.hostname.toLowerCase())?u.href:"";}catch{return "";}};
function flattenLocation(job:any):string{
 const loc=arr(job.jobLocation||job.location||job.locations);
 const parts:string[]=[];
 for(const item of loc){
  if(typeof item==="string"){parts.push(item);continue;}
  const a=item?.address||item?.address?.address||{};
  for(const v of [a.addressLocality,a.addressRegion,a.addressCountry,item?.name,item?.city,item?.country])if(str(v))parts.push(str(v));
 }
 if(!parts.length){
  const req=arr(job.applicantLocationRequirements);
  for(const x of req)parts.push(typeof x==="string"?x:first(x?.name,x?.address?.addressCountry));
 }
 return [...new Set(parts)].join(", ");
}
function isFranceJob(job:any,location:string){
 const country=clean([job.jobLocation?.address?.addressCountry,job.jobLocation?.address?.country,job.country,job.countryCode,job.applicantLocationRequirements?.name,location].join(" "));
 if(/\b(france|fr)\b/.test(country))return true;
 const remote=clean(job.jobLocationType)==="telecommute"||job.remote===true||clean(job.remote)==="true";
 return remote&&/\b(france|fr)\b/.test(clean(JSON.stringify(job.applicantLocationRequirements||{})));
}
function dateIso(v:any){if(!v)return null;const d=new Date(str(v));return Number.isNaN(d.getTime())?null:d.toISOString();}
function contract(v:any,title:string){
 const x=clean(arr(v).map(str).join(" ")+" "+title);
 if(/apprent|altern/.test(x))return ["Alternance","Alternance"];
 if(/intern|internship|stage/.test(x))return ["Stage","Stage"];
 if(/permanent|full time|fulltime|indefinite|cdi/.test(x))return ["CDI","CDI"];
 if(/fixed term|temporary|contract|cdd/.test(x))return ["CDD","CDD"];
 if(/part time/.test(x))return ["Temps partiel","Temps partiel"];
 if(/freelance/.test(x))return ["Freelance","Freelance"];
 return ["Autre",arr(v).map(str).filter(Boolean).join(" · ")||"Contrat à préciser"];
}
function flags(j:any){
 const co=clean([j.company,j.sector].join(" "));
 const title=clean(j.title);
 const all=co+" "+title+" "+clean(j.description);
 const out:string[]=[];
 if(/\b(banks?|banking|banques?|banquier|riba|credits?|loans?|lending|mortgages?|prets?|emprunts?)\b|consumer finance|mortgage lending|interest based|interest bearing|conventional banking|conventional finance/.test(co+" "+title))out.push("BLOCAGE CHARTE — banque, crédit, prêt à intérêts ou riba détecté");
 const banks=/\b(barclays|hsbc|jpmorgan|deutsche bank|santander|bnp paribas|societe generale|credit agricole|natwest|lloyds|citigroup|bank of america|wells fargo|la banque postale|caisse d epargne|banque populaire|credit mutuel|lcl|boursobank|fortuneo|bforbank|monabanq|hello bank)\b/;
 if(banks.test(co))out.push("BLOCAGE CHARTE — établissement bancaire conventionnel");
 const hard:Array<[string,RegExp]>=[
  ["alcool",/\b(alcohol|beer|wine|spirits|brewery|distillery|winery|alcool|biere|vin|spiritueux)\b/],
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
function mapJob(raw:any){
 const job=raw.jobPosting||raw.job||raw;
 const title=first(job.title,job.name);
 const company=first(job.hiringOrganization?.name,job.company?.name,job.company,job.employer?.name);
 const location=flattenLocation(job);
 const sourceUrl=onJobUrl(first(job.url,job.jobUrl,job.job_url,job["@id"],raw.url));
 const id=first(job.identifier?.value,job.identifier,job.id,raw.id,sourceUrl);
 if(!id||!title||!company||!sourceUrl||!isFranceJob(job,location))return null;
 const description=html(first(job.description,job.summary,job.excerpt));
 const employment=job.employmentType||job.employment_type||job.contract;
 const [contractType,contractLabel]=contract(employment,title);
 const salary=job.baseSalary?.value||job.salary||{};
 const min=first(salary.minValue,salary.min,salary.value?.minValue);
 const max=first(salary.maxValue,salary.max,salary.value?.maxValue);
 const currency=first(salary.currency,salary.currencyCode,salary.value?.currency);
 const salaryText=min||max?[min,max].filter(Boolean).join("–")+" "+currency:"Non communiqué";
 const sector=first(job.industry,job.occupationalCategory,job.category)||"Secteur à préciser";
 const moderation=flags({company,title,description,sector});
 return {
  employer_id:null,company_name:company.slice(0,240),title:title.slice(0,240),
  description:description.slice(0,30000),city:(location||"France · localisation à confirmer").slice(0,180),
  contract_type:contractType,contract_label:contractLabel.slice(0,120),salary_text:salaryText.slice(0,140),
  activity_sector:sector.slice(0,160),remote_possible:clean(job.jobLocationType)==="telecommute"||job.remote===true,
  entry_level:/\b(entry level|junior|no experience|debutant|alternance|apprentice|internship)\b/.test(clean(title+" "+description)),
  dress_code_policy:"",dress_code_status:"not_provided",
  status:"pending",source_type:"partner",source_name:"OnJob.io",source_id:"onjob:"+id,
  source_url:sourceUrl,source_updated_at:dateIso(first(job.datePosted,job.postedAt,job.date_published)),
  company_activity:company.slice(0,4000),products_services:sector.slice(0,1000),
  mission_details:description.slice(0,3000),moderation_flags:moderation,charter_status:"pending_review"
 };
}
function pageUrls(data:any,base:string){
 const out:string[]=[];
 const pageList=data.pages??data.pagination?.pages??data.feed?.pages;
 for(const p of arr(pageList)){const u=onJobUrl(typeof p==="string"?p:first(p?.url,p?.href,p?.path,p?.next));if(u)out.push(u);}
 const next=onJobUrl(first(data.next,data.next_page,data.nextPage,data.next_page_url,data.pagination?.next,data.pagination?.next_page_url,data.links?.next,data.feed?.next));
 const totalPages=Number(data.totalPages||data.total_pages||data.meta?.last_page||1);for(let n=2;n<=Math.min(totalPages,15);n++)out.push("https://onjob.io/feeds/jobs/"+n+".json");
 if(next)out.push(next);
 return [...new Set(out)].filter(x=>x!==base);
}
function getJobs(data:any):any[]{
 if(Array.isArray(data))return data;
 return arr(data.jobs||data.data?.jobs||data.data||data.results||data.items);
}
Deno.serve(async(req:Request)=>{
 if(req.method!=="POST")return json({error:"Méthode non autorisée."},405);
 try{
  const payload=await req.json().catch(()=>({}));
  const {data:authorized,error:authError}=await db.rpc("validate_mizan_import_token",{p_token:String(payload.token||"")});
  if(authError||authorized!==true)return json({error:"Accès refusé."},401);
  const base="https://onjob.io/feeds/jobs.json";
  let current=base;const visited=new Set<string>();const rawJobs:any[]=[];let pagesRead=0;let paginationDebug:any=null;let pageError:any=null;
  while(current&&pagesRead<3&&!visited.has(current)){
   visited.add(current);
   const response=await fetch(current,{headers:{Accept:"application/json","User-Agent":"MIZAN-JobBoard/1.0"},signal:AbortSignal.timeout(60000)});
   if(!response.ok){pageError={url:current,status:response.status};break;}
   const bodyText=await response.text();
   let data:any;
   try{data=JSON.parse(bodyText);}catch{pageError={url:current,contentType:response.headers.get("content-type"),preview:bodyText.slice(0,120)};break;}
   if(!paginationDebug)paginationDebug={keys:Object.keys(data||{}),totalPages:data?.totalPages??data?.total_pages??null,pages:data?.pages??data?.pagination?.pages??null,next:data?.next??data?.next_page??data?.next_page_url??data?.pagination?.next??data?.links?.next??null};
   rawJobs.push(...getJobs(data));
   pagesRead++;
   current=pageUrls(data,current).find(x=>!visited.has(x))||"";
  }
  const unique=new Map<string,any>();
  for(const raw of rawJobs){const row=mapJob(raw);if(row&&!unique.has(row.source_id))unique.set(row.source_id,row);}
  const rows=[...unique.values()];
  let inserted=0,approved=0,rejected=0;
  for(let offset=0;offset<rows.length;offset+=100){
   const {data:newRows,error:upsertError}=await db.from("jobs").upsert(rows.slice(offset,offset+100),{onConflict:"source_type,source_id",ignoreDuplicates:true}).select("id");
   if(upsertError)return json({source:"OnJob.io",error:"Enregistrement impossible",detail:upsertError.message,inserted},500);
   inserted+=newRows?.length||0;
  }
  for(let pass=0;pass<50;pass++){
   const {data:moderation,error:moderationError}=await db.rpc("review_mizan_imported_jobs_batch",{p_source_name:"OnJob.io",p_limit:20});
   if(moderationError)return json({source:"OnJob.io",error:"Modération groupée impossible",detail:moderationError.message,inserted,approved,rejected},500);
   const a=Number(moderation?.approved||0),r=Number(moderation?.rejected||0);approved+=a;rejected+=r;
   if(a+r<20)break;
  }
  const {count:pendingCount,error:pendingError}=await db.from("jobs").select("id",{count:"exact",head:true}).eq("source_type","partner").eq("source_name","OnJob.io").eq("status","pending").eq("charter_status","pending_review");
  if(pendingError)return json({source:"OnJob.io",error:pendingError.message,inserted},500);
  return json({source:"OnJob.io",pagesRead,received:rawJobs.length,franceOffers:rows.length,inserted,approved,rejected,pendingReview:Number(pendingCount||0),paginationDebug,pageError,attribution:"Offres via OnJob.io",message:"Seules les offres localisées en France ou explicitement ouvertes aux candidats en France sont importées."});
 }catch(error){return json({source:"OnJob.io",error:error instanceof Error?error.message:"Erreur inattendue."},500);}
});
