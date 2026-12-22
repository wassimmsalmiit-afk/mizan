import { withSupabase } from "npm:@supabase/server@^1";
const corsHeaders = {"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS"};
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...corsHeaders,"Content-Type":"application/json"}});
function decode(v:string){return String(v||"").replace(/<!\[CDATA\[|\]\]>/g,"").replace(/&nbsp;/gi," ").replace(/&amp;/gi,"&").replace(/&quot;/gi,'"').replace(/&#39;|&apos;/gi,"'").replace(/&lt;/gi,"<").replace(/&gt;/gi,">").replace(/&#(\d+);/g,(_m,n)=>String.fromCodePoint(Number(n))).replace(/&#x([0-9a-f]+);/gi,(_m,n)=>String.fromCodePoint(parseInt(n,16)));}
function rawTag(xml:string,name:string){const m=xml.match(new RegExp("<"+name+"\\b[^>]*>([\\s\\S]*?)</"+name+"\\s*>","i"));return m?decode(m[1]).trim():"";}
function plainText(html:string){return decode(html).replace(/<script[\s\S]*?<\/script>/gi," ").replace(/<style[\s\S]*?<\/style>/gi," ").replace(/<[^>]+>/g," ").replace(/\s+/g," ").trim().slice(0,12000);}
function reviewFlags(job:any):string[]{
 const clean=(v:unknown)=>String(v||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
 const company=clean([job.company,job.industry,job.category].filter(Boolean).join(" "));
 const all=clean([job.title,job.description].filter(Boolean).join(" "));
 const flags:string[]=[];
 if(/\b(bank|banking|banque|riba)\b|interest[ -]based|interest[ -]bearing|conventional banking|conventional finance|pret[s]? a interet[s]?|credit[s]? a interet[s]?|consumer lending|mortgage lending|loan provider|\blender\b/.test(company)) flags.push("BLOCAGE CHARTE — banque conventionnelle ou activité de crédit à intérêts détectée");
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
 const html=rawTag(item,"content:encoded")||rawTag(item,"description"),description=plainText(html);
 const category=rawTag(item,"category")||"Fonction publique",author=rawTag(item,"author")||rawTag(item,"dc:creator");
 const companyMatch=description.match(/(?:Employeur|Organisme|Établissement|Etablissement)\s*[:：-]\s*([^|·;]{3,140})/i);
 const cityMatch=description.match(/(?:Localisation|Lieu du poste|Lieu)\s*[:：-]\s*([^|·;]{2,100})/i);
 const company=(companyMatch?.[1]||author||"Employeur public").trim(),city=(cityMatch?.[1]||"France · localisation à confirmer").trim();
 if(!title||!link||!guid)return null;
 let url:URL;try{url=new URL(link);if(url.protocol!=="https:")return null;}catch{return null;}
 const published=rawTag(item,"pubDate")||rawTag(item,"published")||rawTag(item,"dc:date");
 const date=published&&!Number.isNaN(Date.parse(published))?new Date(published).toISOString():null;
 const job={title,company,description,industry:category,category};
 const contract=contractType(title+" "+description);
 return {employer_id:null,company_name:company.slice(0,240),title:title.slice(0,240),description:description||"Annonce publique importée. Consultez la fiche d'origine pour les missions complètes.",city:city.slice(0,160),contract_type:contract,contract_label:contract,salary_text:"Non communiqué",activity_sector:category.slice(0,160),remote_possible:/télétravail possible|teletravail possible|100 ?% télétravail/i.test(description),entry_level:/débutant accepté|sans expérience|junior|débutant/i.test(title+" "+description),dress_code_policy:"",dress_code_status:"not_provided",status:"pending",source_type:"partner",source_name:"Choisir le service public",source_id:"csp:"+String(guid).slice(0,180),source_url:url.toString(),source_updated_at:date,company_activity:"Fonction publique",products_services:"Services publics",mission_details:description.slice(0,12000),moderation_flags:reviewFlags(job),charter_status:"pending_review"};
}
const handler=withSupabase({auth:"user"},async(_req,ctx)=>{
 const {data:moderator,error:moderatorError}=await ctx.supabase.rpc("is_mizan_moderator");
 if(moderatorError||moderator!==true)return json({error:"Import réservé à la modération MIZAN."},403);
 const response=await fetch("https://place-ep-recrute.talent-soft.com/handlers/offerRss.ashx?LCID=1036",{headers:{Accept:"application/rss+xml, application/xml, text/xml"},signal:AbortSignal.timeout(25000)});
 if(!response.ok)return json({error:"Le flux Choisir le service public a répondu HTTP "+response.status+"."},502);
 const xml=await response.text(),items=[...xml.matchAll(/<item\b[\s\S]*?<\/item>/gi)].map(m=>m[0]);
 if(!items.length)return json({error:"Aucune balise RSS item détectée.",contentType:response.headers.get("content-type"),sample:xml.slice(0,400)},502);
 const rows=items.map(mapItem).filter(Boolean);
 if(!rows.length)return json({source:"Choisir le service public",received:items.length,prepared:0,inserted:0});
 const {data:inserted,error}=await ctx.supabaseAdmin.from("jobs").upsert(rows,{onConflict:"source_type,source_id",ignoreDuplicates:true}).select("id");
 if(error)return json({error:"Enregistrement CSP impossible.",detail:error.message},500);
 const reviewedAt=new Date().toISOString();
 const blocked=rows.filter((r:any)=>r.moderation_flags.some((f:string)=>f.startsWith("BLOCAGE CHARTE"))).map((r:any)=>r.source_id);
 const pending=rows.filter((r:any)=>r.moderation_flags.length&&!r.moderation_flags.some((f:string)=>f.startsWith("BLOCAGE CHARTE"))).map((r:any)=>r.source_id);
 const approved=rows.filter((r:any)=>!r.moderation_flags.length).map((r:any)=>r.source_id);
 let rejected=0,autoApproved=0;
 if(blocked.length){const {data,error:e}=await ctx.supabaseAdmin.from("jobs").update({status:"rejected",charter_status:"rejected",charter_reviewed_at:reviewedAt,charter_review_note:"Refus automatique : activité explicitement exclue détectée dans le descriptif public. Contrôle automatisé MIZAN, contestable auprès de la modération."}).eq("source_type","open_data").eq("status","pending").eq("charter_status","pending_review").in("source_id",blocked).select("id");if(e)return json({error:"Import réalisé, mais refus automatique impossible.",detail:e.message},500);rejected=data?.length||0;}
 if(approved.length){const {data,error:e}=await ctx.supabaseAdmin.from("jobs").update({status:"active",charter_status:"approved",charter_reviewed_at:reviewedAt,charter_review_note:"Prévalidation automatique selon la charte MIZAN sur le descriptif du flux public sous Licence Ouverte 2.0. Ce contrôle n'est pas une certification religieuse ; le candidat doit vérifier les missions et conditions."}).eq("source_type","open_data").eq("status","pending").eq("charter_status","pending_review").in("source_id",approved).select("id");if(e)return json({error:"Import réalisé, mais prévalidation impossible.",detail:e.message},500);autoApproved=data?.length||0;}
 return json({source:"Choisir le service public",feedCount:items.length,prepared:rows.length,inserted:inserted?.length||0,autoApproved,rejected,pendingReview:pending.length,attribution:"Données : DGAFP / Choisir le service public — Licence Ouverte 2.0",message:"Flux RSS public importé. Les cas sans signal sont prévalidés ; les informations manquantes ou ambiguës restent en attente."});
});
Deno.serve(async(req:Request)=>{if(req.method==="OPTIONS")return new Response("ok",{headers:corsHeaders});if(req.method!=="POST")return json({error:"Méthode non autorisée."},405);try{const response=await handler(req);const headers=new Headers(response.headers);for(const [k,v] of Object.entries(corsHeaders))headers.set(k,v);return new Response(response.body,{status:response.status,headers});}catch(error){return json({error:error instanceof Error?error.message:"Erreur inattendue."},500);}});
