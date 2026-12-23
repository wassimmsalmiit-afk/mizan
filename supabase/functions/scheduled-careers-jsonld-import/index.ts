import { createClient } from "npm:@supabase/supabase-js@2";
const db=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false}});
const headers={"Content-Type":"application/json","Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const json=(v:unknown,s=200)=>new Response(JSON.stringify(v),{status:s,headers});
const targets=[
{company:"L'Oréal",url:"https://careers.loreal.com/"},
{company:"Danone",url:"https://careers.danone.com/"},
{company:"Orange",url:"https://orange.jobs/"},
{company:"Michelin",url:"https://recrutement.michelin.fr/"},
{company:"Thales",url:"https://careers.thalesgroup.com/"},
{company:"Accor",url:"https://careers.accor.com/"},
{company:"Sanofi",url:"https://jobs.sanofi.com/"},
{company:"Safran",url:"https://jobs.safran-group.com/"},
{company:"Renault Group",url:"https://jobs.renaultgroup.com/"},
{company:"EDF",url:"https://www.edf.fr/edf-recrute"},
{company:"Capgemini",url:"https://careers.capgemini.com/"},
{company:"Société Générale",url:"https://careers.societegenerale.com/"}
];
const clean=(v:unknown)=>String(v??"").replace(/<[^>]+>/g," ").replace(/&nbsp;/gi," ").replace(/&amp;/gi,"&").replace(/&quot;/gi,'"').replace(/&#39;|&apos;/gi,"'").replace(/\s+/g," ").trim();
const str=(v:any)=>typeof v==="string"?v:typeof v==="number"?String(v):"";
const music=/(^|[^a-z])(musician|musicien(ne)?s?|disc jockey|dj|music producer|music production|music director|music teacher|music school|music industry|music label|music publishing|music supervisor|music licensing|music recording|record label|label musical|production musicale|professeur de musique|ecole de musique|edition musicale|editeur musical|studio d.enregistrement|recording studio|audio engineer|sound engineer|ingenieur du son|technicien son|regisseur son|promoteur de concerts|tour manager|tournee musicale|beatmaker|compositeur(trice)?s?|chanteur(se)?s?|instrument de musique|enregistrement musical|mixage audio|mastering|production de concerts|concerts solidaires|sony music|universal music|warner music|live ?nation|deezer|spotify|believe music|sacem|bmg|allegro musique|anacours musique|warner chappell)([^a-z]|$)/i;
const fr=/(^|[ ,·(])(france|fr)([ ,·)]|$)|paris|lyon|marseille|toulouse|nice|nantes|strasbourg|montpellier|bordeaux|lille|rennes|reims|toulon|grenoble|dijon|angers|avignon|rouen|caen|amiens|limoges|poitiers|orleans|versailles|nanterre|creteil|saint-denis|aix-en-provence|clermont-ferrand|metz|nancy|perpignan|besancon|le havre|cannes|antibes|annecy|chambery|valence|pau|bayonne|la rochelle|lorient|quimper|saint-etienne|mulhouse|colmar|idf|ile-de-france|hauts-de-france|normandie|bretagne|grand est|occitanie|nouvelle-aquitaine|auvergne|bourgogne|pays de la loire|provence|corse/i;
const jobPath=/(job|jobs|career|careers|vacanc|offre|recrut|position|opening|posting|emploi|opportunit)/i;
async function fetchText(url:string,timeout=12000){const r=await fetch(url,{headers:{Accept:"text/html,application/xml,text/xml;q=0.9,*/*;q=0.5","User-Agent":"MIZAN-JobBoard/1.0 (public job listing index; contact: contact@mizan.jobs)"},signal:AbortSignal.timeout(timeout)});if(!r.ok)throw new Error("HTTP "+r.status);return await r.text()}
function allowedByRobots(robots:string,path:string){
 let active=false,disallow:string[]=[];for(const line of robots.split(/\r?\n/)){const s=line.split("#")[0].trim();if(!s)continue;const m=s.match(/^user-agent:\s*(.+)$/i);if(m){active=m[1].trim()==="*";continue}if(active){const d=s.match(/^disallow:\s*(.*)$/i);if(d&&d[1])disallow.push(d[1].trim());}}
 return !disallow.some(rule=>rule!="/"&&path.startsWith(rule))&&!disallow.includes("/");
}
function sitemapUrls(xml:string){return [...xml.matchAll(/<loc>\s*([^<]+)\s*<\/loc>/gi)].map(m=>m[1].trim()).filter(Boolean)}
function jsonLdObjects(html:string):any[]{
 const out:any[]=[];for(const m of html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)){try{const x=JSON.parse(m[1].trim());const walk=(v:any)=>{if(!v)return;if(Array.isArray(v)){v.forEach(walk);return}if(typeof v==="object"){const typ=v["@type"];if(typ==="JobPosting"||(Array.isArray(typ)&&typ.includes("JobPosting")))out.push(v);if(v["@graph"])walk(v["@graph"]);}};walk(x)}catch{}}return out;
}
function locationOf(j:any){const rows=Array.isArray(j.jobLocation)?j.jobLocation:[j.jobLocation];const bits:string[]=[];for(const loc of rows){const a=loc?.address||loc;for(const k of ["addressLocality","addressRegion","postalCode","addressCountry"])if(a?.[k])bits.push(str(a[k]));}const req=j.applicantLocationRequirements;const reqText=Array.isArray(req)?req.map(x=>str(x.name||x)).join(", "):str(req?.name||req);return [...new Set([...bits,reqText].filter(Boolean))].join(", ");}
async function hash(s:string){const b=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("").slice(0,40);}
function normalize(j:any,sourcePage:string,employer:string){
 const title=str(j.title),org=str(j.hiringOrganization?.name)||employer,desc=clean(j.description).slice(0,10000);
 const url=str(j.url)||sourcePage;let u:URL;try{u=new URL(url,sourcePage)}catch{return null}
 const base=new URL(sourcePage);if(u.protocol!=="https:"||!(u.hostname===base.hostname||u.hostname.endsWith("."+base.hostname)))return null;
 const loc=locationOf(j);const remote=String(j.jobLocationType||"").toLowerCase().includes("telecommute");
 if(!title||!org||!loc||!fr.test(loc))return null;
 if(j.validThrough&&!Number.isNaN(new Date(j.validThrough).getTime())&&new Date(j.validThrough).getTime()<Date.now())return null;
 const contract=Array.isArray(j.employmentType)?j.employmentType.join(", "):str(j.employmentType);
 const salary=j.baseSalary?.value?.value||j.baseSalary?.value?.minValue||j.baseSalary?.currency||"";
 const posted=j.datePosted&&!Number.isNaN(new Date(j.datePosted).getTime())?new Date(j.datePosted).toISOString():null;
 const flags:string[]=[];const employerContext=clean(org);const jobContext=clean(title+" "+desc);if(music.test([title,org,desc].join(" ")))flags.push("BLOCAGE CHARTE: secteur musical exclu");if(/\\b(barclays|hsbc|jpmorgan|deutsche bank|santander|bnp paribas|societe generale|credit agricole|natwest|lloyds|citigroup|bank of america|wells fargo|la banque postale|caisse d epargne|banque populaire|credit mutuel|lcl|boursobank|fortuneo|bforbank|monabanq|hello bank|paypal)\\b/.test(employerContext))flags.push("BLOCAGE CHARTE: banque / finance / paiement exclu");if(/\\b(alcohol|beer|wine|spirits|brewery|distillery|winery|diageo|pernod ricard|heineken|carlsberg|alcool|biere|vin|tobacco|cigarette|vape|nicotine|casino|gambling|betting|sportsbook|weapon|firearm|ammunition|arms manufacturer|military weapons|pork|bacon|ham|pornography|adult content)\\b/.test(employerContext+" "+jobContext))flags.push("BLOCAGE CHARTE: activité explicitement exclue");
 return {company_name:org.slice(0,240),title:title.slice(0,240),description:desc,city:loc.slice(0,180),
 contract_type:/intern|stage/i.test(contract)?"Stage":/part.?time/i.test(contract)?"Temps partiel":/temporary|fixed|cdd/i.test(contract)?"CDD":/apprent|altern/i.test(contract)?"Alternance":/permanent|full.?time|cdi/i.test(contract)?"CDI":"Autre",
 contract_label:(contract||"Non renseigné").slice(0,120),salary_text:(str(salary)||"Non communiqué").slice(0,180),activity_sector:"À examiner",
 remote_possible:remote,entry_level:/intern|junior|apprent|altern|graduate/i.test(title+" "+contract),
 dress_code_policy:"",dress_code_status:"not_provided",status:"pending",source_type:"partner",source_name:"CareerSite",
 source_id:"jsonld:"+ "",source_url:u.toString(),company_activity:"",products_services:"",mission_details:"",moderation_flags:flags,charter_status:"pending_review",source_updated_at:posted};
}
async function scanTarget(t:any){
 const root=new URL(t.url),robotsUrl=new URL("/robots.txt",root).toString();let robots="";
 try{robots=await fetchText(robotsUrl,7000)}catch(e){if(String(e).includes("HTTP 404"))robots="";else throw e}
 if(robots&&!allowedByRobots(robots,root.pathname))return {company:t.company,found:0,skipped:"robots.txt disallow"};
 let maps=[...robots.matchAll(/^sitemap:\\s*(\\S+)/gim)].map(m=>m[1]).filter(x=>/^https:\/\//i.test(x)).slice(0,5);
 if(!maps.length)maps=[new URL("/sitemap.xml",root).toString()];
 const urls=new Set<string>();
 for(const sm of maps){try{const xml=await fetchText(sm,10000);let locs=sitemapUrls(xml);if(locs.some(x=>/sitemap/i.test(x)&&/\.xml/i.test(x))){for(const child of locs.filter(x=>/sitemap/i.test(x)&&/\.xml/i.test(x)).slice(0,3)){try{locs.push(...sitemapUrls(await fetchText(child,10000)))}catch{}}}
 for(const u of locs){try{const x=new URL(u);if(x.hostname===root.hostname||x.hostname.endsWith("."+root.hostname)){if(jobPath.test(x.pathname)&&(!robots||allowedByRobots(robots,x.pathname)))urls.add(x.toString())}}catch{}}
 }catch{}}
 const selected=[...urls].slice(0,10),rows:any[]=[];
 for(let i=0;i<selected.length;i+=3){const group=selected.slice(i,i+3);const pages=await Promise.all(group.map(async u=>{try{return{u,html:await fetchText(u,10000)}}catch{return{u,html:""}}}));
 for(const page of pages)for(const j of jsonLdObjects(page.html)){const row=normalize(j,page.u,t.company);if(row){row.source_id="jsonld:"+await hash(row.source_url);rows.push(row)}}}
 return {company:t.company,found:rows.length,pages:selected.length,rows};
}
async function importRows(rows:any[]){
 const urls=[...new Set(rows.map(r=>r.source_url))],existing=new Set<string>();
 for(let i=0;i<urls.length;i+=100){const part=urls.slice(i,i+100);const {data,error}=await db.from("jobs").select("source_url_normalized").in("source_url_normalized",part.map(u=>{const x=new URL(u);x.search="";x.hash="";return x.toString().replace(/\/$/,"").toLowerCase()}));if(error)throw error;for(const x of data||[])if(x.source_url_normalized)existing.add(x.source_url_normalized)}
 const fresh=rows.filter(r=>{const x=new URL(r.source_url);x.search="";x.hash="";return !existing.has(x.toString().replace(/\/$/,"").toLowerCase())});
 let inserted=0;for(let i=0;i<fresh.length;i+=80){const {data,error}=await db.from("jobs").upsert(fresh.slice(i,i+80),{onConflict:"source_type,source_id",ignoreDuplicates:true}).select("id");if(error)throw error;inserted+=(data||[]).length}
 let review={approved:0,rejected:0};if(inserted){const {data,error}=await db.rpc("review_mizan_imported_jobs_batch",{p_source_name:"CareerSite",p_limit:10000});if(error)throw error;review=data||review}
 return {found:rows.length,skippedDuplicates:rows.length-fresh.length,inserted,approved:Number(review.approved||0),rejected:Number(review.rejected||0)};
}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers});if(req.method!=="POST")return json({error:"Method not allowed"},405);
 try{const body=await req.json().catch(()=>({}));const {data:authorized,error}=await db.rpc("validate_mizan_import_token",{p_token:String(body?.token||"")});if(error||authorized!==true)return json({error:"Access denied"},401);
 const scans=await Promise.all(targets.map(async t=>{try{return await scanTarget(t)}catch(e){return{company:t.company,error:e instanceof Error?e.message:String(e)}}}));
 const rows=scans.flatMap((x:any)=>x.rows||[]);const result=await importRows(rows);
 return json({success:true,sites:scans.map(({rows,...x}:any)=>x),totals:result,notice:"Collecte limitée aux pages publiques autorisées par robots.txt et contenant un balisage JobPosting. Candidature sur le site employeur."});
 }catch(e){return json({error:e instanceof Error?e.message:String(e)},500)}
});