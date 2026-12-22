import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json"}});
const decode=(v:string)=>String(v||"").replace(/<!\[CDATA\[|\]\]>/g,"").replace(/&nbsp;/gi," ").replace(/&amp;/gi,"&").replace(/&quot;/gi,'"').replace(/&#39;|&apos;/gi,"'").replace(/&lt;/gi,"<").replace(/&gt;/gi,">").replace(/&#(\d+);/g,(_m,n)=>String.fromCodePoint(Number(n))).replace(/&#x([0-9a-f]+);/gi,(_m,n)=>String.fromCodePoint(parseInt(n,16)));
function rawTag(xml:string,name:string){const m=xml.match(new RegExp("<"+name+"\\b[^>]*>([\\s\\S]*?)</"+name+"\\s*>","i"));return m?decode(m[1]).trim():"";}
function plainText(v:string){return decode(v).replace(/<script[\s\S]*?<\/script>/gi," ").replace(/<style[\s\S]*?<\/style>/gi," ").replace(/<[^>]+>/g," ").replace(/\s+/g," ").trim().slice(0,12000);}
function reviewFlags(job:any):string[]{
 const clean=(v:unknown)=>String(v||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
 const company=clean([job.company,job.industry,job.category].filter(Boolean).join(" "));
 const all=clean([job.title,job.description].filter(Boolean).join(" "));
 const flags:string[]=[];
 if(/\b(bank|banking|banque|riba)\b|interest[ -]based|interest[ -]bearing|conventional banking|conventional finance|prets? a interets?|credits? a interets?|consumer lending|mortgage lending|loan provider|\blender\b/.test(company)) flags.push("BLOCAGE CHARTE — banque conventionnelle ou activité de crédit à intérêts détectée");
 const hard:Array<[string,RegExp]>=[
 ["alcool",/\b(alcohol|beer|wine|spirits|brewery|distillery|winery|alcool|biere|vin|spiritueux)\b/],
 ["tabac / nicotine",/\b(tobacco|cigarette|vape|vaping|nicotine|tabac)\b/],
 ["jeux d'argent",/\b(casino|gambling|betting|sportsbook|wager|lottery|pari[s]? sportifs|jeux d'argent)\b/],
 ["armement",/\b(weapon|firearm|ammunition|arms manufacturer|military weapons|armement|armes|munitions)\b/],
 ["porc",/\b(pork|bacon|ham|pork products|porc|charcuterie)\b/],
 ["contenu adulte",/\b(porn|pornography|adult content|escort service|pornographie|contenu adulte)\b/]
 ];
 for(const [label,re] of hard)if(re.test(company)||re.test(all))flags.push("BLOCAGE CHARTE — activité exclue détectée : "+label);
 if(/\b(finance|financial|fintech|credit|assurance|insurance)\b/.test(company+" "+all))flags.push("Finance / assurance à examiner");
 if(!job.company||job.company==="Employeur public")flags.push("Employeur exact non identifié : vérification nécessaire");
 if(String(job.description||"").length<220)flags.push("Descriptif trop court pour une prévalidation automatique");
 return flags;
}
function contractType(t:string){if(/apprenti|apprentissage|alternance/i.test(t))return "Alternance";if(/stage|stagiaire/i.test(t))return "Stage";if(/\bcdd\b|contrat à durée déterminée/i.test(t))return "CDD";if(/\bcdi\b|contrat à durée indéterminée/i.test(t))return "CDI";return "Autre";}
function mapItem(item:string){
 const title=rawTag(item,"title"),link=rawTag(item,"link"),guid=rawTag(item,"guid")||link;
 const encoded=rawTag(item,"content:encoded"),html=encoded||rawTag(item,"description"),description=plainText(html);
 const category=rawTag(item,"category")||"Fonction publique",author=rawTag(item,"author")||rawTag(item,"dc:creator");
 const companyMatch=description.match(/(?:Employeur|Organisme|Établissement|Etablissement)\s*[:：-]\s*([^|·;]{3,140})/i);
 const cityMatch=description.match(/(?:Localisation|Lieu du poste|Lieu)\s*[:：-]\s*([^|·;]{2,100})/i);
 const reference=(new URL(link)).pathname.split("/").filter(Boolean).pop()||"";
 const employerCode=(reference.match(/^([A-Z0-9]{2,8})[_-]/i)||[])[1]?.toUpperCase()||"";
 const employerByCode:Record<string,string>={CMN:"Centre des monuments nationaux",DGAC:"Direction générale de l'aviation civile",DGDDI:"Direction générale des douanes et droits indirects",DGCCRF:"Direction générale de la concurrence, de la consommation et de la répression des fraudes",DREAL:"Direction régionale de l'environnement, de l'aménagement et du logement",DDETS:"Direction départementale de l'emploi, du travail et des solidarités",ARS:"Agence régionale de santé",CNRS:"Centre national de la recherche scientifique",ANAH:"Agence nationale de l'habitat",CIRAD:"Centre de coopération internationale en recherche agronomique pour le développement",CEA:"Commissariat à l'énergie atomique et aux énergies alternatives",INRAE:"Institut national de recherche pour l'agriculture, l'alimentation et l'environnement",MNHN:"Muséum national d'histoire naturelle",ONF:"Office national des forêts",CROUS:"Centre régional des œuvres universitaires et scolaires",APHP:"Assistance publique - Hôpitaux de Paris"};
 const company=(companyMatch?.[1]||author||employerByCode[employerCode]||"Employeur public").trim();
 const cityMatch2=description.match(/(?:Lieu de travail|Localisation|Lieu d'affectation|Localisation administrative|Affectation)\\s*[:：-]\\s*([^|·;]{2,100})/i);
 const city=(cityMatch?.[1]||cityMatch2?.[1]||"France · localisation à confirmer").trim();
 if(!title||!link||!guid)return null;
 let url:URL;try{url=new URL(link);if(url.protocol!=="https:")return null;}catch{return null;}
 const published=rawTag(item,"pubDate")||rawTag(item,"published")||rawTag(item,"dc:date");
 const date=published&&!Number.isNaN(Date.parse(published))?new Date(published).toISOString():null;
 const job={title,company,description,industry:category,category};
 const contract=contractType(title+" "+description);
 return {employer_id:null,company_name:company.slice(0,240),title:title.slice(0,240),description:description||"Annonce publique importée. Consultez la fiche d'origine pour les missions complètes.",city:city.slice(0,160),contract_type:contract,contract_label:contract,salary_text:"Non communiqué",activity_sector:category.slice(0,160),remote_possible:/télétravail possible|teletravail possible|100 ?% télétravail/i.test(description),entry_level:/débutant accepté|sans expérience|junior|débutant/i.test(title+" "+description),dress_code_policy:"",dress_code_status:"not_provided",status:"pending",source_type:"partner",source_name:"Choisir le service public",source_id:"csp:"+String(guid).slice(0,180),source_url:url.toString(),source_updated_at:date,source_status:"active",source_status_checked_at:new Date().toISOString(),company_activity:"Fonction publique",products_services:"Services publics",mission_details:description.slice(0,12000),moderation_flags:reviewFlags(job),charter_status:"pending_review"};
}
Deno.serve(async(req:Request)=>{
 if(req.method!=="POST")return json({error:"Méthode non autorisée."},405);
 try{
  const body=await req.json().catch(()=>({}));
  const supabase=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data:authorized,error:authError}=await supabase.rpc("validate_mizan_import_token",{p_token:String(body.token||"")});
  if(authError||authorized!==true)return json({error:"Accès refusé."},401);
  const response=await fetch("https://place-ep-recrute.talent-soft.com/handlers/offerRss.ashx?LCID=1036",{headers:{Accept:"application/rss+xml, application/xml, text/xml","User-Agent":"MIZAN-JobRadar/1.0"},signal:AbortSignal.timeout(25000)});
  if(!response.ok)return json({error:"Flux CSP HTTP "+response.status},502);
  const xml=await response.text(),items=[...xml.matchAll(/<item\b[\s\S]*?<\/item>/gi)].map(m=>m[0]);
  if(!items.length)return json({error:"Aucune annonce RSS détectée.",contentType:response.headers.get("content-type")},502);
  const rows=items.map(mapItem).filter(Boolean) as any[];
  if(!rows.length)return json({source:"Choisir le service public",received:items.length,prepared:0,inserted:0});
  const {data:inserted,error}=await supabase.from("jobs").upsert(rows,{onConflict:"source_type,source_id",ignoreDuplicates:true}).select("id");
  if(error)return json({error:"Enregistrement impossible.",detail:error.message},500);
  const ids=(inserted||[]).map((x:any)=>x.id);
  let autoApproved=0,rejected=0,pendingReview=0;
  const now=new Date().toISOString();
  for(const row of rows){
   const {error:enrichError}=await supabase.from("jobs").update({
    company_name:row.company_name,
    city:row.city,
    description:row.description,
    activity_sector:row.activity_sector,
    source_updated_at:row.source_updated_at,
    source_status:"active",
    source_status_checked_at:now,
    company_activity:row.company_activity,
    mission_details:row.mission_details,
    moderation_flags:row.moderation_flags,
    remote_possible:row.remote_possible,
    entry_level:row.entry_level
   }).eq("source_type","partner").eq("source_name","Choisir le service public").eq("status","pending").eq("charter_status","pending_review").eq("source_id",row.source_id);
   if(enrichError)return json({error:"Enrichissement des annonces CSP impossible.",detail:enrichError.message},500);
  }
  const blocked=rows.filter(x=>x.moderation_flags.some((f:string)=>f.startsWith("BLOCAGE CHARTE"))).map(x=>x.source_id);
  const ambiguous=rows.filter(x=>x.moderation_flags.length&&!x.moderation_flags.some((f:string)=>f.startsWith("BLOCAGE CHARTE"))).map(x=>x.source_id);
  const safe=rows.filter(x=>!x.moderation_flags.length).map(x=>x.source_id);
  for(let i=0;i<blocked.length;i+=200){const batch=blocked.slice(i,i+200);const r=await supabase.from("jobs").update({status:"rejected",charter_status:"rejected",charter_reviewed_at:now,charter_review_note:"Refus automatique MIZAN : activité explicitement exclue détectée dans le descriptif public."}).eq("source_type","partner").eq("source_name","Choisir le service public").eq("status","pending").eq("charter_status","pending_review").in("source_id",batch).select("id");if(r.error)return json({error:"Refus automatique impossible.",detail:r.error.message},500);rejected+=r.data?.length||0;}
  for(let i=0;i<safe.length;i+=200){const batch=safe.slice(i,i+200);const r=await supabase.from("jobs").update({status:"active",charter_status:"approved",charter_reviewed_at:now,charter_review_note:"Prévalidation automatique MIZAN sur le flux public sous Licence Ouverte 2.0. Ce contrôle n'est pas une certification religieuse ; vérifiez les missions et conditions auprès de l'employeur."}).eq("source_type","partner").eq("source_name","Choisir le service public").eq("status","pending").eq("charter_status","pending_review").in("source_id",batch).select("id");if(r.error)return json({error:"Prévalidation impossible.",detail:r.error.message},500);autoApproved+=r.data?.length||0;}
  pendingReview=ambiguous.length;
  return json({source:"Choisir le service public",feedCount:items.length,prepared:rows.length,inserted:ids.length,autoApproved,rejected,pendingReview,license:"Licence Ouverte / Open Licence 2.0",updatedAt:new Date().toISOString()});
 }catch(e){return json({error:e instanceof Error?e.message:"Erreur inattendue."},500)}
});