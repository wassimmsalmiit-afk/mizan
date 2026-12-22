import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json"}});
const txt=(v:unknown)=>String(v??"").replace(/<[^>]*>/g," ").replace(/&nbsp;/gi," ").replace(/&amp;/gi,"&").replace(/&quot;/gi,'"').replace(/&#39;|&apos;/gi,"'").replace(/\s+/g," ").trim();
const clean=(v:unknown)=>txt(v).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
const safeHttps=(v:unknown)=>{try{const u=new URL(String(v||""));return u.protocol==="https:"?u.href:""}catch{return ""}};
function flags(company:string,title:string,description:string){
 const co=clean(company),all=clean(title+" "+description),out:string[]=[];
 if(/\b(bank|banking|banque|riba|credit|loan|lending|mortgage)\b/.test(co+" "+clean(title)))out.push("BLOCAGE CHARTE — banque ou crédit à intérêts détecté");
 const hard:Array<[string,RegExp]>=[["alcool",/\b(alcohol|beer|wine|spirits|brewery|distillery|alcool|biere|vin)\b/],["tabac / nicotine",/\b(tobacco|cigarette|vape|nicotine|tabac)\b/],["jeux d'argent",/\b(casino|gambling|betting|sportsbook|pari|jeux d argent)\b/],["armement",/\b(weapon|firearm|ammunition|armement|armes|munitions)\b/],["porc",/\b(pork|bacon|ham|porc|charcuterie)\b/],["contenu adulte",/\b(porn|pornography|adult content|escort|pornographie)\b/]];
 for(const [label,re] of hard)if(re.test(all))out.push("BLOCAGE CHARTE — activité exclue détectée : "+label);
 if(description.length<220)out.push("Fiche de poste succincte — vérification humaine nécessaire");
 return out;
}
Deno.serve(async(req:Request)=>{
 if(req.method!=="POST")return json({error:"Méthode non autorisée."},405);
 try{
  const body=await req.json().catch(()=>({}));
  const supabase=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data:authorized,error:authError}=await supabase.rpc("validate_mizan_import_token",{p_token:String(body.token||"")});
  if(authError||authorized!==true)return json({error:"Accès refusé."},401);
  const response=await fetch("https://data.seineouest.fr/api/explore/v2.1/catalog/datasets/postes-ouverts-au-recrutement/records?limit=100",{headers:{Accept:"application/json","User-Agent":"MIZAN-JobRadar/1.0"},signal:AbortSignal.timeout(20000)});
  if(!response.ok)return json({error:"API Grand Paris Seine Ouest HTTP "+response.status},502);
  const payload=await response.json(),records=Array.isArray(payload?.results)?payload.results:[];
  const scanStartedAt=new Date().toISOString();
  if(!records.length)return json({error:"Aucune annonce reçue.",total:payload?.total_count??null,keys:Object.keys(payload||{})},502);
  const rows:any[]=[];
  for(const raw of records){
   const r=raw.fields||raw;
   const state=clean(r.etat_recrutement||"");
   const open=clean(r.ouvert||"");
   if(!/^(oui|yes|true|1)$/.test(open)||!/en cours|ongoing|active/.test(state))continue;
   const ref=txt(r.ref_offre||r.reference||r.id||"");
   const title=txt(r.poste||r.intitule||r.title||"");
   if(!ref||!title)continue;
   const company="Grand Paris Seine Ouest";
   const direction=txt(r.direction||""),service=txt(r.service||""),grade=txt(r.grade||""),filiere=txt(r.filiere||""),category=txt(r.categorie||"");
   const city=txt(r.localisation_du_poste||r.localisation_poste||"Grand Paris Seine Ouest");
   const opening=txt(r.date_ouverture||"");
   const contact=txt(r.contact||"recrutement@seineouest.fr");
   const file=r.fiche_poste||r.fiche_de_poste||null;
   const fileUrl=safeHttps(typeof file==="string"?file:(file?.url||file?.href||file?.download_url||""));
   const description=[
    "Employeur : Grand Paris Seine Ouest.",
    direction?"Direction : "+direction:"",
    service?"Service : "+service:"",
    filiere?"Filière : "+filiere:"",
    category?"Catégorie : "+category:"",
    grade?"Grade : "+grade:"",
    opening?"Date d'ouverture : "+opening:"",
    "Référence : "+ref+".",
    fileUrl?"Fiche de poste PDF : "+fileUrl:"",
    "Candidature : "+contact+".",
    "Source officielle : https://data.seineouest.fr/pages/recrutement/"
   ].filter(Boolean).join("\n");
   const sourceId="gpso:"+ref;
   rows.push({employer_id:null,company_name:company,title:title.slice(0,240),description,city:city.slice(0,160),contract_type:"Autre",contract_label:"Statut à préciser",salary_text:"Non communiqué",activity_sector:category||filiere||"Administration publique",remote_possible:false,entry_level:false,dress_code_policy:"",dress_code_status:"not_provided",status:"pending",source_type:"partner",source_name:"Grand Paris Seine Ouest · Open Data",source_id:sourceId,source_url:fileUrl||"https://data.seineouest.fr/explore/dataset/postes-ouverts-au-recrutement/",source_updated_at:scanStartedAt,source_status:"active",source_status_checked_at:scanStartedAt,company_activity:"Administration publique territoriale",products_services:"Services publics locaux",mission_details:description.slice(0,3000),moderation_flags:flags(company,title,description),charter_status:"pending_review"});
  }
  if(!rows.length)return json({source:"Grand Paris Seine Ouest",received:records.length,eligible:0,inserted:0});
  const {data:inserted,error}=await supabase.from("jobs").upsert(rows,{onConflict:"source_type,source_id",ignoreDuplicates:true}).select("id");
  if(error)return json({error:"Enregistrement GPSO impossible.",detail:error.message},500);
  const currentIds=rows.map(x=>x.source_id);
  for(let i=0;i<currentIds.length;i+=200){
   const u=await supabase.from("jobs").update({source_status:"active",source_status_checked_at:scanStartedAt,source_updated_at:scanStartedAt}).eq("source_name","Grand Paris Seine Ouest · Open Data").in("source_id",currentIds.slice(i,i+200)).in("status",["active","pending"]);
   if(u.error)return json({error:"Mise à jour des offres GPSO existantes impossible.",detail:u.error.message},500);
  }
  let expiredClosed=0;
  for(let i=0;i<10;i++){
   const c=await supabase.rpc("close_stale_stapply_source_jobs",{p_source_name:"Grand Paris Seine Ouest · Open Data",p_scan_started_at:scanStartedAt,p_limit:5000});
   if(c.error)return json({error:"Fermeture des offres GPSO périmées impossible.",detail:c.error.message},500);
   const n=Number(c.data||0);expiredClosed+=n;if(n===0)break;
  }
  let rejected=0,pendingReview=0;
  const blocked=rows.filter(x=>x.moderation_flags.some((f:string)=>f.startsWith("BLOCAGE CHARTE"))).map(x=>x.source_id);
  const now=new Date().toISOString();
  if(blocked.length){
   const r=await supabase.from("jobs").update({status:"rejected",charter_status:"rejected",charter_reviewed_at:now,charter_review_note:"Refus automatique MIZAN : activité explicitement exclue détectée dans le descriptif public."}).eq("source_type","partner").eq("source_name","Grand Paris Seine Ouest · Open Data").eq("status","pending").in("source_id",blocked).select("id");
   if(r.error)return json({error:"Refus automatique GPSO impossible.",detail:r.error.message},500);
   rejected=r.data?.length||0;
  }
  const {count,error:countError}=await supabase.from("jobs").select("id",{count:"exact",head:true}).eq("source_name","Grand Paris Seine Ouest · Open Data").eq("status","pending");
  if(countError)return json({error:"Comptage GPSO impossible.",detail:countError.message},500);
  pendingReview=count||0;
  return json({source:"Grand Paris Seine Ouest",received:records.length,eligible:rows.length,inserted:inserted?.length||0,approved:0,rejected,pendingReview,expiredClosed,license:"Licence Ouverte / Open Licence",updatedAt:new Date().toISOString()});
 }catch(e){return json({error:e instanceof Error?e.message:"Erreur inattendue."},500)}
});