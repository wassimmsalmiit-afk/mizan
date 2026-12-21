import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json"}});
const clean=(v:unknown)=>String(v??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const txt=(v:unknown)=>String(v??"").replace(/<[^>]*>/g," ").replace(/&nbsp;/gi," ").replace(/&amp;/gi,"&").replace(/&quot;/gi,'"').replace(/&#39;|&apos;/gi,"'").replace(/\s+/g," ").trim();
const html=(v:unknown)=>txt(String(v??"").replace(/<script[\s\S]*?<\/script>/gi," ").replace(/<style[\s\S]*?<\/style>/gi," ").replace(/<br\s*\/?>/gi,"\n").replace(/<\/(p|div|li|h[1-6])>/gi,"\n"));
function boardFromUrl(raw:string){
 try{const u=new URL(raw),p=u.pathname.split("/").filter(Boolean);if(u.protocol!=="https:"||!p.length)return null;const slug=decodeURIComponent(p[0]);if(!slug||/\s/.test(slug))return null;const h=u.hostname.toLowerCase();
 if(h==="job-boards.greenhouse.io"||h==="boards.greenhouse.io")return {provider:"Greenhouse",slug,region:""};
 if(h==="jobs.lever.co"||h==="jobs.eu.lever.co")return {provider:"Lever",slug,region:h==="jobs.eu.lever.co"?"eu":"us"};
 if(h==="jobs.ashbyhq.com")return {provider:"Ashby",slug,region:""};
 }catch{}return null;
}
function applyUrl(raw:string,provider:string,slug:string){
 try{const u=new URL(String(raw||""));if(u.protocol!=="https:")return "";const h=u.hostname.toLowerCase();const path=decodeURIComponent(u.pathname).toLowerCase();
 const ok=provider==="Greenhouse"?(h==="job-boards.greenhouse.io"||h==="boards.greenhouse.io"):provider==="Lever"?(h==="jobs.lever.co"||h==="jobs.eu.lever.co"):h==="jobs.ashbyhq.com";
 return ok&&path.includes("/"+slug.toLowerCase()+"/")?u.href:"";
 }catch{return ""}
}
function frLocation(s:string,remote:boolean){const v=clean(s);return /\b(france|fr|ile de france|paris|lyon|marseille|bordeaux|lille|toulouse|nantes|nice|strasbourg|montpellier|rennes|grenoble|rouen|dijon|tours|reims|angers|metz|nancy|caen|amiens|clermont|limoges|perpignan|orleans|aix en provence|saint denis|bobigny|creteil|nanterre|cergy|evry|versailles|antibes|cannes|pau|bayonne|annecy|chambery|besancon|poitiers|la rochelle|valence|avignon|le havre|saint etienne|mulhouse|colmar|brest|vannes|quimper|lorient|niort|arras|calais|dunkerque)\b/.test(v)||(remote&&/\b(remote|teletravail)\b/.test(v)&&/\b(france|fr)\b/.test(v))}
function dateIso(v:any){if(!v)return null;const n=Number(v);const d=typeof v==="number"||/^\d{10,13}$/.test(String(v))?new Date(n<1e12?n*1000:n):new Date(String(v));return Number.isNaN(d.getTime())?null:d.toISOString()}
function contract(v:string){const x=clean(v);if(/apprent|altern/.test(x))return ["Alternance",v];if(/intern|stage/.test(x))return ["Stage",v];if(/permanent|full time|fulltime|indefinite|cdi/.test(x))return ["CDI",v||"CDI"];if(/fixed term|temporary|contract|cdd/.test(x))return ["CDD",v];if(/part time/.test(x))return ["Temps partiel",v];if(/freelance/.test(x))return ["Freelance",v];return ["Autre",v||"Contrat à préciser"]}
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
async function getBoard(b:any){
 const s=encodeURIComponent(b.slug);let url="";
 if(b.provider==="Greenhouse")url="https://boards-api.greenhouse.io/v1/boards/"+s+"/jobs?content=true";
 else if(b.provider==="Lever")url="https://api"+(b.region==="eu"?".eu":"")+".lever.co/v0/postings/"+s+"?mode=json";
 else url="https://api.ashbyhq.com/posting-api/job-board/"+s+"?includeCompensation=true";
 const r=await fetch(url,{headers:{Accept:"application/json","User-Agent":"MIZAN-JobBoard/1.0"}});if(!r.ok)throw new Error("HTTP "+r.status);const data=await r.json();
 const list=b.provider==="Greenhouse"?(data.jobs||[]):b.provider==="Lever"?(Array.isArray(data)?data:[]):(data.jobs||[]);
 return list.filter((x:any)=>b.provider!=="Ashby"||x.isListed!==false).map((x:any)=>{
  if(b.provider==="Greenhouse"){const loc=txt(x.location?.name||"");return {id:String(x.id||""),title:txt(x.title),city:loc,description:html(x.content),type:txt(x.metadata?.find?.((m:any)=>/employment/i.test(m.name||""))?.value||""),salary:txt(x.pay_range||""),remote:/remote|teletravail/i.test(loc),date:dateIso(x.first_published||x.updated_at),url:applyUrl(x.absolute_url,b.provider,b.slug),sector:txt((x.departments||[]).map((v:any)=>v.name).join(" · ")),department:txt((x.offices||[]).map((v:any)=>v.name).join(" · "))}}
  if(b.provider==="Lever"){const loc=txt(x.categories?.location||x.categories?.allLocations||"");return {id:String(x.id||""),title:txt(x.text),city:loc,description:txt(x.descriptionPlain)||html(x.description),type:txt(x.categories?.commitment||""),salary:txt(x.salaryDescription||""),remote:/remote|teletravail/i.test(String(x.workplaceType||"")+" "+loc),date:dateIso(x.createdAt),url:applyUrl(x.applyUrl||x.hostedUrl,b.provider,b.slug)||applyUrl(x.hostedUrl,b.provider,b.slug),sector:txt(x.categories?.team||x.categories?.department||""),department:txt(x.categories?.department||"")}}
  const loc=txt(x.location||x.locationName||"");return {id:String(x.id||x.jobId||""),title:txt(x.title),city:loc,description:txt(x.descriptionPlain)||html(x.descriptionHtml||x.description),type:txt(x.employmentType||""),salary:txt(x.compensation?.compensationTierSummary||x.compensation?.scrapeableCompensationSalarySummary||""),remote:Boolean(x.isRemote)||/remote|teletravail/i.test(String(x.workplaceType||"")+" "+loc),date:dateIso(x.publishedAt),url:applyUrl(x.applyUrl||x.jobUrl,b.provider,b.slug)||applyUrl(x.jobUrl,b.provider,b.slug),sector:txt(x.department||x.team||""),department:txt(x.team||"")}
 }).filter((x:any)=>x.id&&x.title&&x.url);
}
function normUrl(raw:string){try{const u=new URL(raw);u.search="";u.hash="";return (u.origin+u.pathname).replace(/\/$/,"").toLowerCase()}catch{return ""}}
Deno.serve(async(req:Request)=>{
 if(req.method!=="POST")return json({error:"Méthode non autorisée."},405);
 try{
  const supabase=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}});
  const body=await req.json().catch(()=>({}));const {data:authorized,error:authError}=await supabase.rpc("validate_mizan_import_token",{p_token:String(body.token||"")});
  if(authError||authorized!==true)return json({error:"Accès refusé."},401);
  const {data:seeds,error:seedError}=await supabase.from("jobs").select("company_name,source_url").in("source_name",["Jobo","YubHub","SmartRecruiters","Greenhouse","Lever","Ashby"]).not("source_url","is",null).range(0,9999);
  if(seedError)return json({error:"Lecture des pages carrières impossible.",detail:seedError.message},500);
  const boards=new Map<string,any>();for(const row of seeds||[]){const b=boardFromUrl(String(row.source_url||""));if(!b)continue;const key=b.provider+":"+b.slug.toLowerCase();if(!boards.has(key))boards.set(key,{...b,company:txt(row.company_name)||b.slug})}
  const all=[...boards.values()].sort((a,b)=>(a.provider+":"+a.slug).localeCompare(b.provider+":"+b.slug));if(!all.length)return json({source:"PublicATS",boards:0,inserted:0});
  let {data:state,error:stateErr}=await supabase.from("mizan_source_sync_state").select("*").eq("source_name","PublicATS").maybeSingle();if(stateErr)return json({error:stateErr.message},500);
  if(!state){const r=await supabase.from("mizan_source_sync_state").insert({source_name:"PublicATS",cursor:"0",backfill_complete:false,updated_at:new Date().toISOString()}).select("*").single();if(r.error)return json({error:r.error.message},500);state=r.data}
  const index=(Number.parseInt(String(state.cursor||"0"),10)||0)%all.length,batch=Array.from({length:5},(_,i)=>all[(index+i)%all.length]);
  const {data:existing,error:existingErr}=await supabase.from("jobs").select("source_url,company_name,title,city").range(0,9999);if(existingErr)return json({error:existingErr.message},500);
  const urls=new Set((existing||[]).map((x:any)=>normUrl(String(x.source_url||""))).filter(Boolean));
  const keys=new Set((existing||[]).map((x:any)=>[clean(x.company_name),clean(x.title),clean(x.city)].join("|")));
  const rows:any[]=[],errors:string[]=[];
  for(const b of batch){try{const offers=await getBoard(b);for(const j of offers){if(!frLocation(j.city,j.remote))continue;const u=normUrl(j.url),k=[clean(b.company),clean(j.title),clean(j.city)].join("|");if(!u||urls.has(u)||keys.has(k))continue;const f=flags({...j,company:b.company});const ct=contract(j.type);rows.push({employer_id:null,company_name:b.company.slice(0,240),title:j.title.slice(0,240),description:j.description.slice(0,30000),city:(j.city||"France · localisation à confirmer").slice(0,180),contract_type:ct[0],contract_label:ct[1],salary_text:(j.salary||"Non communiqué").slice(0,140),activity_sector:(j.sector||j.department||"Secteur à préciser").slice(0,160),remote_possible:Boolean(j.remote),entry_level:/entry|junior|intern|graduate|debutant/i.test(clean(j.title+" "+j.description.slice(0,1200))),dress_code_policy:"",dress_code_status:"not_provided",status:"pending",source_type:"partner",source_name:b.provider,source_id:"publicats:"+b.provider.toLowerCase()+":"+b.slug+":"+j.id,source_url:j.url,source_updated_at:j.date,company_activity:[j.sector,j.department].filter(Boolean).join(" · ").slice(0,1000),products_services:"",mission_details:j.description.slice(0,3000),moderation_flags:f,charter_status:"pending_review"});urls.add(u);keys.add(k)}}catch(e){errors.push(b.provider+":"+b.slug+" "+(e instanceof Error?e.message:"erreur réseau"))}}
  let inserted:any[]=[];if(rows.length){const r=await supabase.from("jobs").upsert(rows,{onConflict:"source_type,source_id",ignoreDuplicates:true}).select("id,moderation_flags");if(r.error)return json({error:r.error.message},500);inserted=r.data||[]}
  let approved=0,rejected=0,pendingReview=0;for(const row of inserted){const f=Array.isArray(row.moderation_flags)?row.moderation_flags:[];const blocked=f.some((x:string)=>x.startsWith("BLOCAGE CHARTE"));const decision=blocked?"rejected":f.length===0?"approved":"pending_review";if(decision==="pending_review"){pendingReview++;continue}const r=await supabase.rpc("review_mizan_imported_job",{p_job_id:row.id,p_decision:decision,p_note:blocked?"Refus automatique MIZAN : activité explicitement exclue détectée dans les données publiques de l'employeur.":"Prévalidation automatique MIZAN à partir des informations publiques du site employeur. Ce contrôle n'est pas une certification religieuse ; vérifiez les missions et conditions auprès de l'employeur."});if(r.error)return json({error:r.error.message},500);if(blocked)rejected++;else approved++}
  const next=(index+batch.length)%all.length,now=new Date().toISOString();const saved=await supabase.from("mizan_source_sync_state").update({cursor:String(next),backfill_complete:next===0,updated_at:now,last_run_started_at:now}).eq("source_name","PublicATS");if(saved.error)return json({error:saved.error.message},500);
  return json({source:"PublicATS",boards:all.length,processed:batch.map((b:any)=>b.provider+":"+b.slug),inserted:inserted.length,approved,rejected,pendingReview,errors,message:"Offres publiques Greenhouse, Lever et Ashby importées depuis les pages carrières employeurs."});
 }catch(e){return json({error:e instanceof Error?e.message:"Erreur inattendue."},500)}
});