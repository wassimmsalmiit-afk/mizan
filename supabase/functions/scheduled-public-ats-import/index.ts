import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { XMLParser } from "npm:fast-xml-parser@4.5.3";
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json"}});
const clean=(v:unknown)=>String(v??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const dbKey=(v:unknown)=>String(v??"").trim().replace(/\s+/g," ").toLowerCase();
const txt=(v:unknown)=>String(v??"").replace(/<[^>]*>/g," ").replace(/&nbsp;/gi," ").replace(/&amp;/gi,"&").replace(/&quot;/gi,'"').replace(/&#39;|&apos;/gi,"'").replace(/\s+/g," ").trim();
const html=(v:unknown)=>txt(String(v??"").replace(/<script[\s\S]*?<\/script>/gi," ").replace(/<style[\s\S]*?<\/style>/gi," ").replace(/<br\s*\/?>/gi,"\n").replace(/<\/(p|div|li|h[1-6])>/gi,"\n"));
function boardFromUrl(raw:string){
 try{
  const u=new URL(raw),p=u.pathname.split("/").filter(Boolean),h=u.hostname.toLowerCase();
  if(u.protocol!=="https:")return null;
  if(h==="job-boards.greenhouse.io"||h==="boards.greenhouse.io"){const slug=decodeURIComponent(p[0]||"");return slug?{provider:"Greenhouse",slug,region:""}:null}
  if(h==="jobs.lever.co"||h==="jobs.eu.lever.co"){const slug=decodeURIComponent(p[0]||"");return slug?{provider:"Lever",slug,region:h==="jobs.eu.lever.co"?"eu":"us"}:null}
  if(h==="jobs.ashbyhq.com"){const slug=decodeURIComponent(p[0]||"");return slug?{provider:"Ashby",slug,region:""}:null}
  if(h.endsWith(".bamboohr.com"))return {provider:"BambooHR",slug:h.split(".")[0],region:""};
  if(h.endsWith(".breezy.hr"))return {provider:"Breezy",slug:h.split(".")[0],region:""};
  if(h==="ats.rippling.com"||h==="jobs.rippling.com"){const slug=decodeURIComponent(p[0]||"");return slug?{provider:"Rippling",slug,region:""}:null}
  if(h==="careers.smartrecruiters.com"){const slug=decodeURIComponent(p[0]||"");return slug?{provider:"SmartRecruiters",slug,region:""}:null}
  if(h.endsWith(".eightfold.ai")){const tenant=h.split(".")[0];const domain=u.searchParams.get("domain")||tenant+".com";return {provider:"Eightfold",slug:tenant+"~"+domain.toLowerCase(),region:""}}
  const wd=h.match(/^([a-z0-9-]+)\.(wd\d+)\.myworkdayjobs\.com$/);
  if(wd){const parts=p.filter(x=>!/^([a-z]{2}-[A-Z]{2})$/.test(x));const site=parts[0]||"";return site?{provider:"Workday",slug:wd[1]+"~"+wd[2]+"~"+site,region:""}:null}
  if(h.endsWith(".recruitee.com"))return {provider:"Recruitee",slug:h.split(".")[0],region:""};
  if(h.endsWith(".pinpointhq.com"))return {provider:"Pinpoint",slug:h.split(".")[0],region:""};
  if(h.endsWith(".teamtailor.com"))return {provider:"Teamtailor",slug:h.split(".")[0],region:""};
  if(h.endsWith(".jobs.personio.de")||h.endsWith(".jobs.personio.com"))return {provider:"Personio",slug:h.split(".")[0],region:h.endsWith(".com")?"com":"de"};
  if(h==="apply.workable.com"||h==="jobs.workable.com"){
   const at=decodeURIComponent(u.pathname).match(/-at-([a-z0-9-]+)/i);
   const first=p[0]||"";
   const slug=at?.[1]||(first&&first!=="j"&&first!=="view"?first:"");
   return slug?{provider:"Workable",slug,region:""}:null;
  }
 }catch{}return null;
}
function applyUrl(raw:string,provider:string,slug:string){
 try{
  const u=new URL(String(raw||""));if(u.protocol!=="https:")return "";const h=u.hostname.toLowerCase();
  const ok=provider==="Greenhouse"?(h==="job-boards.greenhouse.io"||h==="boards.greenhouse.io")
   :provider==="Lever"?(h==="jobs.lever.co"||h==="jobs.eu.lever.co")
   :provider==="Ashby"?h==="jobs.ashbyhq.com"
   :provider==="Workable"?(h==="apply.workable.com"||h==="jobs.workable.com"||h==="www.workable.com")
   :provider==="Recruitee"?h===slug.toLowerCase()+".recruitee.com"
   :provider==="Teamtailor"?h===slug.toLowerCase()+".teamtailor.com"
   :provider==="Personio"?(h===slug.toLowerCase()+".jobs.personio.de"||h===slug.toLowerCase()+".jobs.personio.com")
   :provider==="Pinpoint"?h===slug.toLowerCase()+".pinpointhq.com"
   :provider==="BambooHR"?h===slug.toLowerCase()+".bamboohr.com"
   :provider==="Breezy"?h===slug.toLowerCase()+".breezy.hr"
   :provider==="Rippling"?(h==="ats.rippling.com"||h==="jobs.rippling.com")
   :provider==="SmartRecruiters"?h==="careers.smartrecruiters.com"
   :provider==="Workday"?h===slug.split("~")[0]+"."+slug.split("~")[1]+".myworkdayjobs.com"
   :provider==="Eightfold"?h===slug.split("~")[0]+".eightfold.ai":false;
  return ok?u.href:"";
 }catch{return ""}
}
function frLocation(s:string,remote:boolean){const v=clean(s);return /\b(france|fr|ile de france|paris|lyon|marseille|bordeaux|lille|toulouse|nantes|nice|strasbourg|montpellier|rennes|grenoble|rouen|dijon|tours|reims|angers|metz|nancy|caen|amiens|clermont|limoges|perpignan|orleans|aix en provence|saint denis|bobigny|creteil|nanterre|cergy|evry|versailles|antibes|cannes|pau|bayonne|annecy|chambery|besancon|poitiers|la rochelle|valence|avignon|le havre|saint etienne|mulhouse|colmar|brest|vannes|quimper|lorient|niort|arras|calais|dunkerque)\b/.test(v)||(remote&&/\b(remote|teletravail|work from home)\b/.test(v)&&/\b(france|fr|europe|worldwide|global|emea|european union|anywhere)\b/.test(v))}
function dateIso(v:any){if(!v)return null;const n=Number(v);const d=typeof v==="number"||/^\d{10,13}$/.test(String(v))?new Date(n<1e12?n*1000:n):new Date(String(v));return Number.isNaN(d.getTime())?null:d.toISOString()}
function contract(v:string,title:string=""){const x=clean(v),t=clean(title);if(/apprent|altern/.test(t)||/apprent|altern/.test(x))return ["Alternance",v||"Alternance détectée dans le titre"];if(/intern|stage/.test(x))return ["Stage",v];if(/permanent|full time|fulltime|indefinite|cdi/.test(x))return ["CDI",v||"CDI"];if(/fixed term|temporary|contract|cdd/.test(x))return ["CDD",v];if(/part time/.test(x))return ["Temps partiel",v];if(/freelance/.test(x))return ["Freelance",v];return ["Autre",v||"Contrat à préciser"]}
function flags(j:any){
 const co=clean([j.company,j.sector,j.department].join(" ")),td=clean(j.title+" "+j.description),all=co+" "+td,reviewContext=co+" "+clean(j.title),out:string[]=[];
 const bank=/\b(banks?|banking|banques?|banquier|riba|credits?|loans?|lending|mortgages?|prets?|emprunts?|credit unions?)\b|consumer finance|mortgage lending|interest based|interest bearing|conventional banking|conventional finance/;
 const banks=/\b(barclays|hsbc|jpmorgan|deutsche bank|santander|bnp paribas|societe generale|credit agricole|natwest|lloyds|citigroup|bank of america|wells fargo|la banque postale|caisse d epargne|banque populaire|credit mutuel|lcl|boursobank|fortuneo|bforbank|monabanq|hello bank|paypal)\b/;
 if(bank.test(co+" "+clean(j.title))||banks.test(co))out.push("BLOCAGE CHARTE — banque, crédit, prêt à intérêts ou riba détecté");
 const paypal=/\bpaypal\b/;
 const music=/\b(music|musical|musician|musicologist|record label|recording artist|music publishing|music publisher|recording studio|songwriter|sound engineer|music producer|music researcher|music research|musique|musicien|label musical|studio d enregistrement|spotify|deezer|sacem|live nation)\b/;
 if(paypal.test(co)||paypal.test(clean(j.title)))out.push("BLOCAGE CHARTE — PayPal exclu");
 if(music.test(co+" "+clean(j.title)))out.push("BLOCAGE CHARTE — secteur ou métier lié à la musique");
 const hard:Array<[string,RegExp]>=[["alcool",/\b(alcohol|beer|wine|spirits|brewery|distillery|winery|diageo|pernod ricard|heineken|carlsberg|alcool|biere|vin|spiritueux)\b/],["tabac / nicotine",/\b(tobacco|cigarette|vape|vaping|nicotine|tabac)\b/],["jeux d'argent",/\b(casino|gambling|betting|sportsbook|wager|lottery|pari sportifs|jeux d argent)\b/],["armement",/\b(weapon|firearm|ammunition|arms manufacturer|military weapons|armement|armes|munitions)\b/],["porc",/\b(pork|bacon|ham|porc|charcuterie)\b/],["contenu adulte",/\b(porn|pornography|adult content|escort service|pornographie)\b/]];
 for(const [name,re] of hard)if(re.test(all))out.push("BLOCAGE CHARTE — activité exclue détectée : "+name);
 const review:Array<[string,RegExp]>=[["Finance / fintech à examiner",/\b(fintech|financial services|financial institution|insurance|investment|investissement|crypto|cryptocurrency|payments|payment processor|asset management|wealth management|brokerage|assurance (vie|auto|habitation|emprunteur|sante|iard)|assureur|courtier en assurance|gestionnaire en assurance|conseiller assurance|souscripteur assurance)\b/],["Alcool à examiner",/\b(beverage|boissons|alcohol|beer|wine|spirits|brewery|alcool|biere|vin)\b/],["Tabac / vapotage à examiner",/\b(tobacco|cigarette|vape|nicotine|tabac)\b/],["Jeux d'argent à examiner",/\b(casino|gambling|betting|sportsbook|pari|jeux d argent)\b/],["Armement / défense à examiner",/\b(military|weapon|firearm|ammunition|defense|defence|armement|armes)\b/],["Porc à examiner",/\b(pork|bacon|ham|porc|charcuterie)\b/]];
 for(const [name,re] of review){
  const target=name==="Finance / fintech à examiner"||name==="Armement / défense à examiner"?reviewContext:all;
  if(re.test(target)&&!out.includes(name))out.push(name);
 }
 return [...new Set(out)];
}
const xmlParser=new XMLParser({ignoreAttributes:false,removeNSPrefix:true,cdataPropName:"__cdata",textNodeName:"#text",parseTagValue:false,trimValues:true});
const xmlValue=(v:any):string=>{if(v==null)return "";if(typeof v==="string"||typeof v==="number")return String(v).trim();if(typeof v==="object")return String(v.__cdata??v["#text"]??"").trim();return ""};
const asArray=(v:any):any[]=>v==null?[]:Array.isArray(v)?v:[v];
function parseCsv(input:string){
 const rows:string[][]=[];let row:string[]=[],field="",quoted=false;
 for(let i=0;i<input.length;i++){const ch=input[i];
  if(quoted){if(ch==='"'&&input[i+1]==='"'){field+='"';i++;}else if(ch==='"')quoted=false;else field+=ch;}
  else if(ch==='"')quoted=true;
  else if(ch===','){row.push(field);field="";}
  else if(ch==='\n'){row.push(field);rows.push(row);row=[];field="";}
  else if(ch!=='\\r')field+=ch;
 }
 if(field.length||row.length){row.push(field);rows.push(row);}
 return rows;
}
async function getBoard(b:any){
 if(b.provider==="Eightfold"){
  const [tenant,domain]=String(b.slug||"").split("~");
  if(!tenant||!domain||!/^[a-z0-9.-]+$/.test(tenant)||!/^[a-z0-9.-]+$/.test(domain))throw new Error("Identifiants Eightfold invalides");
  const host=tenant+".eightfold.ai",base="https://"+host,postings:any[]=[];let total=0;
  for(let page=0;page<2;page++){
   const endpoint=base+"/api/pcsx/search?domain="+encodeURIComponent(domain)+"&query=&location=&start="+(page*10)+"&sort_by=timestamp";
   const response=await fetch(endpoint,{headers:{Accept:"application/json","User-Agent":"MIZAN-JobBoard/1.0"},signal:AbortSignal.timeout(9000)});
   if(!response.ok)throw new Error("Eightfold HTTP "+response.status);
   const payload=await response.json(),data=payload.data||payload;
   const batch=Array.isArray(data.positions)?data.positions:(Array.isArray(payload.positions)?payload.positions:[]);
   if(page===0)total=Number(data.count||payload.count||0);
   if(!batch.length)break;
   const normalized=batch.map((x:any)=>{
    const id=String(x.position_id||x.positionId||x.id||"");
    const locations=x.standardizedLocations||x.locations||[];
    const loc=txt(Array.isArray(locations)?locations.map((v:any)=>[v.city,v.region,v.country,v.name].filter(Boolean).join(", ")).join(" · "):(x.location||x.locationsText||""));
    const raw=String(x.publicUrl||x.public_url||x.jobUrl||x.url||"");
    const url=raw.startsWith("https://")?raw:(id?base+"/careers/job/"+encodeURIComponent(id)+"?domain="+encodeURIComponent(domain):"");
    return {id,title:txt(x.title||x.name),city:loc||txt(x.location||x.locationsText||""),description:html(x.job_description||x.description||""),type:txt(x.employment_type||x.employmentType||""),salary:txt(x.salary||""),remote:/remote|hybrid|teletravail/i.test(String(x.work_location_option||x.workplaceType||"")+" "+loc),date:dateIso(x.t_create||x.created_at||x.posted_at),url,sector:txt(x.department||x.job_family||""),department:txt(x.team||"")};
   }).filter((x:any)=>x.id&&x.title&&x.url&&frLocation(x.city,x.remote));
   const details=await Promise.all(normalized.slice(0,4).map(async(j:any)=>{
    try{const d=await fetch(base+"/api/pcsx/position_details?position_id="+encodeURIComponent(j.id)+"&domain="+encodeURIComponent(domain)+"&hl=en",{headers:{Accept:"application/json","User-Agent":"MIZAN-JobBoard/1.0"},signal:AbortSignal.timeout(7000)});if(!d.ok)return j;const raw=await d.json(),v=raw.data||raw;return {...j,description:html(v.jobDescription||v.job_description||v.description||j.description),city:j.city||txt(v.location||v.primaryLocation||""),url:v.publicUrl||v.public_url||j.url};}catch{return j}
   }));
   postings.push(...normalized.map((j:any)=>details.find((x:any)=>x.id===j.id)||j));
   if((page+1)*10>=Math.min(total||10,20))break;
  }
  return postings;
 }
 if(b.provider==="Workday"){
  const [tenant,shard,site]=String(b.slug||"").split("~");
  if(!tenant||!shard||!site)throw new Error("Identifiants Workday incomplets");
  const host=tenant+"."+shard+".myworkdayjobs.com";
  const endpoint="https://"+host+"/wday/cxs/"+tenant+"/"+site+"/jobs";
  const postings:any[]=[];let offset=0,total=0;
  for(let page=0;page<10;page++){
   const response=await fetch(endpoint,{method:"POST",headers:{Accept:"application/json","Content-Type":"application/json","User-Agent":"MIZAN-JobBoard/1.0"},body:JSON.stringify({appliedFacets:{},limit:20,offset,searchText:""}),signal:AbortSignal.timeout(10000)});
   if(!response.ok)throw new Error("Workday HTTP "+response.status);
   const data=await response.json();if(page===0)total=Number(data.total||0);
   const batch=Array.isArray(data.jobPostings)?data.jobPostings:[];
   if(!batch.length)break;
   for(const x of batch){
    const externalPath=String(x.externalPath||"");const id=externalPath.split("/").filter(Boolean).pop()||String(x.jobId||x.id||"");
    const url=externalPath.startsWith("http")?externalPath:"https://"+host+"/"+site+externalPath;
    postings.push({id,title:txt(x.title),city:txt(x.locationsText||x.location||""),description:"",type:"",salary:"",remote:/remote|teletravail/i.test(String(x.remoteType||"")+" "+String(x.locationsText||"")),date:dateIso(x.postedOn),url,sector:"",department:""});
   }
   offset+=batch.length;if(offset>=Math.min(total||offset,200))break;
  }
  return postings.filter((x:any)=>x.id&&x.title&&x.url);
 }
 const s=encodeURIComponent(b.slug);let url="";
 if(b.provider==="Greenhouse")url="https://boards-api.greenhouse.io/v1/boards/"+s+"/jobs?content=true";
 else if(b.provider==="Lever")url="https://api"+(b.region==="eu"?".eu":"")+".lever.co/v0/postings/"+s+"?mode=json";
 else if(b.provider==="Ashby")url="https://api.ashbyhq.com/posting-api/job-board/"+s+"?includeCompensation=true";
 else if(b.provider==="Workable")url="https://www.workable.com/api/accounts/"+s+"?details=true";
 else if(b.provider==="Recruitee")url="https://"+s+".recruitee.com/api/offers";
 else if(b.provider==="Pinpoint")url="https://"+s+".pinpointhq.com/postings.json?utm_medium=job_board&utm_source=MIZAN";
 else if(b.provider==="Teamtailor")url="https://"+s+".teamtailor.com/jobs.rss?per_page=100&offset=0";
 else if(b.provider==="Personio")url="https://"+s+".jobs.personio.de/xml?language=en";
 else if(b.provider==="BambooHR")url="https://"+s+".bamboohr.com/careers/list";
 else if(b.provider==="Breezy")url="https://"+s+".breezy.hr/json?verbose=true";
 else if(b.provider==="Rippling")url="https://api.rippling.com/platform/api/ats/v1/board/"+s+"/jobs";
 else if(b.provider==="SmartRecruiters")url="https://api.smartrecruiters.com/v1/companies/"+s+"/postings?limit=100&offset=0";
 let r=await fetch(url,{headers:{Accept:b.provider==="Teamtailor"||b.provider==="Personio"?"application/xml":"application/json","User-Agent":"MIZAN-JobBoard/1.0"},signal:AbortSignal.timeout(8000)});
 if(!r.ok&&b.provider==="Lever"&&b.region!=="eu"){const eu=await fetch("https://api.eu.lever.co/v0/postings/"+s+"?mode=json",{headers:{Accept:"application/json","User-Agent":"MIZAN-JobBoard/1.0"},signal:AbortSignal.timeout(8000)});if(eu.ok)r=eu;}
 if(!r.ok&&b.provider==="Personio"){const alt=await fetch("https://"+s+".jobs.personio.com/xml?language=en",{headers:{Accept:"application/xml","User-Agent":"MIZAN-JobBoard/1.0"},signal:AbortSignal.timeout(8000)});if(alt.ok)r=alt;}
 if(!r.ok)throw new Error("HTTP "+r.status);
 let list:any[]=[];
 if(b.provider==="Teamtailor"){
  const parsed=xmlParser.parse(await r.text()),items=asArray(parsed?.rss?.channel?.item);
  list=items.map((x:any)=>{const locations=asArray(x.locations?.location||x.location);const loc=locations.map((v:any)=>[xmlValue(v.name),xmlValue(v.city),xmlValue(v.country)].filter(Boolean).join(", ")).filter(Boolean).join(" · ");const link=xmlValue(x.link);return {id:xmlValue(x.guid)||link,title:xmlValue(x.title),city:loc||xmlValue(x.location),description:html(xmlValue(x.description)),type:xmlValue(x.employmentType||x.employment_type),salary:"",remote:/fully|hybrid|remote/i.test(xmlValue(x.remoteStatus||x.remote_status)+" "+loc),date:dateIso(xmlValue(x.pubDate)),url:link,sector:xmlValue(x.department),department:xmlValue(x.role)};});
 }else if(b.provider==="Personio"){
  const parsed=xmlParser.parse(await r.text()),positions=asArray(parsed?.["workzag-jobs"]?.position);
  list=positions.map((x:any)=>{const extra=asArray(x.additionalOffices?.office).map(xmlValue);const loc=[xmlValue(x.office),...extra].filter(Boolean).join(" · ");const sections=asArray(x.jobDescriptions?.jobDescription).map((d:any)=>[xmlValue(d.name),xmlValue(d.value)].filter(Boolean).join("\n"));const id=xmlValue(x.id);const salary=x.salaryInformation?JSON.stringify(x.salaryInformation):"";return {id,title:xmlValue(x.name),city:loc,description:html(sections.join("\n\n")),type:xmlValue(x.employmentType)+" "+xmlValue(x.schedule),salary,remote:/remote|home office|mobile|mobil|telework|teletravail/i.test(loc),date:dateIso(xmlValue(x.createdAt)),url:"https://"+s+".jobs.personio.de/job/"+id,sector:xmlValue(x.recruitingCategory),department:xmlValue(x.department)};});
 }else{
  const data=await r.json();
  if(b.provider==="Greenhouse")list=data.jobs||[];
  else if(b.provider==="SmartRecruiters")list=data.content||data.postings||[];
  else if(b.provider==="BambooHR")list=data.result||data.jobs||[];
  else if(b.provider==="Breezy")list=Array.isArray(data)?data:(data.jobs||data.data||[]);
  else if(b.provider==="Rippling")list=Array.isArray(data)?data:(data.jobs||data.results||data.data||[]);
  else if(b.provider==="Lever")list=Array.isArray(data)?data:[];
  else if(b.provider==="Ashby")list=data.jobs||[];
  else if(b.provider==="Workable")list=data.jobs||data.positions||[];
  else if(b.provider==="Recruitee")list=Array.isArray(data)?data:data.offers||data.jobs||data.data||[];
  else if(b.provider==="Pinpoint")list=data.data||data.jobs||data.postings||[];
  list=list.map((x:any)=>{
   if(b.provider==="SmartRecruiters"){const loc=txt(x.location?.fullLocation||[x.location?.city,x.location?.region,x.location?.country].filter(Boolean).join(", "));const sections=x.jobAd?.sections||{};const description=[sections.jobDescription?.text,sections.qualifications?.text,sections.additionalInformation?.text].filter(Boolean).join("\n\n");const id=String(x.id||"");return {id,title:txt(x.name),city:loc,description:html(description),type:txt(x.typeOfEmployment?.label||""),salary:"",remote:/remote|teletravail/i.test(loc),date:dateIso(x.releasedDate),url:"https://careers.smartrecruiters.com/"+s+"/"+id,sector:txt(x.department?.label||""),department:txt(x.function?.label||"")};}
   if(b.provider==="BambooHR"){const id=String(x.id||x.jobId||"");const office=x.location||{},ats=x.atsLocation||{};const loc=txt([office.city,office.state].filter(Boolean).join(", ")||[ats.city,ats.state||ats.province,ats.country].filter(Boolean).join(", "));const remote=Boolean(x.isRemote)||String(x.locationType)==="1";return {id,title:txt(x.jobOpeningName||x.title||x.name),city:loc,description:html(x.description||""),type:txt(x.employmentStatusLabel||x.employmentStatus||x.type||""),salary:"",remote,date:dateIso(x.datePosted||x.postingDate||x.createdAt),url:"https://"+s+".bamboohr.com/careers/"+id,sector:txt(x.departmentLabel||x.department||""),department:txt(x.departmentLabel||"")};}
   if(b.provider==="Breezy"){const id=String(x.id||x._id||"");const loc=txt(x.location?.name||x.location||x.locations?.map?.((v:any)=>typeof v==="string"?v:(v.name||[v.city,v.state,v.country].filter(Boolean).join(", "))).join(" · ")||"");const rawUrl=String(x.url||x.public_url||"");const safeUrl=applyUrl(rawUrl,b.provider,b.slug)||"https://"+s+".breezy.hr/p/"+id;return {id,title:txt(x.name||x.title),city:loc,description:html(x.description||x.description_html||""),type:txt(x.type||x.employment_type||""),salary:txt(x.salary||""),remote:/remote|hybrid|teletravail/i.test(loc+" "+String(x.remote||"")),date:dateIso(x.published_date||x.published_at),url:safeUrl,sector:txt(x.department||""),department:txt(x.department||"")};}
   if(b.provider==="Rippling"){const id=String(x.uuid||x.id||"");const loc=txt(x.workLocation?.label||x.location?.name||x.location||x.locations?.map?.((v:any)=>v.name||v).join(" · ")||"");const rawUrl=String(x.url||x.job_url||x.apply_url||"");const safeUrl=rawUrl.startsWith("https://")?rawUrl:"https://ats.rippling.com/"+s+"/jobs/"+id;return {id,title:txt(x.title||x.name),city:loc,description:html(x.description||x.description_html||""),type:txt(x.employment_type||x.type||""),salary:txt(x.salary||""),remote:/remote|teletravail/i.test(loc+" "+String(x.workplace_type||"")),date:dateIso(x.published_at||x.created_at),url:safeUrl,sector:txt(x.department?.label||x.department||""),department:txt(x.team?.label||x.team||"")};}
   if(b.provider==="Pinpoint"){const loc=txt(x.location?.name||x.location_name||"");const dep=txt(x.department?.name||x.department||"");const description=[x.description,x.key_responsibilities,x.skills_knowledge_expertise,x.benefits].filter(Boolean).join("\n\n");return {id:String(x.id||""),title:txt(x.title),city:loc,description:html(description),type:txt(x.employment_type_text||x.employment_type||""),salary:txt(x.compensation||""),remote:/remote|teletravail/i.test(String(x.workplace_type||x.workplace_type_text||"")),date:dateIso(x.published_at||x.created_at),url:applyUrl(x.url,b.provider,b.slug),sector:dep,department:txt(x.division?.name||"")};}
   if(b.provider==="Greenhouse"){const loc=txt(x.location?.name||"");return {id:String(x.id||""),title:txt(x.title),city:loc,description:html(x.content),type:txt(x.metadata?.find?.((m:any)=>/employment/i.test(m.name||""))?.value||""),salary:txt(x.pay_range||""),remote:/remote|teletravail/i.test(loc),date:dateIso(x.first_published||x.updated_at),url:applyUrl(x.absolute_url,b.provider,b.slug),sector:txt((x.departments||[]).map((v:any)=>v.name).join(" · ")),department:txt((x.offices||[]).map((v:any)=>v.name).join(" · "))};}
   if(b.provider==="Lever"){const loc=txt(x.categories?.location||x.categories?.allLocations||"");return {id:String(x.id||""),title:txt(x.text),city:loc,description:txt(x.descriptionPlain)||html(x.description),type:txt(x.categories?.commitment||""),salary:txt(x.salaryDescription||""),remote:/remote|teletravail/i.test(String(x.workplaceType||"")+" "+loc),date:dateIso(x.createdAt),url:applyUrl(x.applyUrl||x.hostedUrl,b.provider,b.slug)||applyUrl(x.hostedUrl,b.provider,b.slug),sector:txt(x.categories?.team||x.categories?.department||""),department:txt(x.categories?.department||"")};}
   if(b.provider==="Ashby"){const loc=txt(x.location||x.locationName||"");return {id:String(x.id||x.jobId||""),title:txt(x.title),city:loc,description:txt(x.descriptionPlain)||html(x.descriptionHtml||x.description),type:txt(x.employmentType||""),salary:txt(x.compensation?.compensationTierSummary||x.compensation?.scrapeableCompensationSalarySummary||""),remote:Boolean(x.isRemote)||/remote|teletravail/i.test(String(x.workplaceType||"")+" "+loc),date:dateIso(x.publishedAt),url:applyUrl(x.applyUrl||x.jobUrl,b.provider,b.slug)||applyUrl(x.jobUrl,b.provider,b.slug),sector:txt(x.department||x.team||""),department:txt(x.team||"")};}
   if(b.provider==="Workable"){const location=x.location||{};const loc=txt(location.location_str||[location.city,location.region,location.country].filter(Boolean).join(", ")||x.location_str||"");const url=applyUrl(x.application_url||x.shortlink||x.url,b.provider,b.slug)||applyUrl(x.shortlink||x.url,b.provider,b.slug);const salary=x.salary? [x.salary.salary_from,x.salary.salary_to,x.salary.salary_currency].filter(Boolean).join("– "):"";return {id:String(x.id||x.shortcode||""),title:txt(x.title||x.full_title),city:loc,description:html(x.description||x.description_html||""),type:txt(x.employment_type||x.type||""),salary,remote:Boolean(location.telecommuting)||/remote|hybrid/i.test(String(location.workplace_type||"")),date:dateIso(x.created_at),url,sector:txt(x.department||""),department:txt(x.department||"")};}
   if(b.provider==="Recruitee"){const loc=txt(x.city||x.location||x.location_name||"");const url=applyUrl(x.careers_apply_url||x.careers_url||x.url,b.provider,b.slug)||"https://"+b.slug+".recruitee.com/o/"+String(x.slug||x.id||"");return {id:String(x.id||x.reference||""),title:txt(x.title),city:loc,description:html(x.description||x.description_requirements||""),type:txt(x.employment_type||x.employmentType||""),salary:txt(x.salary||""),remote:/remote|hybrid|teletravail/i.test(loc+" "+String(x.remote||"")),date:dateIso(x.created_at||x.published_at),url,sector:txt(x.department||x.category||""),department:txt(x.department||"")};}
   return x;
  });
 }
 return list.filter((x:any)=>x.id&&x.title&&x.url);
}
function normUrl(raw:string){try{const u=new URL(raw);u.search="";u.hash="";return (u.origin+u.pathname).replace(/\/$/,"").toLowerCase()}catch{return ""}}
Deno.serve(async(req:Request)=>{
 if(req.method!=="POST")return json({error:"Méthode non autorisée."},405);
 try{
  const supabase=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}});
  const body=await req.json().catch(()=>({}));const {data:authorized,error:authError}=await supabase.rpc("validate_mizan_import_token",{p_token:String(body.token||"")});
  if(authError||authorized!==true)return json({error:"Accès refusé."},401);
  let {data:pinpointState,error:pinpointStateError}=await supabase.from("mizan_source_sync_state").select("source_name,last_run_started_at").eq("source_name","PinpointDirectory").maybeSingle();
  if(pinpointStateError)return json({error:"Lecture du curseur Pinpoint impossible.",detail:pinpointStateError.message},500);
  const pinpointSeedDue=!pinpointState?.last_run_started_at||Date.now()-new Date(pinpointState.last_run_started_at).getTime()>86400000;
  let pinpointBoardsAdded=0;
  if(pinpointSeedDue){
   const feed=await fetch("https://storage.stapply.ai/jobs/v1/pinpoint/companies.csv",{headers:{Accept:"text/csv","User-Agent":"MIZAN-JobBoard/1.0"},signal:AbortSignal.timeout(12000)});
   if(!feed.ok)return json({error:"Répertoire public Pinpoint indisponible.",status:feed.status},502);
   const csvRows=parseCsv(await feed.text());
   const pinRows=csvRows.slice(1).map((cols:any[])=>({company_name:txt(cols[0]),board_slug:String(cols[1]||"").trim().toLowerCase(),provider:"pinpoint",source_dataset:"Stapply public company directory",source_license:"CC0 1.0",source_attribution_url:"https://data.stapply.ai/sources/pinpoint",is_active:true})).filter((x:any)=>x.company_name&&/^[a-z0-9-]{1,100}$/.test(x.board_slug));
   if(pinRows.length){
    const saved=await supabase.from("mizan_ats_board_directory").upsert(pinRows,{onConflict:"provider,board_slug",ignoreDuplicates:true});
    if(saved.error)return json({error:"Import du répertoire Pinpoint impossible.",detail:saved.error.message},500);
    pinpointBoardsAdded=pinRows.length;
   }
   const seedState=await supabase.from("mizan_source_sync_state").upsert({source_name:"PinpointDirectory",cursor:String(pinpointBoardsAdded),last_run_started_at:new Date().toISOString(),updated_at:new Date().toISOString(),backfill_complete:true},{onConflict:"source_name"});
   if(seedState.error)return json({error:"Enregistrement du curseur Pinpoint impossible.",detail:seedState.error.message},500);
  }
  let directoryState=await supabase.from("mizan_source_sync_state").select("last_run_started_at").eq("source_name","StoreSignalDirectory").maybeSingle();
  const directorySeedDue=!directoryState.data?.last_run_started_at||Date.now()-new Date(directoryState.data.last_run_started_at).getTime()>86400000;
  let directoryBoardsAdded=0;
  if(directorySeedDue){
   const directoryResponse=await fetch("https://huggingface.co/datasets/storesignalhq/ats-job-boards/resolve/main/boards.csv",{headers:{Accept:"text/csv","User-Agent":"MIZAN-JobBoard/1.0"},signal:AbortSignal.timeout(20000)});
   if(!directoryResponse.ok)return json({error:"Répertoire StoreSignal indisponible.",status:directoryResponse.status},502);
   const directoryRows=parseCsv(await directoryResponse.text());
   const imported=directoryRows.slice(1).map((cols:any[])=>({provider:String(cols[0]||"").trim().toLowerCase(),board_slug:String(cols[1]||"").trim().toLowerCase(),company_name:txt(cols[2])||String(cols[1]||"").trim(),source_dataset:"StoreSignal ATS job boards directory",source_license:"CC BY 4.0",source_attribution_url:"https://huggingface.co/datasets/storesignalhq/ats-job-boards",is_active:true})).filter((x:any)=>["greenhouse","lever","ashby","workable","smartrecruiters","recruitee","personio","teamtailor","bamboohr","breezy","pinpoint","rippling"].includes(x.provider)&&/^[a-z0-9._-]{2,100}$/.test(x.board_slug)&&x.company_name);
   for(let i=0;i<imported.length;i+=500){
    const saved=await supabase.from("mizan_ats_board_directory").upsert(imported.slice(i,i+500),{onConflict:"provider,board_slug",ignoreDuplicates:true});
    if(saved.error)return json({error:"Import du répertoire StoreSignal impossible.",detail:saved.error.message},500);
   }
   directoryBoardsAdded=imported.length;
   const stateSaved=await supabase.from("mizan_source_sync_state").upsert({source_name:"StoreSignalDirectory",cursor:String(directoryBoardsAdded),backfill_complete:true,last_run_started_at:new Date().toISOString(),updated_at:new Date().toISOString()},{onConflict:"source_name"});
   if(stateSaved.error)return json({error:"Enregistrement du répertoire StoreSignal impossible.",detail:stateSaved.error.message},500);
  }
  let eightfoldState=await supabase.from("mizan_source_sync_state").select("last_run_started_at").eq("source_name","EightfoldDirectory").maybeSingle();
  const eightfoldSeedDue=!eightfoldState.data?.last_run_started_at||Date.now()-new Date(eightfoldState.data.last_run_started_at).getTime()>86400000;
  let eightfoldBoardsAdded=0;
  if(eightfoldSeedDue){
   const rosterResponse=await fetch("https://raw.githubusercontent.com/amikai/openings-mcp/main/internal/provider/eightfold/companies.yaml",{headers:{Accept:"text/plain","User-Agent":"MIZAN-JobBoard/1.0"},signal:AbortSignal.timeout(12000)});
   if(!rosterResponse.ok)return json({error:"Répertoire Eightfold public indisponible.",status:rosterResponse.status},502);
   const yaml=await rosterResponse.text();
   const matches=[...yaml.matchAll(/- company:\s*(?:"([^"]+)"|'([^']+)'|([^\n]+))\s*\n\s+tenant:\s*([a-z0-9-]+)\s*\n\s+domain:\s*([a-z0-9.-]+)/gi)];
   const rows=matches.map((m:any)=>({provider:"eightfold",company_name:txt(m[1]||m[2]||m[3]),board_slug:String(m[4]).toLowerCase()+"~"+String(m[5]).toLowerCase(),source_dataset:"ZZZ Eightfold public careers roster - openings-mcp",source_license:"MIT",source_attribution_url:"https://github.com/amikai/openings-mcp",is_active:true})).filter((x:any)=>x.company_name&&/^[a-z0-9-]+~[a-z0-9.-]+$/.test(x.board_slug));
   for(let i=0;i<rows.length;i+=100){const saved=await supabase.from("mizan_ats_board_directory").upsert(rows.slice(i,i+100),{onConflict:"provider,board_slug",ignoreDuplicates:true});if(saved.error)return json({error:"Import du répertoire Eightfold impossible.",detail:saved.error.message},500);}
   eightfoldBoardsAdded=rows.length;
   const savedState=await supabase.from("mizan_source_sync_state").upsert({source_name:"EightfoldDirectory",cursor:String(eightfoldBoardsAdded),backfill_complete:true,last_run_started_at:new Date().toISOString(),updated_at:new Date().toISOString()},{onConflict:"source_name"});
   if(savedState.error)return json({error:"Enregistrement du répertoire Eightfold impossible.",detail:savedState.error.message},500);
  }
  let workdayState=await supabase.from("mizan_source_sync_state").select("last_run_started_at").eq("source_name","WorkdayDirectory").maybeSingle();
  const workdaySeedDue=!workdayState.data?.last_run_started_at||Date.now()-new Date(workdayState.data.last_run_started_at).getTime()>86400000;
  let workdayBoardsAdded=0;
  if(workdaySeedDue){
   const workdayResponse=await fetch("https://raw.githubusercontent.com/ConorsCode/open-jobs-data/main/companies.json",{headers:{Accept:"application/json","User-Agent":"MIZAN-JobBoard/1.0"},signal:AbortSignal.timeout(12000)});
   if(!workdayResponse.ok)return json({error:"Répertoire Workday public indisponible.",status:workdayResponse.status},502);
   const companies=await workdayResponse.json();
   const workdayRows=(Array.isArray(companies)?companies:[]).filter((x:any)=>x.platform==="workday"&&x.workday?.tenant&&x.workday?.shard&&x.workday?.site).map((x:any)=>({provider:"workday",company_name:txt(x.name),board_slug:String(x.workday.tenant)+"~"+String(x.workday.shard)+"~"+String(x.workday.site),source_dataset:"WorkdayDirectory - ConorsCode open-jobs-data",source_license:"MIT (repository)",source_attribution_url:"https://github.com/ConorsCode/open-jobs-data",is_active:true}));
   if(workdayRows.length){const saved=await supabase.from("mizan_ats_board_directory").upsert(workdayRows,{onConflict:"provider,board_slug",ignoreDuplicates:true});if(saved.error)return json({error:"Import du répertoire Workday impossible.",detail:saved.error.message},500);}
   workdayBoardsAdded=workdayRows.length;
   const stateSaved=await supabase.from("mizan_source_sync_state").upsert({source_name:"WorkdayDirectory",cursor:String(workdayBoardsAdded),backfill_complete:true,last_run_started_at:new Date().toISOString(),updated_at:new Date().toISOString()},{onConflict:"source_name"});
   if(stateSaved.error)return json({error:"Enregistrement du répertoire Workday impossible.",detail:stateSaved.error.message},500);
  }
  let {data:discoveryState}=await supabase.from("mizan_source_sync_state").select("*").eq("source_name","ATSDiscovery").maybeSingle();
  if(!discoveryState){const created=await supabase.from("mizan_source_sync_state").insert({source_name:"ATSDiscovery",cursor:"",backfill_complete:false,updated_at:new Date().toISOString()}).select("*").single();if(created.error)return json({error:"Création du curseur de découverte impossible.",detail:created.error.message},500);discoveryState=created.data;}
  const since=discoveryState?.last_run_started_at?new Date(new Date(discoveryState.last_run_started_at).getTime()-120000).toISOString():"2020-01-01T00:00:00.000Z";
  const {data:recent,error:recentError}=await supabase.from("jobs").select("company_name,source_url").eq("source_type","partner").not("source_url","is",null).gt("created_at",since).order("created_at",{ascending:true}).limit(1000);
  if(recentError)return json({error:"Découverte des nouvelles pages carrières impossible.",detail:recentError.message},500);
  const discovered:any[]=[];
  for(const row of recent||[]){
   let b=boardFromUrl(String(row.source_url||""));
   if(!b){try{const u=new URL(String(row.source_url||""));if(u.hostname==="apply.workable.com"&&u.pathname.startsWith("/j/")){const slug=clean(row.company_name).replace(/\\s+/g,"-");if(slug)b={provider:"Workable",slug,region:""};}}catch{}}
   if(!b)continue;
   const providerKey=String(b.provider).toLowerCase();
   if(!["greenhouse","lever","ashby","workable","recruitee","teamtailor","personio","pinpoint","smartrecruiters","bamboohr","breezy","rippling","workday","eightfold"].includes(providerKey))continue;
   const attribution:any={workday:"https://github.com/ConorsCode/open-jobs-data",workable:"https://help.workable.com/hc/en-us/articles/115012771647-Using-the-Workable-API-to-create-a-careers-page",recruitee:"https://support.recruitee.com/en/articles/1066282-api-documentation",teamtailor:"https://support.teamtailor.com/en/articles/11171756-rss-feed-how-to-guide",personio:"https://developer.personio.de/v1.0/reference/get_xml",pinpoint:"https://developers.pinpointhq.com/docs/jobs-json-endpoint"};
   discovered.push({provider:providerKey,company_name:txt(row.company_name)||b.slug,board_slug:b.slug,source_dataset:"MIZAN discovered public ATS links",source_license:"Public employer career feed; vendor documentation",source_attribution_url:attribution[providerKey]||"https://github.com/wassimmsalmiit-afk/mizan",is_active:true});
  }
  if(discovered.length){const saved=await supabase.from("mizan_ats_board_directory").upsert(discovered,{onConflict:"provider,board_slug",ignoreDuplicates:true});if(saved.error)return json({error:"Enregistrement des nouveaux ATS impossible.",detail:saved.error.message},500);}
  const discoverySaved=await supabase.from("mizan_source_sync_state").update({last_run_started_at:new Date().toISOString(),updated_at:new Date().toISOString()}).eq("source_name","ATSDiscovery");
  if(discoverySaved.error)return json({error:"Mise à jour du curseur de découverte impossible.",detail:discoverySaved.error.message},500);
  let {data:state,error:stateErr}=await supabase.from("mizan_source_sync_state").select("*").eq("source_name","PublicATS").maybeSingle();
   if(stateErr)return json({error:stateErr.message},500);
   if(!state){const r=await supabase.from("mizan_source_sync_state").insert({source_name:"PublicATS",cursor:"0",backfill_complete:false,updated_at:new Date().toISOString()}).select("*").single();if(r.error)return json({error:r.error.message},500);state=r.data}
   const countResult=await supabase.from("mizan_ats_board_directory").select("provider",{count:"exact",head:true}).eq("is_active",true);
   if(countResult.error)return json({error:"Comptage du répertoire ATS impossible.",detail:countResult.error.message},500);
   const total=countResult.count||0;if(!total)return json({source:"PublicATS",boards:0,inserted:0});
   let index=Number.parseInt(String(state.cursor||"0"),10)||0;if(index>=total)index=0;
   const providerNames:any={greenhouse:"Greenhouse",lever:"Lever",ashby:"Ashby",workable:"Workable",recruitee:"Recruitee",teamtailor:"Teamtailor",personio:"Personio",pinpoint:"Pinpoint",smartrecruiters:"SmartRecruiters",bamboohr:"BambooHR",breezy:"Breezy",rippling:"Rippling",workday:"Workday",eightfold:"Eightfold"};
   const page=await supabase.from("mizan_ats_board_directory").select("provider,company_name,board_slug,source_dataset").eq("is_active",true).order("source_dataset",{ascending:false}).order("board_slug").order("provider").range(index,Math.min(index+7,total-1));
   if(page.error)return json({error:"Lecture du lot ATS impossible.",detail:page.error.message},500);
   const batch:any[]=(page.data||[]).map((row:any)=>({provider:providerNames[String(row.provider||"").toLowerCase()],slug:String(row.board_slug||""),region:"",company:txt(row.company_name)||String(row.board_slug||"")}));
   if(batch.length<40&&total>batch.length){const wrap=await supabase.from("mizan_ats_board_directory").select("provider,company_name,board_slug,source_dataset").eq("is_active",true).order("source_dataset",{ascending:false}).order("board_slug").order("provider").range(0,7-batch.length);if(wrap.error)return json({error:"Lecture du lot ATS complémentaire impossible.",detail:wrap.error.message},500);for(const row of wrap.data||[])batch.push({provider:providerNames[String(row.provider||"").toLowerCase()],slug:String(row.board_slug||""),region:"",company:txt(row.company_name)||String(row.board_slug||"")});}
   const allCount=total;
   const candidates:any[]=[],seenUrls=new Set<string>(),seenKeys=new Set<string>(),errors:string[]=[];
  for(let offset=0;offset<batch.length;offset+=2){
    const chunk=batch.slice(offset,offset+2);
    const fetched=await Promise.all(chunk.map(async(b:any)=>{
     try{return {b,offers:await getBoard(b),error:""}}
     catch(e){return {b,offers:[],error:e instanceof Error?e.message:"erreur réseau"}}
    }));
    for(const result of fetched){
     const b=result.b;
     if(result.error){errors.push(b.provider+":"+b.slug+" "+result.error);continue}
     for(const j of result.offers){
      if(!frLocation(j.city,j.remote))continue;
      const u=normUrl(j.url),k=[dbKey(b.company),dbKey(j.title),dbKey(j.city)].join("|");
      if(!u||seenUrls.has(u)||seenKeys.has(k))continue;
      seenUrls.add(u);seenKeys.add(k);
      candidates.push({b,j,u,k});
     }
    }
   }
   const candidateUrls=[...new Set(candidates.map((x:any)=>x.u))];
   const candidateKeys=[...new Set(candidates.map((x:any)=>x.k))];
   const existingUrls=new Set<string>(),existingKeys=new Set<string>();
   for(let i=0;i<candidateUrls.length;i+=100){
    const {data,error}=await supabase.from("jobs").select("source_url_normalized").in("status",["active","pending"]).in("source_url_normalized",candidateUrls.slice(i,i+100));
    if(error)return json({error:"Déduplication URL ATS impossible.",detail:error.message},500);
    for(const row of data||[])if(row.source_url_normalized)existingUrls.add(String(row.source_url_normalized));
   }
   for(let i=0;i<candidateKeys.length;i+=100){
    const {data,error}=await supabase.from("jobs").select("job_dedupe_key").in("status",["active","pending"]).in("job_dedupe_key",candidateKeys.slice(i,i+100));
    if(error)return json({error:"Déduplication titre/entreprise ATS impossible.",detail:error.message},500);
    for(const row of data||[])if(row.job_dedupe_key)existingKeys.add(String(row.job_dedupe_key));
   }
   const rows:any[]=[];
   for(const candidate of candidates){
    const {b,j,u,k}=candidate;
    if(existingUrls.has(u)||existingKeys.has(k))continue;
    existingUrls.add(u);existingKeys.add(k);
    const f=flags({...j,company:b.company}),ct=contract(j.type,j.title);
    rows.push({employer_id:null,company_name:b.company.slice(0,240),title:j.title.slice(0,240),description:j.description.slice(0,30000),city:(j.city||"France · localisation à confirmer").slice(0,180),contract_type:ct[0],contract_label:ct[1],salary_text:(j.salary||"Non communiqué").slice(0,140),activity_sector:(j.sector||j.department||"Secteur à préciser").slice(0,160),remote_possible:Boolean(j.remote),entry_level:/entry|junior|intern|graduate|debutant/i.test(clean(j.title+" "+j.description.slice(0,1200))),dress_code_policy:"",dress_code_status:"not_provided",status:"pending",source_type:"partner",source_name:b.provider,source_id:"publicats:"+b.provider.toLowerCase()+":"+b.slug+":"+j.id,source_url:j.url,source_updated_at:j.date,company_activity:[j.sector,j.department].filter(Boolean).join(" · ").slice(0,1000),products_services:"",mission_details:j.description.slice(0,3000),moderation_flags:f,charter_status:"pending_review"});
   }
  let inserted:any[]=[];if(rows.length){const r=await supabase.from("jobs").upsert(rows,{onConflict:"source_type,source_id",ignoreDuplicates:true}).select("id,moderation_flags");if(r.error)return json({error:r.error.message},500);inserted=r.data||[]}
  let approved=0,rejected=0,pendingReview:number|null=null;
  if(inserted.length){
   for(const provider of [...new Set(batch.map((b:any)=>b.provider).filter(Boolean))] as string[]){
    for(let i=0;i<4;i++){
     const {data:reviewResult,error:reviewError}=await supabase.rpc("review_mizan_imported_jobs_batch",{p_source_name:provider,p_limit:500});
     if(reviewError)return json({error:"Modération en lot ATS impossible.",detail:reviewError.message},500);
     const a=Number(reviewResult?.approved||0),r=Number(reviewResult?.rejected||0);
     approved+=a;rejected+=r;
     if(a+r===0)break;
    }
    const {count,error:pendingError}=await supabase.from("jobs").select("id",{count:"exact",head:true}).eq("source_name",provider).eq("status","pending");
    if(pendingError)return json({error:"Comptage des annonces ATS en attente impossible.",detail:pendingError.message},500);
    pendingReview=(pendingReview||0)+(count||0);
   }
  }
  const next=(index+batch.length)%allCount,now=new Date().toISOString();const saved=await supabase.from("mizan_source_sync_state").update({cursor:String(next),backfill_complete:next===0,updated_at:now,last_run_started_at:now}).eq("source_name","PublicATS");if(saved.error)return json({error:saved.error.message},500);
  return json({source:"PublicATS",boards:allCount,pinpointBoardsAdded,directoryBoardsAdded,eightfoldBoardsAdded,processed:batch.map((b:any)=>b.provider+":"+b.slug),inserted:inserted.length,approved,rejected,pendingReview,errors,message:"Offres publiques Greenhouse, Lever, Ashby, Workable, Recruitee, Teamtailor, Personio, Pinpoint, SmartRecruiters, BambooHR, Breezy, Rippling, Workday et Eightfold importées depuis les pages carrières employeurs."});
 }catch(e){return json({error:e instanceof Error?e.message:"Erreur inattendue."},500)}
});