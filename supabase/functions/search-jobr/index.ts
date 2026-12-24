import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { XMLParser } from "npm:fast-xml-parser@4.5.3";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Access-Control-Allow-Methods":"GET, POST, OPTIONS"};
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json","Cache-Control":"public, max-age=60"}});
const parser=new XMLParser({ignoreAttributes:false,removeNSPrefix:true,cdataPropName:"__cdata",textNodeName:"#text",parseTagValue:false,trimValues:true});
const text=(v:any):string=>{if(v==null)return "";if(typeof v==="string"||typeof v==="number"||typeof v==="boolean")return String(v).trim();if(typeof v==="object")return text(v.__cdata??v["#text"]??v.value??"");return "";};
const first=(...xs:any[])=>{for(const x of xs){const v=text(x);if(v)return v;}return "";};
const arr=(v:any):any[]=>v==null?[]:Array.isArray(v)?v:[v];
const strip=(v:any)=>String(v??"").replace(/<script[\s\S]*?<\/script>/gi," ").replace(/<style[\s\S]*?<\/style>/gi," ").replace(/<br\s*\/?\s*>/gi," ").replace(/<[^>]*>/g," ").replace(/&nbsp;/gi," ").replace(/&amp;/gi,"&").replace(/&quot;/gi,'"').replace(/&#39;|&apos;/gi,"'").replace(/\s+/g," ").trim();
const norm=(v:any)=>String(v??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
const blocked=/(paypal|\b(bank|banking|banque|credit|loan|lending|riba)\b|\b(music|musique|musical|musician|dj|singer|songwriter|record label|sound engineer|music producer)\b|\b(alcohol|beer|wine|brewery|distillery|alcool|biere|vin|brasserie)\b|\b(tobacco|cigarette|vape|nicotine|tabac)\b|\b(casino|gambling|betting|pari sportif|jeux d'argent)\b|\b(weapon|firearm|ammunition|armement|armes)\b|\b(pork|porc|charcuterie)\b|\b(porn|pornography|adult content|contenu adulte)\b|\b(carrefour|auchan|lidl|aldi|leclerc|intermarche|monoprix|franprix|super u|netto|cora)\b)/i;
let cached:{at:number;jobs:any[]}|null=null;
async function getFeed(){
 if(cached&&Date.now()-cached.at<60*60*1000)return cached.jobs;
 const r=await fetch("https://jobr.pro/feed.xml?location=FR&limit=500",{headers:{Accept:"application/xml,text/xml;q=0.9,*/*;q=0.8","User-Agent":"MIZAN-JobBoard/1.0 (+https://jobr.pro/job-feed)"},signal:AbortSignal.timeout(45000)});
 if(!r.ok)throw new Error("Flux Jobr HTTP "+r.status);
 const xml=await r.text();
 const parsed=parser.parse(xml);
 const raw=arr(parsed?.jobs?.job??parsed?.feed?.job??parsed?.source?.job);
 const jobs=raw.map((j:any)=>{
  const id=first(j.id,j.guid,j.jobId),title=first(j.title,j.jobTitle),company=first(j.company?.name,j.companyName,j.company);
  const sourceUrl=first(j.jobUrl,j.jobURL,j.url);
  let safeUrl="";try{const u=new URL(sourceUrl);if(u.protocol==="https:"&&["jobr.pro","www.jobr.pro"].includes(u.hostname.toLowerCase()))safeUrl=u.href;}catch{}
  if(!id||!title||!company||!safeUrl)return null;
  const description=strip(first(j.description,j.content,j.summary));
  const location=first(j.location,j.city,j.address,"France · localisation à confirmer");
  const type=first(j.jobType,j.type,j.employmentType,j.contractType);
  const joined=norm([title,company,j.category,j.industry,description].join(" "));
  if(blocked.test(joined))return null;
  const contract=/apprent|altern/i.test(norm(type+" "+title))?"Alternance":/intern|internship|stage/i.test(norm(type+" "+title))?"Stage":/cdi|permanent|full time|indefinite/i.test(norm(type+" "+title))?"CDI":/cdd|fixed term|temporary/i.test(norm(type+" "+title))?"CDD":/part time/i.test(norm(type+" "+title))?"Temps partiel":type||"Contrat à préciser";
  const salary=j.salary||{};
  const min=first(salary.min,j.salaryMin),max=first(salary.max,j.salaryMax);
  const currency=first(salary["@_currency"],salary.currency);
  return {id:"jobr:"+id,title,company,location,city:location,applyUrl:safeUrl,source_url:safeUrl,sourceName:"Jobr.pro",contractLabel:contract,employmentType:contract,salary_range:min||max?[min,max].filter(Boolean).join("–")+" "+currency:"Salaire non communiqué",industry:first(j.category,j.department,j.industry,j.experienceLevel,"Secteur à vérifier"),description:description.slice(0,12000),sourceUpdatedAt:first(j.datePosted,j.publishedAt,j.publishDate,j.postedAt,j.date),charterStatus:"unverified"};
 }).filter(Boolean);
 cached={at:Date.now(),jobs};return jobs;
}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST"&&req.method!=="GET")return json({error:"Méthode non autorisée."},405);
 try{
  const requestUrl=new URL(req.url);
  const body=req.method==="GET"?{query:requestUrl.searchParams.get("q")||"",page:requestUrl.searchParams.get("page")||1,perPage:requestUrl.searchParams.get("perPage")||20}:await req.json().catch(()=>({}));
  const query=norm(body.query||"").trim();
  const page=Math.max(1,Math.min(25,Number(body.page)||1));
  const pageSize=Math.max(10,Math.min(30,Number(body.perPage)||20));
  const jobs=await getFeed();
  const matches=query?jobs.filter((j:any)=>norm([j.title,j.company,j.industry,j.description].join(" ")).includes(query)):jobs;
  const start=(page-1)*pageSize;
  const slice=matches.slice(start,start+pageSize);
  return json({source:"Jobr.pro",total:matches.length,page,perPage:pageSize,jobs:slice,hasMore:start+slice.length<matches.length,attribution:"Offres via Jobr.pro — https://jobr.pro/job-feed. Le lien affiché renvoie vers l'annonce source.",notice:"Offres externes non certifiées halal par MIZAN ; contrôle humain nécessaire."});
 }catch(e){return json({error:e instanceof Error?e.message:"Erreur Jobr inconnue."},502);}
});
