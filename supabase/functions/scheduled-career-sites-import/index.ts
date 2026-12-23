import { createClient } from "npm:@supabase/supabase-js@2";
const supabase=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false}});
const headers={"Content-Type":"application/json","Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const json=(v:unknown,s=200)=>new Response(JSON.stringify(v),{status:s,headers});
const clean=(v:unknown)=>String(v??"").replace(/<[^>]+>/g," ").replace(/&nbsp;/gi," ").replace(/&amp;/gi,"&").replace(/&quot;/gi,'"').replace(/&#39;|&apos;/gi,"'").replace(/\s+/g," ").trim();
const text=(v:unknown)=>String(v??"").trim();
const music=/(^|[^a-z])(musician|musicien(ne)?s?|disc jockey|dj|music producer|music production|music director|music teacher|music school|music industry|music label|music publishing|music supervisor|music licensing|music recording|record label|label musical|production musicale|professeur de musique|ecole de musique|edition musicale|editeur musical|studio d.enregistrement|recording studio|audio engineer|sound engineer|ingenieur du son|technicien son|regisseur son|promoteur de concerts|tour manager|tournee musicale|beatmaker|compositeur(trice)?s?|chanteur(se)?s?|instrument de musique|enregistrement musical|mixage audio|mastering|production de concerts|concerts solidaires|sony music|universal music|warner music|live ?nation|deezer|spotify|believe music|sacem|bmg|allegro musique|anacours musique|warner chappell)([^a-z]|$)/i;
const allowedHosts=["greenhouse.io","lever.co","ashbyhq.com","workable.com"];
const france=/(^|[ ,·(])(france|fr)([ ,·)]|$)|paris|lyon|marseille|toulouse|nice|nantes|strasbourg|montpellier|bordeaux|lille|rennes|reims|toulon|grenoble|dijon|angers|avignon|rouen|caen|amiens|limoges|poitiers|orleans|versailles|nanterre|creteil|saint-denis|aix-en-provence|clermont-ferrand|metz|nancy|perpignan|besancon|le havre|cannes|antibes|annecy|chambery|valence|pau|bayonne|la rochelle|lorient|quimper|saint-etienne|mulhouse|colmar|compiegne|beauvais|cergy|puteaux|boulogne|courbevoie|idf|ile-de-france|hauts-de-france|normandie|bretagne|grand est|occitanie|nouvelle-aquitaine|auvergne|bourgogne|pays de la loire|provence|corse/i;
const targets=[
{source:"Greenhouse",company:"Grafana Labs",board:"grafanalabs",kind:"greenhouse"},
{source:"Greenhouse",company:"Scandit",board:"scandit",kind:"greenhouse"},
{source:"Greenhouse",company:"Algolia",board:"algolia",kind:"greenhouse"},
{source:"Lever",company:"Forto",board:"forto",kind:"lever"},
{source:"Ashby",company:"Photoroom",board:"photoroom",kind:"ashby"},
{source:"Ashby",company:"Hugging Face",board:"huggingface",kind:"ashby"},
{source:"Workable",company:"Hugging Face",board:"huggingface",kind:"workable"}
];
function normalize(raw:any,t:any){
 const title=text(raw.title||raw.text),company=text(raw.company_name||raw.hiringOrganization?.name||raw.company||t.company);
 const location=text(raw.location?.name||raw.location||raw.categories?.location||raw.address?.addressLocality||raw.jobLocation?.address?.addressLocality||raw.workplaceType);
 const desc=clean(raw.content||raw.descriptionHtml||raw.description||raw.descriptionPlain||raw.descriptionBody||raw.additional);
 const url=text(raw.absolute_url||raw.hostedUrl||raw.jobUrl||raw.url),id=text(raw.id||raw.requisitionId||url);
 if(!title||!company||!id||!url)return null;
 let parsed:URL;try{parsed=new URL(url)}catch{return null}
 if(parsed.protocol!=="https:"||!allowedHosts.some(h=>parsed.hostname===h||parsed.hostname.endsWith("."+h)))return null;
 const place=(location+" "+text(raw.country||raw.countryCode||raw.address?.addressCountry)).trim();
 if(!france.test(place))return null;
 const flags:string[]=[];const employerContext=clean([company].join(" "));const jobContext=clean([title,desc].join(" "));if(music.test([title,company,desc].join(" ")))flags.push("BLOCAGE CHARTE: secteur musical exclu");if(/\\b(barclays|hsbc|jpmorgan|deutsche bank|santander|bnp paribas|societe generale|credit agricole|natwest|lloyds|citigroup|bank of america|wells fargo|la banque postale|caisse d epargne|banque populaire|credit mutuel|lcl|boursobank|fortuneo|bforbank|monabanq|hello bank|paypal|qonto|trade republic|sumup)\\b/.test(employerContext))flags.push("BLOCAGE CHARTE: banque / finance / paiement exclu");if(/\\b(alcohol|beer|wine|spirits|brewery|distillery|winery|diageo|pernod ricard|heineken|carlsberg|alcool|biere|vin|tobacco|cigarette|vape|nicotine|casino|gambling|betting|sportsbook|weapon|firearm|ammunition|arms manufacturer|military weapons|pork|bacon|ham|pornography|adult content)\\b/.test(employerContext+" "+jobContext))flags.push("BLOCAGE CHARTE: activité explicitement exclue");
 const contract=text(raw.employmentType||raw.categories?.commitment||raw.contract_type||raw.type),salary=raw.compensation?.summary||raw.salary||"";
 const posted=raw.updated_at||raw.createdAt||raw.publishedAt||raw.datePosted||null;
 return {company_name:company.slice(0,240),title:title.slice(0,240),description:desc.slice(0,12000),city:place.slice(0,180),
 contract_type:/intern|stage/i.test(contract)?"Stage":/part.?time|temps partiel/i.test(contract)?"Temps partiel":/contract|fixed|cdd/i.test(contract)?"CDD":/apprent|altern/i.test(contract)?"Alternance":/permanent|full.?time|cdi/i.test(contract)?"CDI":"Autre",
 contract_label:(contract||"Non renseigné").slice(0,120),salary_text:(text(salary)||"Non communiqué").slice(0,180),activity_sector:"À examiner",
 remote_possible:/remote|hybrid|télétravail/i.test(place+" "+text(raw.workplaceType)),entry_level:/intern|junior|apprent|altern|graduate/i.test(title+" "+contract),
 dress_code_policy:"",dress_code_status:"not_provided",status:"pending",source_type:"partner",source_name:t.source,source_id:t.board+":"+id,source_url:parsed.toString(),
 company_activity:"",products_services:"",mission_details:"",moderation_flags:flags,charter_status:"pending_review",
 source_updated_at:posted&&!Number.isNaN(new Date(posted).getTime())?new Date(posted).toISOString():null};
}
async function fetchJson(url:string){const r=await fetch(url,{headers:{Accept:"application/json","User-Agent":"MIZAN-JobBoard/1.0 (public employer career listings)"},signal:AbortSignal.timeout(18000)});if(!r.ok)throw new Error("HTTP "+r.status+" "+new URL(url).hostname);return await r.json()}
async function getJobs(t:any){
 if(t.kind==="greenhouse"){const d=await fetchJson("https://boards-api.greenhouse.io/v1/boards/"+encodeURIComponent(t.board)+"/jobs?content=true");return(d.jobs||[]).map((j:any)=>normalize(j,t)).filter(Boolean)}
 if(t.kind==="lever"){const d=await fetchJson("https://api.lever.co/v0/postings/"+encodeURIComponent(t.board)+"?mode=json");return(Array.isArray(d)?d:[]).map((j:any)=>normalize(j,t)).filter(Boolean)}
 if(t.kind==="ashby"){const d=await fetchJson("https://api.ashbyhq.com/posting-api/job-board/"+encodeURIComponent(t.board));return(d.jobs||[]).map((j:any)=>normalize(j,t)).filter(Boolean)}
 if(t.kind==="workable"){const d=await fetchJson("https://apply.workable.com/api/v3/accounts/"+encodeURIComponent(t.board)+"/jobs");return(d.results||d.jobs||[]).map((j:any)=>normalize({...j,url:j.url||("https://apply.workable.com/"+t.board+"/j/"+j.shortcode)},t)).filter(Boolean)}
 return [];
}
async function importBatch(source:string,rows:any[]){
 let inserted=0,approved=0,rejected=0;
 for(let i=0;i<rows.length;i+=100){const {data,error}=await supabase.from("jobs").upsert(rows.slice(i,i+100),{onConflict:"source_type,source_id",ignoreDuplicates:true}).select("id");if(error)throw new Error(source+" upsert: "+error.message);inserted+=(data||[]).length}
 if(rows.length){const {data,error}=await supabase.rpc("review_mizan_imported_jobs_batch",{p_source_name:source,p_limit:10000});if(error)throw new Error(source+" moderation: "+error.message);approved=Number(data?.approved||0);rejected=Number(data?.rejected||0)}
 return {received:rows.length,inserted,approved,rejected};
}
async function refreshSource(source:string,rows:any[],boards:string[]){
 const now=new Date().toISOString(),ids=[...new Set(rows.map(x=>x.source_id))];
 for(let i=0;i<ids.length;i+=200){const {error}=await supabase.from("jobs").update({source_status_checked_at:now}).eq("source_name",source).in("source_id",ids.slice(i,i+200)).in("status",["active","pending"]);if(error)throw error}
 let closed=0;const cutoff=new Date(Date.now()-10*86400000).toISOString();
 for(const board of boards){const {data,error}=await supabase.from("jobs").update({status:"closed",source_status:"closed",source_status_checked_at:now,updated_at:now}).eq("source_name",source).like("source_id",board+":%").in("status",["active","pending"]).lt("source_status_checked_at",cutoff).select("id");if(error)throw error;closed+=(data||[]).length}
 return closed;
}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers});if(req.method!=="POST")return json({error:"Method not allowed"},405);
 try{
 const body=await req.json().catch(()=>({}));const {data:authorized,error:authError}=await supabase.rpc("validate_mizan_import_token",{p_token:String(body?.token||"")});if(authError||authorized!==true)return json({error:"Access denied"},401);
 const results:any[]=[],allBySource=new Map<string,any[]>(),errors:string[]=[];
 for(let i=0;i<targets.length;i+=4){const group=targets.slice(i,i+4);const done=await Promise.all(group.map(async t=>{try{return{t,rows:await getJobs(t)}}catch(e){errors.push(t.company+": "+(e instanceof Error?e.message:String(e)));return{t,rows:null}}}));
 for(const item of done){if(item.rows===null){results.push({company:item.t.company,source:item.t.source,error:true});continue}const arr=allBySource.get(item.t.source)||[];arr.push(...item.rows);allBySource.set(item.t.source,arr);results.push({company:item.t.company,source:item.t.source,received:item.rows.length})}}
 const totals:any={};
 for(const [source,rows] of allBySource){const unique=[...new Map(rows.map(x=>[x.source_id,x])).values()];totals[source]=await importBatch(source,unique);
 const failed=targets.filter(t=>t.source===source).some(t=>results.some(r=>r.company===t.company&&r.error));if(!failed)totals[source].closedStale=await refreshSource(source,unique,targets.filter(t=>t.source===source).map(t=>t.board))}
 return json({success:true,targets:results,totals,errors,notice:"Collecte de pages carrières publiques, offres localisées en France uniquement, avec candidature sur le site employeur."});
 }catch(e){return json({error:e instanceof Error?e.message:String(e)},500)}
});