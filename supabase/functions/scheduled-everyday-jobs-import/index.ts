import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json"}});
const clean=(v:unknown)=>String(v??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const txt=(v:unknown)=>String(v??"").replace(/<[^>]*>/g," ").replace(/&nbsp;/gi," ").replace(/&amp;/gi,"&").replace(/&quot;/gi,'"').replace(/&#39;|&apos;/gi,"'").replace(/\s+/g," ").trim();
const searches=[
 "manutentionnaire","agent de nettoyage","preparateur de commandes","employe polyvalent",
 "aide demenageur","monteur de meubles","jardinier","plongeur","mise en rayon","agent de conditionnement",
 "electricien batiment","plombier","macon","peintre en batiment","menuisier","carreleur",
 "manoeuvre chantier","ouvrier chantier","conducteur engins chantier","technicien support informatique","developpeur informatique","administrateur systemes et reseaux","technicien reseaux","cybersecurite","alternance informatique","alternance batiment","alternance espaces verts","agent espaces verts","jardinier paysagiste","horticulteur","pepinieriste","vendeur jardinerie"
];
const forbiddenHosts=/(^|\.)(jooble|indeed|adzuna|linkedin|glassdoor|monster|francetravail|pole-emploi|hellowork|meteojob|jobijoba|optioncarriere|talent|jobrapido|keljob|apec)\./i;
function directEmployerUrl(raw:string){
 try{const u=new URL(raw);if(u.protocol!=="https:"||forbiddenHosts.test(u.hostname))return "";return u.href}catch{return ""}
}
function titleFr(raw:string){
 const rules:Array<[RegExp,string]>=[
 [/\b(order picker|order preparer|order picker packer)\b/i,"Préparateur / Préparatrice de commandes"],
 [/\b(warehouse operative|warehouse worker|warehouse associate)\b/i,"Agent / Agente d'entrepôt"],
 [/\b(material handler|loader|unloader|general labourer)\b/i,"Manutentionnaire"],
 [/\b(cleaner|cleaning operative|domestic cleaner|housekeeper)\b/i,"Agent / Agente de nettoyage"],
 [/\b(dishwasher|kitchen porter)\b/i,"Plongeur / Plongeuse"],
 [/\b(shelf stacker|stock replenishment|stock assistant)\b/i,"Employé / Employée de mise en rayon"],
 [/\b(packer|packaging operative|packing assistant)\b/i,"Agent / Agente de conditionnement"],
 [/\b(mover|moving helper|removal operative)\b/i,"Aide au déménagement"],
 [/\b(furniture assembler|furniture installer|handyman)\b/i,"Monteur / Monteuse de meubles"],
 [/\b(gardener|groundskeeper|grounds maintenance)\b/i,"Agent / Agente d'entretien des espaces verts"],
 [/\b(delivery driver|van driver)\b/i,"Chauffeur-livreur / Chauffeuse-livreuse"],
 [/\b(retail assistant|store assistant)\b/i,"Employé / Employée de magasin"]
 ];
 for(const [re,label] of rules)if(re.test(raw))return raw.replace(re,label);
 return raw;
}
function flags(job:any){
 const co=clean(job.company+" "+job.title),all=clean(co+" "+job.description),out:string[]=[];
 if(/\b(banks?|banking|banques?|banquier|riba|credits?|loans?|lending|mortgages?|prets?|emprunts?)\b/.test(co))out.push("BLOCAGE CHARTE — banque, crédit, prêt à intérêts ou riba détecté");
 const banks=/\b(barclays|hsbc|jpmorgan|deutsche bank|santander|bnp paribas|societe generale|credit agricole|natwest|lloyds|citigroup|bank of america|wells fargo|la banque postale|caisse d epargne|banque populaire|credit mutuel|lcl|boursobank|fortuneo|bforbank|monabanq|hello bank)\b/;
 if(banks.test(co))out.push("BLOCAGE CHARTE — établissement bancaire conventionnel");
 const hard:Array<[string,RegExp]>=[
 ["alcool",/\b(alcohol|beer|wine|spirits|brewery|distillery|winery|alcool|biere|vin|spiritueux)\b/],
 ["tabac / nicotine",/\b(tobacco|cigarette|vape|vaping|nicotine|tabac)\b/],
 ["jeux d'argent",/\b(casino|gambling|betting|sportsbook|wager|lottery|pari sportifs|jeux d argent)\b/],
 ["armement",/\b(weapon|firearm|ammunition|arms manufacturer|military weapons|armement|armes|munitions)\b/],
 ["porc",/\b(pork|bacon|ham|porc|charcuterie)\b/],
 ["contenu adulte",/\b(porn|pornography|adult content|escort service|pornographie)\b/]
 ];
 for(const [label,re] of hard)if(re.test(all))out.push("BLOCAGE CHARTE — activité exclue détectée : "+label);
 if(/\b(fintech|financial services|finance|insurance|assurance|investment|crypto|payment processor|payments)\b/.test(co))out.push("Finance / activité à examiner");
 if(/\b(alcohol|beer|wine|spirits|brewery|alcool|biere|vin)\b/.test(all)&&!out.some(x=>x.startsWith("BLOCAGE")))out.push("Alcool à examiner");
 return [...new Set(out)];
}
function dateIso(v:any){if(!v)return null;const d=new Date(v);return Number.isNaN(d.getTime())?null:d.toISOString()}
function contract(v:string){
 const x=clean(v);
 if(/apprent|altern/.test(x))return ["Alternance",v];
 if(/intern|stage/.test(x))return ["Stage",v];
 if(/permanent|full time|fulltime|indefinite|cdi/.test(x))return ["CDI",v||"CDI"];
 if(/fixed term|temporary|contract|cdd/.test(x))return ["CDD",v];
 if(/part time/.test(x))return ["Temps partiel",v];
 if(/freelance/.test(x))return ["Freelance",v];
 return ["Autre",v||"Contrat à préciser"];
}
Deno.serve(async(req:Request)=>{
 if(req.method!=="POST")return json({error:"Méthode non autorisée."},405);
 try{
  const supabase=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}});
  const body=await req.json().catch(()=>({}));
  const {data:authorized,error:authError}=await supabase.rpc("validate_mizan_import_token",{p_token:String(body.token||"")});
  if(authError||authorized!==true)return json({error:"Accès refusé."},401);
  const apiKey=Deno.env.get("JOOBLE_API_KEY");
  if(!apiKey)return json({source:"Jooble",configured:false,required_secret:"JOOBLE_API_KEY",message:"Ajoutez la clé API Jooble dans les secrets Edge Functions Supabase pour activer l'import."});
  const all:any[]=[],errors:string[]=[];
  for(const keyword of searches){
   try{
    const response=await fetch("https://fr.jooble.org/api/"+encodeURIComponent(apiKey),{
     method:"POST",headers:{"Content-Type":"application/json",Accept:"application/json"},
     body:JSON.stringify({keywords:keyword,location:"France",radius:"80",page:1,ResultOnPage:20,SearchMode:0,companysearch:false}),
     signal:AbortSignal.timeout(20000)
    });
    if(response.status===429)return json({error:"Quota Jooble atteint. L'import reprendra au prochain passage.",received:all.length,errors},429);
    if(!response.ok){errors.push(keyword+": HTTP "+response.status);continue}
    const data=await response.json();for(const item of Array.isArray(data.jobs)?data.jobs:[])all.push({...item,_query:keyword});
   }catch(e){errors.push(keyword+": "+(e instanceof Error?e.message:"erreur réseau"))}
  }
  const unique=new Map<string,any>();
  for(const item of all){const key=String(item.id||item.link||"");if(key&&!unique.has(key))unique.set(key,item)}
  const rows:any[]=[];
  for(const item of unique.values()){
   const url=directEmployerUrl(String(item.link||""));
   if(!url)continue;
   const title=titleFr(txt(item.title));const company=txt(item.company||"Employeur à confirmer");
   const city=txt(item.location||"France");const description=txt(item.snippet||item.description||"");
   const f=flags({company,title,description});const ct=contract(txt(item.type||""));
   rows.push({
    employer_id:null,company_name:company.slice(0,240),title:title.slice(0,240),
    description:description.slice(0,18000),city:city.slice(0,180),contract_type:ct[0],contract_label:ct[1],
    salary_text:txt(item.salary||"Non communiqué").slice(0,140),activity_sector:"Services, logistique et métiers de terrain",
    remote_possible:false,entry_level:/\b(debutant|sans experience|no experience|entry level|junior|manutentionnaire|agent de nettoyage|plongeur|mise en rayon|conditionnement)\b/i.test(clean(title+" "+description)),
    dress_code_policy:"",dress_code_status:"not_provided",status:"pending",source_type:"partner",source_name:"Jooble",
    source_id:"jooble:"+String(item.id||clean(url)),source_url:url,source_updated_at:dateIso(item.updated),
    company_activity:company,products_services:"",mission_details:description.slice(0,3000),
    moderation_flags:f,charter_status:"pending_review"
   });
  }
  let inserted=0,approved=0,rejected=0,pendingReview=0;
  for(let offset=0;offset<rows.length;offset+=100){
   const batch=rows.slice(offset,offset+100);
   const {data,error}=await supabase.from("jobs").upsert(batch,{onConflict:"source_type,source_id",ignoreDuplicates:true}).select("id,source_id");
   if(error)return json({error:"Erreur d'enregistrement Jooble.",detail:error.message,inserted},500);
   inserted+=data?.length||0;
   const ids=batch.map((x:any)=>x.source_id);
   const {data:reviewable,error:fetchError}=await supabase.from("jobs").select("id,source_id").eq("source_type","partner").eq("source_name","Jooble").eq("status","pending").eq("charter_status","pending_review").in("source_id",ids);
   if(fetchError)return json({error:fetchError.message,inserted},500);
   const bySource=new Map(batch.map((x:any)=>[x.source_id,x]));
   for(const row of reviewable||[]){
    const candidate:any=bySource.get(row.source_id);if(!candidate)continue;
    const {error:flagError}=await supabase.from("jobs").update({moderation_flags:candidate.moderation_flags}).eq("id",row.id);
    if(flagError)return json({error:flagError.message,inserted},500);
    const blocked=candidate.moderation_flags.some((x:string)=>x.startsWith("BLOCAGE CHARTE"));
    const review=candidate.moderation_flags.length>0;
    if(review&&!blocked){pendingReview++;continue}
    const decision=blocked?"rejected":"approved";
    const note=blocked?"Refus automatique MIZAN : activité explicitement exclue détectée dans les données publiques.":"Prévalidation automatique MIZAN : aucun signal d'exclusion détecté dans les données disponibles. Ce contrôle n'est pas une certification religieuse ; vérifiez les missions et conditions auprès de l'employeur.";
    const {error}=await supabase.rpc("review_mizan_imported_job",{p_job_id:row.id,p_decision:decision,p_note:note});
    if(error)return json({error:error.message,inserted},500);
    if(blocked)rejected++;else approved++;
   }
  }
  return json({source:"Jooble",searches:searches.length,received:all.length,unique:unique.size,eligibleDirectEmployerLinks:rows.length,inserted,approved,rejected,pendingReview,errors,message:"Offres de métiers de terrain recherchées sur Jooble. Seuls les liens directs vers les employeurs sont conservés ; les liens vers des jobboards sont écartés."});
 }catch(e){return json({error:e instanceof Error?e.message:"Erreur inattendue."},500)}
});
