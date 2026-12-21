const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...corsHeaders,"Content-Type":"application/json"}});
const hits=new Map<string,number[]>();
function clean(v:unknown){return String(v??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();}
function value(v:any):string{if(Array.isArray(v))return v.map(value).filter(Boolean).join(" · ");if(v==null||typeof v==="object")return "";return String(v).trim();}
function getList(p:any):any[]{if(Array.isArray(p?.jobs))return p.jobs;if(Array.isArray(p?.data?.jobs))return p.data.jobs;if(Array.isArray(p?.results))return p.results;if(Array.isArray(p?.data))return p.data;if(Array.isArray(p?.items))return p.items;return [];}
function termsFor(query:string):string[]{
 const q=clean(query);
 const groups:Array<[RegExp,string[]]>=[
  [/technicien support|support informatique|helpdesk|help desk|support utilisateur|support utilisateurs|technicien de proximite|technicien informatique/,["technicien support informatique","technicien helpdesk","technicien de proximité","support utilisateurs","technicien support N1","technicien support N2"]],
  [/informatique|informaticien|\bit\b|systeme|reseau|cybersecurite/,["technicien support informatique","support informatique","technicien helpdesk","technicien de proximité","développeur informatique","administrateur systèmes","technicien réseau"]],
  [/developpeur|developer|software|ingenieur logiciel|web|full.?stack/,["développeur web","software developer","ingénieur logiciel","développeur full stack","développeur mobile"]],
  [/cyber|securite informatique|soc analyst|pentest/,["cybersécurité","analyste SOC","technicien sécurité informatique","ingénieur cybersécurité","pentester"]],
  [/systeme|reseau|administrateur/,["administrateur systèmes","technicien réseau","ingénieur réseau","support IT","helpdesk"]],
  [/data|donnees|analyste/,["data analyst","data engineer","data scientist","business intelligence","data manager"]],
  [/administratif|assistant|gestionnaire/,["assistant administratif","gestionnaire administratif","secrétaire","assistant de gestion","agent administratif"]],
  [/logistique|preparateur|transport|magasinier/,["technicien logistique","préparateur de commandes","magasinier","agent logistique","coordinateur transport"]],
  [/comptable|comptabilite|paie/,["assistant comptable","gestionnaire paie","comptable général","aide comptable","contrôleur de gestion"]],
  [/commercial|vente|vendeur/,["commercial B2B","conseiller clientèle","business developer","vendeur","chargé de clientèle"]],
  [/marketing|communication/,["chargé marketing","community manager","chargé de communication","SEO","marketing digital"]],
  [/femme de menage|aide menagere|employe de menage|agent de proprete|nettoyage bureaux|nettoyage|menage|proprete|entretien/,["femme de ménage","aide ménagère","employé de ménage","agent de propreté","agent d'entretien","nettoyage de bureaux","cleaner","janitor","cleaning operative","housekeeper","agent de nettoyage"]],
  [/livraison|livreur|chauffeur|coursier/,["delivery driver","courier","truck driver","chauffeur livreur","van driver"]],
  [/restauration|cuisine|cuisinier|serveur/,["kitchen assistant","cook","waiter","restaurant crew","plongeur"]],
  [/batiment|chantier|ouvrier|macon|electricien|plombier/,["construction worker","labourer","electrician","plumber","mason"]],
  [/vente|vendeur|commerce|caissier|caisse/,["retail assistant","sales assistant","cashier","store associate","vendeur"]],
  [/securite|surveillance/,["security guard","security officer","agent de securite","site security","loss prevention"]],
  [/ressources humaines|rh|recruteur/,["assistant RH","chargé de recrutement","gestionnaire RH","responsable ressources humaines"]],
  [/ingenieur|engineering/,["ingénieur","ingénieur études","ingénieur production","ingénieur qualité","ingénieur méthodes"]],
  [/alternance|apprentissage|apprenti/,["alternance informatique","alternance commerce","alternance gestion","contrat apprentissage","apprenti"]],
  [/stage|stagiaire/,["stage informatique","stage marketing","stage gestion","stage ingénieur","stage commerce"]],
 ];
 const group=groups.find(([re])=>re.test(q));
 return [...new Set([query,...(group?.[1]||[])])].slice(0,6);
}
function hardExclusions(job:any):string[]{
 const company=clean([job.hiringOrganization?.name||job.companyName||job.company,job.industry,job.occupationalCategory,job.category,...(Array.isArray(job.jobIndustry)?job.jobIndustry:[])].filter(Boolean).join(" "));
 const duties=clean([job.title,job.jobTitle,job.description,job.jobDescription,job.jobExcerpt,job.skills].filter(Boolean).join(" "));
 const out:string[]=[];
 const bank=/\b(bank|banking|banque|riba)\b|interest[ -]based|interest[ -]bearing|conventional banking|conventional finance|pret[s]? a interet[s]?|credit[s]? a interet[s]?|consumer lending|mortgage lending|loan provider|\blender\b/;
 const bankNames=/\b(barclays|hsbc|jpmorgan|deutsche bank|santander|bnpparibas|bnp paribas|societe generale|credit agricole|natwest|lloyds|citigroup|bank of america|wells fargo)\b/;
 if(bank.test(company)||bankNames.test(company)||bank.test(duties))out.push("banque ou crédit à intérêts");
 const excluded:Array<[string,RegExp]>=[
  ["alcool",/\b(alcohol|beer|wine|spirits|brewery|distillery|winery|alcool|biere|vin|spiritueux)\b/],
  ["tabac / nicotine",/\b(tobacco|cigarette|vape|vaping|nicotine|tabac)\b/],
  ["jeux d'argent",/\b(casino|gambling|betting|sportsbook|wager|lottery|pari[s]? sportifs|jeux d'argent)\b/],
  ["armement",/\b(weapon|firearm|ammunition|arms manufacturer|military weapons|armement|armes|munitions)\b/],
  ["porc",/\b(pork|bacon|ham|pork products|porc|charcuterie)\b/],
  ["contenu adulte",/\b(porn|pornography|adult content|escort service|pornographie|contenu adulte)\b/],
  ["stupéfiants",/\b(illicit drugs|drug trafficking|cannabis sales|cocaine|heroin|methamphetamine)\b/],
 ];
 for(const [label,re] of excluded)if(re.test(company)||re.test(duties))out.push(label);
 return out;
}
function city(job:any):string{
 const loc=Array.isArray(job.jobLocation)?job.jobLocation[0]:job.jobLocation;
 const a=loc?.address||{};
 const parts=[value(a.addressLocality),value(a.addressRegion)].filter(Boolean);
 if(value(job.location||job.city))return value(job.location||job.city).slice(0,150);
 if(parts.length)return [...new Set(parts)].join(", ").slice(0,150);
 if(job.jobLocationType==="TELECOMMUTE")return "Télétravail · France";
 return value(a.addressCountry)||"France · localisation à confirmer";
}
function mapJob(job:any){
 const url=value(job.source_url||job["x-apply-url"]||job.url||job.applyUrl||job.applicationUrl);
 const id=value(job.identifier?.value||job.identifier||job["x-job-id"]||job.id||job.jobId||url);
 const title=value(job.title||job.jobTitle);
 const company=value(job.company||job.hiringOrganization?.name||job.companyName||job.hiringOrganization)||"Employeur non communiqué";
 if(!id||!title||!url)return null;
 try{const u=new URL(url);if(u.protocol!=="https:"||!u.hostname.includes("."))return null;}catch{return null;}
 const industry=value(job.industry||job.category||job.occupationalCategory||(Array.isArray(job.jobIndustry)?job.jobIndustry.join(" · "):""));
 const contractLabel=value(job["x-job-type"]||job.employmentType||job.contract_type||job.contractLabel||title.match(/\b(CDI|CDD|stage|alternance|intérim|interim|freelance)\b/i)?.[0]);
 const experience=clean(job["x-experience-level"]||job.experience_level);
 const date=job.datePosted&&!Number.isNaN(Date.parse(job.datePosted))?new Date(job.datePosted).toISOString():null;
 return {
  id:"yubhub-live:"+id.slice(0,150),company,initials:company.slice(0,1).toUpperCase(),title,city:city(job),
  distance:null,contract:/stage|intern|apprenticeship/.test(clean(contractLabel))?"Stage":/cdd|fixed.?term|temporary/.test(clean(contractLabel))?"CDD":/part.?time/.test(clean(contractLabel))?"Temps partiel":"Autre",
  contractLabel:contractLabel||"Contrat à vérifier",salary:value(job["x-salary-range"]||job.salary_range)||"Salaire non communiqué",
  remote:job.jobLocationType==="TELECOMMUTE"||/remote|hybrid/.test(clean(job.work_arrangement||job["x-work-arrangement"])),
  entry:/entry|junior|graduate|intern/.test(experience),activity:industry||"Secteur à vérifier",
  dress:"Non renseignée",description:"Piste externe issue d’un catalogue partenaire. MIZAN ne l’a pas validée selon sa charte. Consultez la fiche complète chez l’employeur pour vérifier l’activité, les missions et les conditions.",
  tasks:[],charterStatus:"unverified",sourceUrl:url,sourceName:"YubHub",sourceUpdatedAt:date,liveSearch:true,externalOnly:true,
 };
}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:corsHeaders});
 if(req.method!=="POST")return json({error:"Méthode non autorisée."},405);
 const ip=req.headers.get("cf-connecting-ip")||req.headers.get("x-forwarded-for")?.split(",")[0]||"unknown";
 const now=Date.now(),recent=(hits.get(ip)||[]).filter(t=>now-t<60000);
 if(recent.length>=4)return json({error:"Limite temporaire atteinte. Réessayez dans une minute."},429);
 recent.push(now);hits.set(ip,recent);
 try{
  const body=await req.json();
  const query=String(body?.query||"").trim().slice(0,80);
  if(query.length<2)return json({jobs:[],total:0,message:"Saisissez au moins 2 caractères."});
  const terms=termsFor(query);
  const page=Math.max(1,Math.min(20,Number(body?.page)||1));
  const responses=await Promise.all(terms.map(async term=>{
   const url=new URL("https://api.yubhub.co/search");
   url.searchParams.set("q",term);url.searchParams.set("country","FR");url.searchParams.set("perPage","30");
   url.searchParams.set("page",String(page));url.searchParams.set("sort","newest");
   try{
    const response=await fetch(url,{headers:{Accept:"application/json"},signal:AbortSignal.timeout(12000)});
    if(!response.ok)return {term,jobs:[],total:0,error:response.status};
    const payload=await response.json(),jobs=getList(payload);
    return {term,jobs,total:Number(payload?.data?.count||payload?.count||payload?.total||payload?.totalCount||payload?.pagination?.total||jobs.length),totalPages:Number(payload?.data?.totalPages||payload?.totalPages||1),error:0};
   }catch{return {term,jobs:[],total:0,error:1};}
  }));
  if(responses.every(x=>x.error))return json({error:"La source YubHub est momentanément indisponible."},502);
  const source=responses.flatMap(x=>x.jobs);
  const rows:any[]=[],seen=new Set<string>(),held={excluded:0,incomplete:0,duplicates:0};
  for(const item of source){
   const row=mapJob(item);
   if(!row){held.incomplete++;continue;}
   if(seen.has(row.id)){held.duplicates++;continue;}
   seen.add(row.id);
   if(hardExclusions(item).length){held.excluded++;continue;}
   rows.push(row);
  }
  return json({
   query,jobs:rows,received:source.length,returned:rows.length,
   totalSourceResults:responses.reduce((sum,x)=>sum+x.total,0),page,perPage:100,hasMore:page<20&&responses.some(x=>x.totalPages>page||x.jobs.length>=30),searches:terms,held,
   source:"YubHub",attribution:"Data by YubHub (https://yubhub.co)",
   notice:"Ces résultats sont des pistes externes non validées par MIZAN. Les annonces restent hébergées par leurs sources. Vérifiez l'activité réelle, les produits/services et les missions avant toute candidature."
  });
 }catch(error){return json({error:error instanceof Error?error.message:"Erreur inattendue."},500);}
});
