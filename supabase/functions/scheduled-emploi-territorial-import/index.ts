import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const json=(v:unknown,s=200)=>new Response(JSON.stringify(v),{status:s,headers:{"Content-Type":"application/json"}});
const clean=(v:unknown)=>String(v??"").replace(/<script[\s\S]*?<\/script>/gi," ").replace(/<style[\s\S]*?<\/style>/gi," ").replace(/<[^>]+>/g," ").replace(/&nbsp;/gi," ").replace(/&amp;/gi,"&").replace(/&quot;/gi,'"').replace(/&#39;|&apos;/gi,"'").replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(Number(n))).replace(/&#x([0-9a-f]+);/gi,(_,n)=>String.fromCodePoint(parseInt(n,16))).replace(/\s+/g," ").trim();
const norm=(v:string)=>v.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
function tag(xml:string,name:string){const re=new RegExp("<"+name+"\\b[^>]*>([\\s\\S]*?)<\\/"+name+">","i");const m=xml.match(re);return m?m[1].replace(/^<!\[CDATA\[|\]\]>$/g,"").trim():""}
function flags(company:string,title:string,description:string){
 const employer=norm(company),role=norm(title+" "+description),all=employer+" "+role,out:string[]=[];
 if(/\b(barclays|hsbc|jpmorgan|deutsche bank|santander|bnp paribas|societe generale|credit agricole|natwest|lloyds|citigroup|bank of america|wells fargo|la banque postale|caisse d epargne|banque populaire|credit mutuel|lcl|boursobank|fortuneo|bforbank|monabanq|hello bank|paypal|qonto|trade republic|sumup)\b/.test(employer))out.push("BLOCAGE CHARTE — banque / finance / paiement exclu");
 if(/\b(musicien|musicienne|dj|disc jockey|musicien|professeur de musique|ecole de musique|studio d enregistrement|ingenieur du son|technicien son|regisseur son|beatmaker|compositeur|chanteur|sacem|sony music|universal music|warner music|deezer|spotify|production musicale|concert|tour manager)\b/.test(all))out.push("BLOCAGE CHARTE — secteur musical exclu");
 if(/\b(alcohol|beer|wine|spirits|brewery|distillery|winery|diageo|pernod ricard|heineken|carlsberg|alcool|biere|vin|tobacco|cigarette|vape|nicotine|casino|gambling|betting|sportsbook|weapon|firearm|ammunition|armement|armes|pork|bacon|ham|pornography|adult content)\b/.test(employer+" "+norm(title)))out.push("BLOCAGE CHARTE — activité explicitement exclue");
 if(/\b(fintech|assurance|assureur|credit|pret|emprunt|investissement|crypto|defense|defence|militaire)\b/.test(employer+" "+norm(title)))out.push("À EXAMINER — activité sensible");
 return out;
}
function xmlItems(xml:string){return [...xml.matchAll(/<(item|entry)\b[^>]*>[\s\S]*?<\/\1>/gi)].map(m=>m[0])}
function getLink(item:string){const raw=tag(item,"link");if(raw)return raw.replace(/&amp;/g,"&");const m=item.match(/<link\b[^>]*href=["']([^"']+)["']/i);return m?m[1].replace(/&amp;/g,"&"):tag(item,"guid")}
function contract(title:string,description:string){const s=norm(title+" "+description);if(/alternance|apprentissage|apprenti/.test(s))return "Alternance";if(/stage|stagiaire/.test(s))return "Stage";if(/cdd|contractuel|contrat a duree determinee/.test(s))return "CDD";if(/cdi|emploi permanent/.test(s))return "CDI";return "Autre"}
Deno.serve(async(req:Request)=>{
 if(req.method!=="POST")return json({error:"Méthode non autorisée"},405);
 const db=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}});
 try{
  const body=await req.json().catch(()=>({}));
  const {data:authorized,error:authError}=await db.rpc("validate_mizan_import_token",{p_token:String(body.token||"")});
  if(authError||authorized!==true)return json({error:"Accès refusé"},401);
  const response=await fetch("https://www.emploi-territorial.fr/rss",{headers:{Accept:"application/rss+xml, application/atom+xml, application/xml, text/xml","User-Agent":"MIZAN-JobBoard/1.0 (RSS integration; source attribution and direct application link)"},signal:AbortSignal.timeout(20000)});
  if(!response.ok)return json({error:"Flux Emploi-Territorial indisponible",status:response.status},502);
  const xml=await response.text(),items=xmlItems(xml),now=new Date(),rows:any[]=[];
  for(const item of items.slice(0,200)){
   const title=clean(tag(item,"title")),url=getLink(item),description=clean(tag(item,"description")||tag(item,"summary")||tag(item,"content"));
   if(!title||!url||!description)continue;
   let u:URL;try{u=new URL(url)}catch{continue}
   if(u.protocol!=="https:"||!/(^|\.)emploi-territorial\.fr$/i.test(u.hostname))continue;
   const published=tag(item,"pubDate")||tag(item,"published")||tag(item,"updated"),date=published&&!Number.isNaN(new Date(published).getTime())?new Date(published).toISOString():null;
   if(date&&now.getTime()-new Date(date).getTime()>60*86400000)continue;
   const employerMatch=description.match(/(?:Employeur|Collectivit[eé])\s*:?\s*([^|·\n]{2,140})/i);
   const locationMatch=description.match(/(?:Lieu|Localisation|Département)\s*:?\s*([^|·\n]{2,100})/i);
   const company=clean(employerMatch?.[1]||"Employeur territorial");
   const city=clean(locationMatch?.[1]||"France");
   const id=(u.pathname.split("/").filter(Boolean).pop()||u.href).slice(0,180);
   const moderation=flags(company,title,description);
   rows.push({employer_id:null,company_name:company.slice(0,240),title:title.slice(0,240),description:description.slice(0,20000),city:city.slice(0,180),contract_type:contract(title,description),contract_label:"Selon l'annonce officielle",salary_text:"Non communiqué",activity_sector:"Fonction publique territoriale",remote_possible:/teletravail|t[eé]l[eé]travail/i.test(description),entry_level:/junior|debutant|alternance|apprentissage|stage/i.test(title+" "+description),dress_code_policy:"",dress_code_status:"not_provided",status:"pending",source_type:"partner",source_name:"Emploi-Territorial",source_id:"emploi-territorial:"+id,source_url:u.href,source_updated_at:date,source_status:"active",source_status_checked_at:now.toISOString(),company_activity:"Collectivité territoriale / établissement public",products_services:"",mission_details:description.slice(0,3000),moderation_flags:moderation,charter_status:"pending_review"});
  }
  let inserted=0;
  for(let i=0;i<rows.length;i+=50){const r=await db.from("jobs").upsert(rows.slice(i,i+50),{onConflict:"source_type,source_id",ignoreDuplicates:true}).select("id");if(r.error)throw new Error("Import impossible: "+r.error.message);inserted+=(r.data||[]).length;}
  let review={approved:0,rejected:0};if(inserted){const r=await db.rpc("review_mizan_imported_jobs_batch",{p_source_name:"Emploi-Territorial",p_limit:200});if(r.error)throw new Error("Modération impossible: "+r.error.message);review=r.data||review;}
  return json({source:"Emploi-Territorial",feedItems:items.length,eligible:rows.length,inserted,approved:Number(review.approved||0),rejected:Number(review.rejected||0),attribution:"Emploi-Territorial — offres officielles des collectivités territoriales",note:"Candidature et détail sur le site officiel de l'employeur."});
 }catch(e){return json({error:e instanceof Error?e.message:String(e)},500)}
});
