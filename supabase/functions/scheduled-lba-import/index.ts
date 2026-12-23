import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json"}});
const clean=(v:unknown)=>String(v??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const text=(v:unknown)=>String(v??"").replace(/<script[\s\S]*?<\/script>/gi," ").replace(/<style[\s\S]*?<\/style>/gi," ").replace(/<[^>]+>/g," ").replace(/&nbsp;/gi," ").replace(/&amp;/gi,"&").replace(/&quot;/gi,'"').replace(/&#39;|&apos;/gi,"'").replace(/\s+/g," ").trim();
const safeUrl=(v:unknown)=>{try{const u=new URL(String(v??""));return u.protocol==="https:"?u.href:""}catch{return ""}};
const iso=(v:unknown)=>{if(!v)return null;const d=new Date(String(v));return Number.isNaN(d.getTime())?null:d.toISOString()};
const val=(v:any)=>v&&typeof v==="object"&&"value" in v?v.value:v;
function flags(j:any){
 const all=clean([j.title,j.company,j.description,j.sector,j.partner].join(" "));
 const companyAndTitle=clean([j.title,j.company,j.sector,j.partner].join(" "));
 const out:string[]=[];
 const block=(label:string,re:RegExp)=>{if(re.test(all))out.push("BLOCAGE CHARTE — activité exclue détectée : "+label)};
 block("banque / crédit / riba",/\b(bank|banks|banking|banque|banques|riba|credit|credits|loan|loans|lending|mortgage|mortgages|pret a interet|prets a interet|interest based|interest bearing|conventional finance|bnp paribas|societe generale|credit agricole|credit mutuel|hsbc|paypal)\b/);
 block("PayPal / paiement financier",/\bpaypal\b/);
 block("alcool",/\b(alcohol|beer|wine|spirits|brewery|distillery|winery|diageo|pernod ricard|heineken|carlsberg|alcool|biere|vin|spiritueux)\b/);
 block("tabac / nicotine",/\b(tobacco|cigarette|vape|vaping|nicotine|tabac)\b/);
 block("jeux d'argent",/\b(casino|gambling|betting|sportsbook|wager|lottery|pari sportifs|jeux d argent)\b/);
 block("armement",/\b(weapon|firearm|ammunition|arms manufacturer|military weapons|armement|armes|munitions)\b/);
 block("porc",/\b(pork|bacon|ham|porc|charcuterie)\b/);
 block("contenu adulte",/\b(porn|pornography|adult content|escort service|pornographie)\b/);
 block("musique / industrie musicale",/\b(music|musician|musicians|musical|musique|musicien|musicienne|dj|disc jockey|record label|recording studio|music production|music producer|music teacher|music school|music publisher|music licensing|concert promoter|tour manager|beatmaker|singer|songwriter|composer|chanteur|chanteuse|studio d enregistrement|production musicale|professeur de musique|ecole de musique|label musical|edition musicale|sacem|spotify|deezer|sony music|universal music|warner music|believe music|live nation)\b/);
 const review:Array<[string,RegExp]>=[
  ["Finance / fintech à examiner",/\b(fintech|financial services|financial institution|insurance|investment|investissement|crypto|cryptocurrency|payments|payment processor|asset management|wealth management|brokerage|assurance|assureur|courtier en assurance)\b/],
  ["Défense / sécurité à examiner",/\b(military|defense|defence|aerospace|defense contractor)\b/]
 ];
 for(const [label,re] of review)if(re.test(companyAndTitle))out.push(label);
 return [...new Set(out)];
}
function locationText(j:any){
 const loc=j.location||j.workplace?.location||j.workplace?.address||{};
 if(typeof loc==="string")return loc;
 if(typeof loc.address==="string")return loc.address;
 const address=loc.address||loc;
 return [address.streetAddress,address.postalCode,address.addressLocality,address.addressRegion,address.addressCountry,loc.city,loc.postal_code,loc.city_name,loc.department].filter(Boolean).join(", ");
}
function normalize(j:any){
 const offer=j.offer||j.job||j;
 const workplace=j.workplace||j.company||{};
 const identifier=j.identifier||{};
 const apply=j.apply||j.application||{};
 const publication=j.publication||j.publishing||{};
 const contract=j.contract||{};
 const domain=j.domain||{};
 const title=String(offer.title||j.title||"").trim();
 const company=String(workplace.brand||workplace.name||workplace.legal_name||j.company_name||"").trim();
 const description=text(offer.description||j.description||"");
 const url=safeUrl(apply.url||j.apply_url||j.application_url||j.url);
 const id=String(identifier.partner_job_id||identifier.id||j.id||"").trim();
 if(!title||!company||!url||!id)return null;
 const expiration=iso(publication.expiration||j.expiration||offer.expiration);
 if(expiration&&new Date(expiration).getTime()<Date.now())return null;
 const status=String(offer.status||j.status||"").toLowerCase();
 if(status&&/(closed|expired|inactive|deleted|cancelled|canceled|archived)/.test(status))return null;
 const loc=locationText(j);
 const partner=String(identifier.partner_label||j.partner_label||"La bonne alternance");
 const flagsFound=flags({title,company,description,sector:domain.naf?.label||domain.label||"",partner});
 const contractType=Array.isArray(contract.type)?contract.type.join(", "):String(contract.type||"Apprentissage / professionnalisation");
 const remote=Boolean(contract.remote);
 const salary=j.salary||offer.salary||"";
 return {
  employer_id:null,company_name:company.slice(0,240),title:title.slice(0,240),
  description:(description||"Consultez les missions détaillées sur l'annonce d'origine de l'employeur.").slice(0,25000),
  city:(loc||"France").slice(0,180),
  contract_type:"Alternance",contract_label:contractType.slice(0,120),
  salary_text:(typeof salary==="string"?salary:"Non communiqué").slice(0,180),
  activity_sector:String(domain.naf?.label||domain.label||"Secteur à examiner").slice(0,160),
  remote_possible:remote,entry_level:true,dress_code_policy:"",dress_code_status:"not_provided",
  status:"pending",source_type:"partner",source_name:"La Bonne Alternance · "+partner,
  source_id:"lba:"+partner+":"+id,source_url:url,source_updated_at:iso(publication.creation||j.creation||j.updated_at),
  source_status:"active",source_status_checked_at:new Date().toISOString(),
  company_activity:String(workplace.description||"Activité à vérifier auprès de l’employeur").slice(0,500),
  products_services:"",mission_details:"Consultez la description complète et les missions sur la fiche d'origine.",
  moderation_flags:flagsFound,charter_status:"pending_review"
 };
}
function records(payload:any):any[]{
 if(Array.isArray(payload))return payload;
 for(const key of ["jobs","offers","opportunities","data","results"])if(Array.isArray(payload?.[key]))return payload[key];
 return [];
}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:{"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"}});
 if(req.method!=="POST")return json({error:"Méthode non autorisée"},405);
 try{
  const supabase=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}});
  const body=await req.json().catch(()=>({}));
  const {data:authorized,error:authError}=await supabase.rpc("validate_mizan_import_token",{p_token:String(body.token||"")});
  if(authError||authorized!==true)return json({error:"Accès refusé"},401);
  const apiKey=Deno.env.get("LABONNEALTERNANCE_API_KEY");
  if(!apiKey)return json({skipped:true,reason:"LABONNEALTERNANCE_API_KEY manquante. Aucun appel externe effectué."});
  const headers={Authorization:"Bearer "+apiKey,Accept:"application/json"};
  const exportResponse=await fetch("https://api.apprentissage.beta.gouv.fr/api/job/v1/export",{headers,signal:AbortSignal.timeout(20000)});
  if(!exportResponse.ok)return json({error:"Impossible de demander l'export La Bonne Alternance",status:exportResponse.status,detail:(await exportResponse.text()).slice(0,700)},502);
  const exportMeta=await exportResponse.json();
  const downloadUrl=safeUrl(exportMeta.url);
  if(!downloadUrl)return json({error:"L'API n'a pas fourni d'URL d'export valide."},502);
  const dataResponse=await fetch(downloadUrl,{headers:{Accept:"application/json"},signal:AbortSignal.timeout(90000)});
  if(!dataResponse.ok)return json({error:"Téléchargement de l'export impossible",status:dataResponse.status},502);
  const payload=await dataResponse.json();
  const raw=records(payload);
  if(!raw.length)return json({error:"Export reçu mais aucun tableau d'offres reconnu. Import stoppé sans modifier la base.",keys:payload&&typeof payload==="object"?Object.keys(payload):[]},502);
  const rows=raw.map(normalize).filter(Boolean);
  const insertedRows:any[]=[];
  for(let i=0;i<rows.length;i+=100){
   const saved=await supabase.from("jobs").upsert(rows.slice(i,i+100),{onConflict:"source_type,source_id",ignoreDuplicates:true}).select("id,moderation_flags");
   if(saved.error)return json({error:"Enregistrement des offres impossible",detail:saved.error.message,processed:i},500);
   insertedRows.push(...(saved.data||[]));
  }
  let approved=0,rejected=0,pendingReview=0;
  const reviewable=insertedRows.filter((r:any)=>{const f=Array.isArray(r.moderation_flags)?r.moderation_flags:[];return f.length===0||f.some((x:string)=>x.startsWith("BLOCAGE CHARTE"));});
  for(let i=0;i<reviewable.length;i+=20){
   const batch=await Promise.all(reviewable.slice(i,i+20).map(async(r:any)=>{
    const f=Array.isArray(r.moderation_flags)?r.moderation_flags:[];
    const blocked=f.some((x:string)=>x.startsWith("BLOCAGE CHARTE"));
    const decision=blocked?"rejected":"approved";
    const result=await supabase.rpc("review_mizan_imported_job",{p_job_id:r.id,p_decision:decision,p_note:blocked?"Refus automatique MIZAN : activité explicitement exclue détectée dans les métadonnées publiques La Bonne Alternance.":"Prévalidation automatique MIZAN à partir des données publiques La Bonne Alternance. Ce contrôle n'est pas une certification religieuse ; vérifiez les missions et les activités de l'employeur."});
    return {decision,error:result.error};
   }));
   const failed=batch.find((x:any)=>x.error);if(failed)return json({error:"Modération des offres impossible",detail:failed.error.message},500);
   approved+=batch.filter((x:any)=>x.decision==="approved").length;
   rejected+=batch.filter((x:any)=>x.decision==="rejected").length;
  }
  pendingReview=insertedRows.length-reviewable.length;
  return json({success:true,source:"La Bonne Alternance",exportLastUpdate:exportMeta.lastUpdate||null,received:raw.length,eligible:rows.length,inserted:insertedRows.length,approved,rejected,pendingReview,licenseNotice:"API gratuite réservée aux services entièrement gratuits pour les candidats. Aucune fonctionnalité payante candidate ne doit être active en production."});
 }catch(e){return json({error:e instanceof Error?e.message:String(e)},500)}
});
