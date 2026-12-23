import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json"}});
const clean=(v:unknown)=>String(v??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const txt=(v:unknown)=>String(v??"").replace(/<[^>]*>/g," ").replace(/&nbsp;/gi," ").replace(/&amp;/gi,"&").replace(/&quot;/gi,'"').replace(/&#39;|&apos;/gi,"'").replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(Number(n))).replace(/&#x([0-9a-f]+);/gi,(_,n)=>String.fromCodePoint(parseInt(n,16))).replace(/\s+/g," ").trim();
const html=(v:unknown)=>txt(String(v??"").replace(/<script[\s\S]*?<\/script>/gi," ").replace(/<style[\s\S]*?<\/style>/gi," ").replace(/<br\s*\/?>/gi,"\n").replace(/<\/(p|div|li|h[1-6])>/gi,"\n"));
const dateIso=(v:any)=>{if(!v)return null;const d=new Date(v);return Number.isNaN(d.getTime())?null:d.toISOString()};
const safeHttps=(v:any)=>{try{const u=new URL(String(v||""));return u.protocol==="https:"?u.href:""}catch{return ""}};
const normalizedUrl=(v:string)=>{try{const u=new URL(v);u.search="";u.hash="";u.pathname=u.pathname.replace(/\/+$/,"");return u.href.toLowerCase()}catch{return v.toLowerCase()}};
function contract(v:string,title:string=""){const x=clean(v),t=clean(title);if(/apprent|altern/.test(t)||/apprent|altern/.test(x))return ["Alternance",v||"Alternance détectée dans le titre"];if(/intern|stage/.test(x))return ["Stage",v];if(/permanent|full time|fulltime|indefinite|cdi/.test(x))return ["CDI",v||"CDI"];if(/fixed term|temporary|contract|cdd/.test(x))return ["CDD",v];if(/part time/.test(x))return ["Temps partiel",v];if(/freelance|independent contractor/.test(x))return ["Freelance",v];return ["Autre",v||"Contrat à préciser"]}
function flags(j:any){
 const co=clean([j.company,j.sector,j.department].join(" ")),td=clean(j.title+" "+j.description),all=co+" "+td,reviewContext=co+" "+clean(j.title),out:string[]=[];
 const bank=/\b(banks?|banking|banques?|banquier|riba|credits?|loans?|lending|mortgages?|prets?|emprunts?|credit unions?)\b|consumer finance|mortgage lending|interest based|interest bearing|conventional banking|conventional finance/;
 const banks=/\b(barclays|hsbc|jpmorgan|deutsche bank|santander|bnp paribas|societe generale|credit agricole|natwest|lloyds|citigroup|bank of america|wells fargo|la banque postale|caisse d epargne|banque populaire|credit mutuel|lcl|boursobank|fortuneo|bforbank|monabanq|hello bank)\b/;
 if(bank.test(co+" "+clean(j.title))||banks.test(co))out.push("BLOCAGE CHARTE — banque, crédit, prêt à intérêts ou riba détecté");
 const paypal=/\bpaypal\b/;
 const music=/\b(music|musical|musician|musicologist|record label|recording artist|music publishing|music publisher|recording studio|songwriter|sound engineer|music producer|music researcher|music research|musique|musicien|label musical|studio d enregistrement)\b/;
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
const DATASETS=[
 {key:"region-idf",label:"Région Île-de-France",slug:"offres-demploi-de-la-region-ile-de-france",endpoint:"https://data.iledefrance.fr/api/explore/v2.1/catalog/datasets/offres-emploi-region-iledefrance/records",portal:"https://www.iledefrance.fr/region-recrute"},
 {key:"tours-metropole",label:"Tours Métropole Val de Loire",slug:"offres-demploi-tours-metropole-val-de-loire",endpoint:"https://data.tours-metropole.fr/api/explore/v2.1/catalog/datasets/offres-emploi-tmvl/records"},
 {key:"ville-tours",label:"Ville de Tours",slug:"offres-demploi-tours",endpoint:"https://data.tours-metropole.fr/api/explore/v2.1/catalog/datasets/offres-emploi-tours/records"}
];
Deno.serve(async(req:Request)=>{
 if(req.method!=="POST")return json({error:"Méthode non autorisée"},405);
 const supabase=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}});
 try{
  const body=await req.json().catch(()=>({}));
  const {data:authorized,error:authError}=await supabase.rpc("validate_mizan_import_token",{p_token:String(body.token||"")});
  if(authError||authorized!==true)return json({error:"Accès refusé"},401);
  const {data:locked,error:lockError}=await supabase.rpc("claim_mizan_import_lock",{p_lock_name:"datagouv-jobs",p_lease_seconds:65});
  if(lockError)return json({error:"Verrouillage de l'import data.gouv impossible",detail:lockError.message},500);
  if(locked!==true)return json({skipped:true,message:"Un import data.gouv est déjà en cours."});
  const now=new Date(),nowIso=now.toISOString(),results:any[]=[];
  for(const ds of DATASETS){
   const sourceName="data.gouv.fr · "+ds.label;
   const scanStartedAt=nowIso;
   let allRecords:any[]=[],total=0,offset=0,fetchOk=true;
   try{
    do{
     const u=new URL(ds.endpoint);u.searchParams.set("limit","100");u.searchParams.set("offset",String(offset));
     let response:Response|null=null,lastError:unknown=null;for(let attempt=0;attempt<3;attempt++){try{response=await fetch(u,{headers:{Accept:"application/json","User-Agent":"MIZAN/1.0","Cache-Control":"no-cache"},signal:AbortSignal.timeout(15000)});if(response.ok)break;if(response.status<500)break;lastError=new Error("HTTP "+response.status);}catch(e){lastError=e;}if(attempt<2)await new Promise(r=>setTimeout(r,350*(attempt+1)));}if(!response)throw new Error(lastError instanceof Error?lastError.message:String(lastError||"Erreur réseau"));
     if(!response.ok)throw new Error("HTTP "+response.status);
     const payload=await response.json();
     const page=Array.isArray(payload?.results)?payload.results:[];
     total=Number(payload?.total_count||page.length);
     allRecords.push(...page);
     if(page.length===0)break;
     offset+=page.length;
    }while(offset<total&&offset<5000);
   }catch(e){fetchOk=false;results.push({source:sourceName,error:e instanceof Error?e.message:String(e)});continue}
   const rows:any[]=[],currentIds:string[]=[],tourUrls:string[]=[];
   for(const r of allRecords){
    const id=String(r.vacancy_id||r.id||r.reference||r.vacancy_ref||"").trim();
    const title=txt(r.vacancy_title||r.title);
    if(!id||!title)continue;
    const deadline=dateIso(r.scheduled_end_date);
    if(deadline&&new Date(deadline).getTime()<now.getTime())continue;
    const activated=dateIso(r.vacancy_activation_date||r.last_publication_date);
    if(ds.key==="region-idf"&&activated&&now.getTime()-new Date(activated).getTime()>90*86400000)continue;
    const company=txt([r.nom_de_la_collectivite||r.organisation_name||r.organisation||ds.label,r.customer_company].filter(Boolean).join(" · "));
    const sector=txt(r.vac_metier_2||r.domain_name||r.vac_domaine_2||r.vac_domaine_3||r.vac_filiere||r.categorie||"Administration publique");
    const location=txt([r.vac_lycee_commune||r.location||r.town,r.vac_lycee_cp||r.zipcode,r.vac_lycee_adresse||r.address].filter(Boolean).join(", ")||"France");
    const description=html([
      r.def_missions,r.vac_mission_txt,r.vac_def_mission,r.position_description,
      r.vac_profil_txt,r.profile_description,r.vac_profil,r.vac_specificite_lycee_txt,
      r.vac_specificite_lycee,r.vac_formation,r.employer_description,r.cust_footer_txt
    ].filter(Boolean).join("\n\n")).slice(0,30000);
    if(description.length<40)continue;
    const ref=txt(r.vacancy_ref||r.reference||"");
    const applicationUrl=ds.key==="region-idf"?ds.portal:safeHttps(r.apply_url||r.apply_web_url||r.url);
    const sourceUrl=safeHttps(applicationUrl);
    if(!sourceUrl)continue;
    const contractLabel=txt(r.vac_type_contrat||r.contract_type_name||r.contract_type_abbreviation||r.contract||"");
    const ct=contract(contractLabel,title);
    const salary=(r.salary_min||r.salary_max)?[r.salary_min,r.salary_max].filter(Boolean).join("–")+" "+String(r.salary_currency||"EUR"):"Non communiqué";
    const fullDescription=ds.key==="region-idf"&&ref
      ?description+"\n\nRéférence de l'offre : "+ref+". Pour candidater, ouvrez le portail officiel de la Région Île-de-France et recherchez cette référence."
      :description;
    const sourceId="datagouv:"+ds.key+":"+id;
    const f=flags({company,sector,department:r.vac_direction||r.domain_name||"",title,description:fullDescription});
    rows.push({employer_id:null,company_name:company.slice(0,240),title:title.slice(0,240),description:fullDescription.slice(0,30000),city:location.slice(0,180),contract_type:ct[0],contract_label:contractLabel||ct[1],salary_text:String(salary).slice(0,140),activity_sector:sector.slice(0,160),remote_possible:false,entry_level:/entry|junior|intern|graduate|debutant|alternance|stage/i.test(clean(title+" "+description)),dress_code_policy:"",dress_code_status:"not_provided",status:"pending",source_type:"partner",source_name:sourceName,source_id:sourceId,source_url:sourceUrl,source_updated_at:activated,source_status:"active",source_status_checked_at:nowIso,company_activity:"Administration publique",products_services:"",mission_details:fullDescription.slice(0,3000),moderation_flags:f,charter_status:"pending_review"});
    currentIds.push(sourceId);
    if(ds.key!=="region-idf")tourUrls.push(normalizedUrl(sourceUrl));
   }
   let duplicateSkipped=0;
   if(tourUrls.length){
    const existing:string[]=[];
    for(let i=0;i<tourUrls.length;i+=500){
     const {data,error}=await supabase.rpc("find_existing_job_source_urls",{p_urls:tourUrls.slice(i,i+500)});
     if(error)throw new Error("Déduplication data.gouv impossible: "+error.message);
     existing.push(...(data||[]).map((x:any)=>String(x.source_url_normalized||"")));
    }
    const seen=new Set(existing);
    for(let i=rows.length-1;i>=0;i--){
     if(ds.key!=="region-idf"&&seen.has(normalizedUrl(rows[i].source_url))){rows.splice(i,1);duplicateSkipped++}
     else seen.add(normalizedUrl(rows[i].source_url));
    }
   }
   let inserted=0;
   for(let i=0;i<rows.length;i+=100){
    const {data,error}=await supabase.from("jobs").upsert(rows.slice(i,i+100),{onConflict:"source_type,source_id",ignoreDuplicates:true}).select("id");
    if(error)throw new Error("Import data.gouv impossible: "+error.message);
    inserted+=(data||[]).length;
   }
   for(let i=0;i<currentIds.length;i+=200){
    const {error}=await supabase.from("jobs").update({source_status:"active",source_status_checked_at:nowIso}).eq("source_name",sourceName).in("source_id",currentIds.slice(i,i+200)).in("status",["active","pending"]);
    if(error)throw new Error("Mise à jour des offres data.gouv existantes impossible: "+error.message);
   }
   let approved=0,rejected=0,pendingReview:number|null=null,expiredClosed=0;
   if(inserted>0){
    const {data:reviewResult,error}=await supabase.rpc("review_mizan_imported_jobs_batch",{p_source_name:sourceName,p_limit:500});
    if(error)throw new Error("Prévalidation data.gouv impossible: "+error.message);
    approved=Number(reviewResult?.approved||0);rejected=Number(reviewResult?.rejected||0);
    const {count,error:countError}=await supabase.from("jobs").select("id",{count:"exact",head:true}).eq("source_name",sourceName).eq("status","pending");
    if(countError)throw new Error("Comptage des annonces data.gouv impossible: "+countError.message);
    pendingReview=count||0;
   }
   if(fetchOk){
    for(let i=0;i<10;i++){
     const {data,error}=await supabase.rpc("close_stale_stapply_source_jobs",{p_source_name:sourceName,p_scan_started_at:scanStartedAt,p_limit:500});
     if(error)throw new Error("Fermeture des offres data.gouv périmées impossible: "+error.message);
     const n=Number(data||0);expiredClosed+=n;if(n===0)break;
    }
   }
   const state=await supabase.from("mizan_source_sync_state").upsert({source_name:"DataGouv:"+ds.key,cursor:"0",backfill_complete:true,last_run_started_at:nowIso,updated_at:nowIso},{onConflict:"source_name"});
   if(state.error)throw new Error("Enregistrement du suivi data.gouv impossible: "+state.error.message);
   results.push({source:sourceName,total,received:allRecords.length,eligible:rows.length,inserted,duplicateSkipped,approved,rejected,pendingReview,expiredClosed,license:"Licence Ouverte v2.0"});
  }
  return json({source:"data.gouv.fr",datasets:results,updatedAt:nowIso});
 }catch(e){return json({error:e instanceof Error?e.message:String(e)},500)}
});