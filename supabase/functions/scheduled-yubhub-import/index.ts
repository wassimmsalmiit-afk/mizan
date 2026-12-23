import { createClient } from "npm:@supabase/supabase-js@2";
const corsHeaders = {"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS"};
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...corsHeaders,"Content-Type":"application/json"}});
function reviewFlags(job: any): string[] {
  const clean = (value: unknown) => String(value || "")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const companyAndSector = clean([
    job.companyName || job.company || job.hiringOrganization?.name,
    ...(Array.isArray(job.jobIndustry) ? job.jobIndustry : []),
    job.industry,
    job.occupationalCategory,
    job.category,
  ].filter(Boolean).join(" "));
  const allText = clean([
    job.jobTitle, job.title, job.jobExcerpt, job.jobDescription,
    job.skills, job.description,
  ].filter(Boolean).join(" "));

  const flags: string[] = [];
  const companyKey = clean(job.company || job.companyName || job.hiringOrganization?.name);
  const titleKey = clean(job.title || job.jobTitle);
  const employerAndTitle = clean([companyKey, titleKey, ...(Array.isArray(job.jobIndustry) ? job.jobIndustry : []), job.industry, job.occupationalCategory, job.category].filter(Boolean).join(" "));
  if (/\b(paypal|barclays|hsbc|jpmorgan|deutsche bank|santander|bnp paribas|societe generale|credit agricole|natwest|lloyds|citigroup|bank of america|wells fargo|la banque postale|caisse d epargne|banque populaire|credit mutuel|lcl|boursobank|fortuneo|bforbank|monabanq|hello bank)\b/.test(employerAndTitle)) flags.push("BLOCAGE CHARTE — banque ou PayPal exclu");
  if (/\b(music|musical|musician|musicologist|record label|recording artist|music publishing|music publisher|recording studio|songwriter|sound engineer|music producer|music researcher|music research)\b/.test(employerAndTitle)) flags.push("BLOCAGE CHARTE — secteur ou métier lié à la musique");
  const isEmployerPageTitle = companyKey && titleKey.includes(companyKey)
    && /\b(benefits|about us|company overview|life at|careers page|our culture)\b/.test(titleKey)
    && !/\b(specialist|manager|analyst|officer|director|assistant|lead|coordinator|partner|advisor|consultant|engineer)\b/.test(titleKey);
  if (isEmployerPageTitle) flags.push("Titre à vérifier — page de présentation employeur, pas un intitulé de poste clair");
  const explicitBankOrRiba = /\b(bank|banking|banque|riba)\b|interest[ -]based|interest[ -]bearing|conventional banking|conventional finance|pret[s]? a interet[s]?|credit[s]? a interet[s]?|consumer lending|mortgage lending|loan provider|\blender\b/;
  const knownConventionalBanks = /\b(barclays|hsbc|jpmorgan|deutsche bank|santander|bnpparibas|bnp paribas|societe generale|credit agricole|natwest|lloyds|citigroup|bank of america|wells fargo)\b/;
  const explicitRibaInDuties = /interest[ -]based|interest[ -]bearing|conventional banking|conventional finance|pret[s]? a interet[s]?|credit[s]? a interet[s]?|consumer lending|mortgage lending|loan provider|\blender\b/;
  if (explicitBankOrRiba.test(companyAndSector) || knownConventionalBanks.test(companyAndSector) || explicitRibaInDuties.test(allText)) {
    flags.push("BLOCAGE CHARTE — banque conventionnelle, prêt/crédit à intérêts ou riba détecté");
  }
  const hardChecks: Array<[string, RegExp]> = [
    ["alcool", /\b(alcohol|beer|wine|spirits|brewery|distillery|winery|diageo|pernod ricard|heineken|carlsberg|ab inbev|bacardi|brown forman|constellation brands|campari|castel|moet hennessy)\b|\b(alcool|biere|vin|spiritueux)\b/],
    ["tabac / nicotine", /\b(tobacco|cigarette|vape|vaping|nicotine)\b|\b(tabac|vapoteuse)\b/],
    ["jeux d'argent", /\b(igaming|casino|gambling|betting|sportsbook|wager|lottery)\b|online gambling|online casino|gambling domain|pari[s]? sportifs|jeux d'argent/],
    ["armement", /\b(weapon|firearm|ammunition|arms manufacturer|military weapons)\b|\b(armement|armes|munitions)\b/],
    ["porc", /\b(pork|bacon|ham|pork products)\b|\b(porc)\b/],
    ["contenu adulte", /\b(porn|pornography|adult content|escort service)\b|\b(pornographie|contenu adulte)\b/],
  ];
  for (const [label, pattern] of hardChecks) {
    if (pattern.test(companyAndSector) || pattern.test(allText)) {
      flags.push("BLOCAGE CHARTE — activité exclue détectée : " + label);
    }
  }

  const checks: Array<[string, RegExp]> = [
    ["Finance / fintech à examiner", /\b(finance|financial|fintech|credit|assurance|bank|banking|loan|lending|investment|crypto|cryptocurrency|payment processor|payments)\b|\b(visa|mastercard|paypal|stripe|mollie|airwallex|tide|bunq|gocardless|wise|revolut|klarna|adyen|worldpay|american express)\b/],
    ["Alcool à examiner", /\b(alcohol|beer|wine|spirits|brewery|distillery|winery|diageo|pernod ricard|heineken|carlsberg|ab inbev|bacardi|brown forman|constellation brands|campari|castel|moet hennessy|alcool|biere|vin|spiritueux)\b/],
    ["Tabac / vapotage à examiner", /\b(tobacco|cigarette|vape|vaping|nicotine|tabac|vapoteuse)\b/],
    ["Jeux d'argent à examiner", /\b(casino|gambling|betting|sportsbook|wager|pari|paris sportifs|jeux d'argent)\b/],
    ["Armement / défense à examiner", /\b(weapon|firearm|ammunition|arms manufacturer|military weapons|defen[cs]e|armement|armes|munitions)\b/],
    ["Porc à examiner", /\b(pork|bacon|ham|pork products|porc|charcuterie)\b/],
    ["Contenu adulte à examiner", /\b(porn|pornography|adult content|escort service|pornographie|contenu adulte)\b/],
  ];
  const companyAndTitle = clean([
    job.jobTitle, job.title,
    job.companyName || job.company || job.hiringOrganization?.name,
    ...(Array.isArray(job.jobIndustry) ? job.jobIndustry : []),
    job.industry, job.occupationalCategory, job.category,
  ].filter(Boolean).join(" "));
  for (const [label, pattern] of checks) {
    const haystack = label.startsWith("Finance")
      ? clean([job.jobTitle, job.title, job.companyName || job.company || job.hiringOrganization?.name].filter(Boolean).join(" "))
      : label.startsWith("Armement")
        ? companyAndTitle
        : companyAndSector + " " + allText;
    if (pattern.test(haystack) && !flags.includes(label)) flags.push(label);
  }
  return flags;
}

function textValue(value: unknown): string {
  if (Array.isArray(value)) return value.map(textValue).filter(Boolean).join(" · ");
  if (value == null) return "";
  if (typeof value === "object") return "";
  return String(value).trim();
}

function contractType(label: string): string {
  const value = label.toLowerCase();
  if (/apprenticeship|apprentice|apprentissage|alternance|alternating|work.?study/.test(value)) return "Alternance";
  if (/internship|intern|stage/.test(value)) return "Stage";
  if (/part.?time|temps partiel/.test(value)) return "Temps partiel";
  if (/fixed.?term|temporary|cdd/.test(value)) return "CDD";
  if (/freelance|self.?employed|contractor/.test(value)) return "Freelance";
  // "FULL_TIME" is a work schedule, not proof of a permanent CDI.
  return "Autre";
}

function cityLabel(job: any): string {
  const rawLocation = textValue(job.location || job.city);
  if (rawLocation) return rawLocation.slice(0, 160);
  const location = Array.isArray(job.jobLocation) ? job.jobLocation[0] : job.jobLocation;
  const address = location?.address || {};
  const locality = textValue(address.addressLocality);
  const region = textValue(address.addressRegion);
  const country = textValue(address.addressCountry);
  const parts = [locality, region].filter(Boolean);
  if (parts.length) return [...new Set(parts)].join(", ").slice(0, 160);
  if (job.jobLocationType === "TELECOMMUTE" || textValue(job.work_arrangement).toLowerCase() === "remote") return "Télétravail · France";
  return country ? country.slice(0, 160) : "France · localisation à confirmer";
}

function mapJob(job: any) {
  const identifier = job.identifier?.value || job.identifier || job["x-job-id"] || job.id || job.jobId;
  const title = textValue(job.title);
  const company = textValue(job.company || job.hiringOrganization?.name || job.hiringOrganization || job.companyName);
  const applicationUrl = textValue(job.source_url || job["x-apply-url"] || job.url || job.applyUrl || job.applicationUrl);
  if (!identifier || !title || !company || !applicationUrl) return null;

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(applicationUrl);
    if (parsedUrl.protocol !== "https:") return null;
  } catch {
    return null;
  }

  const contractMatch = title.match(/\b(CDI|CDD|stage|alternance|intérim|interim|freelance)\b/i);
  const contractLabel = textValue(job["x-job-type"] || job.employmentType || job.contract_type || job.contractLabel || contractMatch?.[0] || "");
  const industry = textValue(job.industry);
  const category = textValue(job.category || job.occupationalCategory);
  const datePosted = job.datePosted && !Number.isNaN(Date.parse(job.datePosted))
    ? new Date(job.datePosted).toISOString()
    : null;
  const remote = job.jobLocationType === "TELECOMMUTE" ||
    ["remote", "hybrid"].includes(textValue(job.work_arrangement || job["x-work-arrangement"]).toLowerCase());
  const experience = textValue(job["x-experience-level"] || job.experience_level).toLowerCase();
  const salary = textValue(job["x-salary-range"] || job.salary_range) || "Non communiqué";

  return {
    employer_id: null,
    company_name: company.slice(0, 240),
    title: title.slice(0, 240),
    // The YubHub CC BY 4.0 licence covers its data, not the employer's original advert text.
    // Keep only our own notice and send candidates/moderators to the employer's source page.
    description: "Annonce externe importée. Données par YubHub (https://yubhub.co). Consultez la fiche de l’employeur pour le descriptif complet des missions.",
    city: cityLabel(job),
    contract_type: contractType([contractLabel, title].filter(Boolean).join(" ")),
    contract_label: (contractLabel || "Non renseigné").slice(0, 120),
    salary_text: salary.slice(0, 120),
    activity_sector: (industry || category || "Activité à examiner").slice(0, 160),
    remote_possible: remote,
    entry_level: /entry|junior|graduate|intern/.test(experience),
    dress_code_policy: "",
    dress_code_status: "not_provided",
    status: "pending",
    source_type: "partner",
    source_name: "YubHub",
    source_id: "yubhub:" + String(identifier).slice(0, 180),
    source_url: parsedUrl.toString(),
    source_updated_at: datePosted,
    company_activity: industry || category || "",
    products_services: "",
    mission_details: "À examiner sur la fiche de poste publiée par l’employeur.",
    moderation_flags: [
      ...reviewFlags({ ...job, title, company, industry, category }),
      ...(!industry && !category ? ["Secteur d'activité non renseigné : vérification nécessaire"] : []),
    ],
    charter_status: "pending_review",
  };
}



const everyHourFrance=/\b(france|paris|lyon|marseille|toulouse|nice|nantes|strasbourg|montpellier|bordeaux|lille|rennes|reims|toulon|grenoble|dijon|angers|avignon|rouen|caen|amiens|limoges|poitiers|orleans|versailles|nanterre|creteil|saint denis|aix en provence|clermont ferrand|metz|nancy|perpignan|besancon|le havre|cannes|antibes|annecy|chambery|valence|pau|bayonne|la rochelle|lorient|quimper|saint etienne|mulhouse|colmar|ile de france|idf|hauts de france|normandie|bretagne|grand est|occitanie|nouvelle aquitaine|pays de la loire|provence)\b/i;
const everyHourBlock=/\b(carrefour|auchan|lidl|aldi|e leclerc|leclerc|intermarche|monoprix|franprix|super u|u express|netto|cora|casino supermarche|grocery store|supermarket|hypermarket|supermarche|grande distribution)\b/i;
async function importJobsEveryHour(cycleSlot:number){
 // Jobs Every Hour demande au maximum une lecture par flux et par heure. Le cron tourne toutes les 3 minutes : 20 créneaux = 1 heure.
 if(cycleSlot%20!==0)return {checked:false,skipped:"limite horaire respectée",received:0,inserted:0};
 const feeds=["locations/europe","categories/science-healthcare","categories/engineering","categories/retail-hospitality","categories/operations-administration","categories/skilled-trades","categories/internships-first-jobs","categories/logistics-warehouse-transport","categories/software-development","categories/cloud-devops-it"];
 const responses=await Promise.all(feeds.map(async slug=>{
  try{const r=await fetch("https://jobseveryhour.com/api/v1/"+slug+".json",{headers:{Accept:"application/json","User-Agent":"MIZAN-JobBoard/1.0 (commercial API integration; source attribution enabled)"},signal:AbortSignal.timeout(9000)});if(!r.ok)return {slug,jobs:[],status:r.status};const p=await r.json();return {slug,jobs:Array.isArray(p.jobs)?p.jobs:[],status:r.status,total:Number(p.total||0)}}
  catch(e){return {slug,jobs:[],status:0,error:e instanceof Error?e.message:String(e)}}
 }));
 const byId=new Map<string,any>();
 for(const feed of responses)for(const j of feed.jobs){
  const id=String(j.id||"").trim(),title=textValue(j.title),company=textValue(j.company),loc=textValue(j.location),category=textValue(j.category);
  if(!id||!title||!company||!loc)continue;
  const remote=Boolean(j.remote);
  const isFrance=everyHourFrance.test(loc)||(remote&&/\b(europe|eu|emea|france|worldwide)\b/i.test(loc));
  if(!isFrance)continue;
  const companyTitle=company+" "+title+" "+category;
  const hard=reviewFlags({title,jobTitle:title,company,companyName:company,industry:category,jobIndustry:[category],category});
  if(everyHourBlock.test(companyTitle))hard.push("BLOCAGE CHARTE — grande distribution / supermarché exclu");
  const url=String(j.url||"");
  let safeUrl="";try{const u=new URL(url);if(u.protocol==="https:"&&u.hostname==="jobseveryhour.com")safeUrl=u.href}catch{}
  if(!safeUrl)continue;
  const posted=j.posted_at||j.posted||null;
  const row={
   employer_id:null,company_name:company.slice(0,240),title:title.slice(0,240),
   description:"Annonce référencée par Jobs Every Hour. Données et lien de l’annonce : https://jobseveryhour.com. Consultez la fiche source pour le descriptif complet et les modalités de candidature.",
   city:loc.slice(0,180),contract_type:/intern|internship|stage/i.test(title)?"Stage":/apprent|altern/i.test(title)?"Alternance":"Autre",
   contract_label:"Non renseigné",salary_text:textValue(j.salary).slice(0,120)||"Non communiqué",activity_sector:category.slice(0,160)||"À examiner",
   remote_possible:remote,entry_level:/intern|junior|apprent|altern|graduate|entry.level/i.test(title),
   dress_code_policy:"",dress_code_status:"not_provided",status:"pending",source_type:"partner",source_name:"Jobs Every Hour",
   source_id:"jobseveryhour:"+id,source_url:safeUrl,source_updated_at:posted&&!Number.isNaN(new Date(posted).getTime())?new Date(posted).toISOString():null,
   company_activity:category,products_services:"",mission_details:"Consultez l’annonce source pour les missions.",
   moderation_flags:hard,charter_status:"pending_review"
  };
  byId.set(id,row);
 }
 const rows=[...byId.values()];
 let inserted:any[]=[];
 for(let i=0;i<rows.length;i+=100){
  const {data,error}=await supabaseAdmin.from("jobs").upsert(rows.slice(i,i+100),{onConflict:"source_type,source_id",ignoreDuplicates:true}).select("id");
  if(error)return {checked:true,received:rows.length,inserted:0,error:error.message,feeds:responses.map(x=>({feed:x.slug,status:x.status,total:x.total||0,received:x.jobs.length}))};
  inserted.push(...(data||[]));
 }
 let approved=0,rejected=0;
 if(inserted.length)for(let i=0;i<2;i++){
  const {data,error}=await supabaseAdmin.rpc("review_mizan_imported_jobs_batch",{p_source_name:"Jobs Every Hour",p_limit:100});
  if(error)return {checked:true,received:rows.length,inserted:inserted.length,approved,rejected,error:error.message};
  approved+=Number(data?.approved||0);rejected+=Number(data?.rejected||0);if(!Number(data?.approved||0)&&!Number(data?.rejected||0))break;
 }
 return {checked:true,received:rows.length,inserted:inserted.length,approved,rejected,feeds:responses.map(x=>({feed:x.slug,status:x.status,total:x.total||0,received:x.jobs.length}))};
}

const supabaseAdmin=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}});
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:corsHeaders});
 if(req.method!=="POST")return json({error:"Méthode non autorisée."},405);
 try{
  const payload=await req.json();
  const token=String(payload?.token||"");
  const {data:authorized,error:authorizationError}=await supabaseAdmin.rpc("validate_mizan_import_token",{p_token:token});
  if(authorizationError||authorized!==true)return json({error:"Accès refusé."},401);
  const cycleSlot = Math.floor(Date.now() / (3 * 60 * 1000));
   const page = cycleSlot % 11 + 1;
   const globalRemote = cycleSlot % 2 === 1;
   const allTerms = ["technicien informatique","technicien support informatique","technicien helpdesk","technicien de proximite","support utilisateurs","technicien support N1","technicien support N2","administrateur systemes","administrateur reseaux","developpeur","developpeur web","developpeur logiciel","ingenieur logiciel","data analyst","data engineer","data scientist","cybersecurite","cloud engineer","devops","chef de projet informatique","assistant administratif","assistant de direction","secretaire","gestionnaire administratif","gestionnaire paie","ressources humaines","recruteur","comptable","controleur de gestion","juriste","acheteur","assistant commercial","commercial","business developer","charge de clientele","conseiller client","service client","customer service","agent logistique","logistique","manutentionnaire","preparateur de commandes","cariste","magasinier","chauffeur livreur","chauffeur poids lourd","transport","supply chain","responsable entrepot","technicien maintenance","agent de maintenance","electricien","plombier","mecanicien","ouvrier du batiment","conducteur de travaux","peintre en batiment","agent de proprete","femme de menage","aide menagere","nettoyage bureaux","agent de nettoyage","agent entretien","facility manager","gardien","agent accueil","receptionniste","hotellerie","restauration","cuisinier","commis cuisine","serveur","employe polyvalent","vendeur","conseiller vente","responsable magasin","retail","commerce","marketing","communication","community manager","graphiste","designer","redacteur","traducteur","infirmier","aide soignant","auxiliaire de vie","aide a domicile","educateur","travailleur social","assistant social","psychologue","pharmacien","medical","sante","stage","stage informatique","stage comptabilite","stage marketing","stage ressources humaines","stage logistique","stage ingenieur","stage communication","stage commerce","stage data","alternance","alternance informatique","alternance comptabilite","alternance ressources humaines","alternance maintenance","alternance commerce","alternance marketing","alternance logistique","apprentissage","apprenticeship","internship","graduate","emploi etudiant","job etudiant","temps partiel","interim","cdi","cdd","freelance","remote france","teletravail france","agent production","operateur production","qualite","technicien laboratoire","ingenieur production","technicien bureau etudes","dessinateur projeteur","architecte","urbaniste","paysagiste","agriculture","ouvrier agricole","formateur","enseignant","professeur","assistant pedagogique","conseiller formation","gestionnaire formation","responsable exploitation","coordinateur","chef equipe","manager","directeur operations","analyste","consultant","auditeur","expert comptable","assistant juridique","gestionnaire contrats","agent d'entretien","technicien de surface","nettoyage locaux","employe de menage","jardinier","ouvrier espaces verts","agent espaces verts","electricien batiment","chauffagiste","menuisier","plaquiste","macon","ouvrier batiment","manoeuvre chantier","chef de chantier","monteur de meubles","monteur assembleur","livreur","agent de tri","agent de production","ouvrier agroalimentaire","commis de cuisine","boulanger","patissier","garde d'enfants","assistant maternel","agent immobilier","gestionnaire locatif","technicien telecom","installateur fibre","technicien reseaux","apprentissage electricien","stage administratif","aide menagere a domicile","nettoyage industriel","agent nettoyage","jardinier paysagiste","ouvrier paysagiste","espaces verts","agent technique polyvalent","agent polyvalent collectivite","technicien informatique proximite","technicien help desk","support informatique","assistant informatique","installateur electrique","monteur electricien","electricien tertiaire","plombier chauffagiste","technicien climatisation","frigoriste","technicien froid","agent maintenance batiment","gardien immeuble","concierge","demenageur","aide demenageur","poseur cuisine","poseur menuiserie","ouvrier polyvalent","agent quai","chauffeur vl","livreur colis","technicien fibre optique","technicien systeme reseau","technicien poste de travail","support microsoft 365","technicien exploitation","secretaire medicale","assistant medical","agent hospitalier","brancardier","garde enfant","animateur","agent de service","agent de maintenance des batiments","agent d'entretien des locaux","agent de nettoyage industriel","technicien de maintenance industrielle","technicien maintenance informatique","technicien support utilisateurs","technicien helpdesk informatique","agent logistique polyvalent","preparateur de commandes caces","magasinier cariste","chauffeur livreur vl","monteur assembleur mobilier","monteur installateur mobilier","poseur de sols","peintre decorateur","couvreur","etancheur","serrurier","vitrier","menuisier poseur","technicien ascensoriste","agent de maintenance multitechnique","agent de maintenance immobiliere","assistant de vie","aide a domicile personnes agees","auxiliaire de vie sociale","agent accueil administratif","assistant de gestion","gestionnaire de dossiers","agent administratif polyvalent","agent de facturation","assistant comptable","gestionnaire de paie junior","assistant ressources humaines","charge de recrutement","technicien laboratoire medical","preparateur pharmacie","secretaire administratif","assistant de planification","coordinateur logistique","agent de production agroalimentaire","operateur de conditionnement","conducteur de ligne","technicien qualite","controleur qualite","technicien methodes","dessinateur industriel","technicien electrotechnique","technicien reseaux telecom","installateur reseaux telecom","technicien courant faible","installateur alarme","technicien videosurveillance","agent de securite incendie","agent de prevention","agent espaces verts mairie","jardinier entretien espaces verts","ouvrier agricole saisonnier","agent de collecte","ripeur","agent de dechetterie","agent de tri colis","facteur","conducteur bus","chauffeur poids lourd regional","chauffeur spl","agent de restauration collective","plongeur restauration collective","cuisinier collectivite","commis cuisine halal","boulanger artisanal","vendeur boulangerie","employe pressing","retoucheur textile","couturier","cordonnier","reparateur electromenager","technicien sav","technicien itinerant","installateur domotique","monteur cableur","cableur electrique","electricien maintenance","plombier sanitaire","chauffagiste maintenance","agent immobilier location","gestionnaire copropriete","assistant syndic","gardien d'immeuble","employe immeuble","responsable de site","agent de residence","agent de nettoyage hotel","femme de chambre","valet de chambre"]
  const batchSize = 3;
  const batchCount = Math.ceil(allTerms.length / batchSize);
  const batchIndex = cycleSlot % batchCount;
  const terms = allTerms.slice(batchIndex * batchSize, (batchIndex + 1) * batchSize);
  const resultsPage = Math.floor(cycleSlot / batchCount) % 5 + 1;
  const results: any[] = [];
  for (let offset = 0; offset < terms.length; offset++) {
    const term = terms[offset];
    const url = new URL("https://api.yubhub.co/search");
    url.searchParams.set("q", term);
    if (globalRemote) url.searchParams.set("arrangement", "remote");
     else url.searchParams.set("country", "FR");
    url.searchParams.set("perPage", "100");
    url.searchParams.set("page", String(resultsPage));
    url.searchParams.set("sort", "newest");
    try {
      const response = await fetch(url, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(5000) });
      if (!response.ok) results.push({ term, status: response.status, jobs: [] });
      else {
        const responsePayload = await response.json();
        const rawList = Array.isArray(responsePayload?.jobs) ? responsePayload.jobs
          : Array.isArray(responsePayload?.data?.jobs) ? responsePayload.data.jobs
          : Array.isArray(responsePayload?.results) ? responsePayload.results
          : Array.isArray(responsePayload?.data) ? responsePayload.data
          : Array.isArray(responsePayload?.items) ? responsePayload.items : [];
        const list = globalRemote ? rawList.filter((job: any) => {
          const location = [job.location,job.city,job.jobGeo,job.jobLocation,job.country,job.countryName,job.region,job.countryCode].map(textValue).filter(Boolean).join(" ");
          return /\b(europe|worldwide|global|emea|european union|france|fr|eu|anywhere)\b/i.test(location);
        }) : rawList;
        results.push({ term, status: response.status, jobs: list });
      }
    } catch (error) {
      results.push({ term, status: 0, jobs: [], error: error instanceof Error ? error.message : "Erreur réseau" });
    }
    // YubHub limits /search to 30 requests/minute/IP: keep this importer below that ceiling.
    if (offset + 1 < terms.length) await new Promise(resolve => setTimeout(resolve, 2100));
  }

  const jobsEveryHour = await importJobsEveryHour(cycleSlot);
  const all = results.flatMap(result => result.jobs);
  const unique = new Map<string, any>();
  for (const job of all) {
    const key = String(job.identifier?.value || job.identifier || job["x-job-id"] || job.id || job.jobId || job.url || job["x-apply-url"] || "");
    if (key) unique.set(key, job);
  }
  const sourceJobs = [...unique.values()];
  if (!sourceJobs.length) {
    const statuses = results.map(r => ({ term: r.term, status: r.status, error: r.error || null }));
    const failures = results.filter(r => r.status !== 200);
    if (failures.length === results.length) {
      return json({ error: "Toutes les recherches YubHub ont échoué.", statuses }, 502);
    }
    return json({
      source: "YubHub", page, resultsPage, globalRemote, queries: terms.length, jobsEveryHour,
      received: 0, unique: 0, prepared: 0, inserted: 0,
      termCounts: results.map(r => ({ term: r.term, count: r.jobs.length, status: r.status })),
      partialFailures: failures.map(r => ({ term: r.term, status: r.status, error: r.error || null })),
      message: "Recherche réussie : aucun résultat pour ce lot de mots-clés. La rotation continue automatiquement au prochain passage."
    });
  }

  const rows = sourceJobs.map(mapJob).filter(Boolean);
  if (!rows.length) return json({ source: "YubHub", received: sourceJobs.length, prepared: 0, inserted: 0, termCounts: results.map(r => ({ term: r.term, count: r.jobs.length, status: r.status })), sampleKeys: Object.keys(sourceJobs[0] || {}), message: "Aucune annonce exploitable après normalisation." });

  // Source-ID uniqueness is enforced by the database upsert; avoid scanning every imported row.
  const dedupedRows = rows;

  let inserted: any[] = [];
  if (dedupedRows.length) {
    const { data, error } = await supabaseAdmin.from("jobs")
      .upsert(dedupedRows, { onConflict: "source_type,source_id", ignoreDuplicates: true }).select("id");
    if (error) return json({ error: "Échec de l'enregistrement des annonces YubHub.", detail: error.message }, 500);
    inserted = data || [];
  }

  let autoApproved=0,rejected=0,pendingReview:number|null=null;
  if((inserted||[]).length){
    for(let i=0;i<2;i++){
      const {data:reviewResult,error:reviewError}=await supabaseAdmin.rpc("review_mizan_imported_jobs_batch",{p_source_name:"YubHub",p_limit:100});
      if(reviewError)return json({error:"Import effectué, mais la prévalidation YubHub a échoué.",detail:reviewError.message},500);
      const a=Number(reviewResult?.approved||0),r=Number(reviewResult?.rejected||0);
      autoApproved+=a;rejected+=r;
      if(a+r===0)break;
    }
    const {count:pending,error:pendingError}=await supabaseAdmin.from("jobs").select("id",{count:"exact",head:true}).eq("source_name","YubHub").eq("status","pending");
    if(pendingError)return json({error:"Comptage des annonces YubHub en attente impossible",detail:pendingError.message},500);
    pendingReview=pending||0;
  }

  return json({
    source: "YubHub",
    jobsEveryHour,
    queries: terms.length,
    page,
    termCounts: results.map(r => ({ term: r.term, count: r.jobs.length, status: r.status })),
    received: all.length,
    unique: sourceJobs.length,
    prepared: dedupedRows.length,
    inserted: inserted?.length || 0,
    autoApproved,
    rejected,
    pendingReview,
    partialFailures: results.filter(r => r.status !== 200).map(r => ({ term: r.term, status: r.status, error: r.error || null })),
    attribution: "Data by YubHub (https://yubhub.co)",
    message: "Recherche élargie par mots-clés. Les offres sans signal sont prévalidées, les activités exclues bloquées et les cas ambigus mis en attente. La description complète doit être vérifiée chez l'employeur."
  });
 }catch(error){return json({error:error instanceof Error?error.message:"Erreur inattendue."},500);}
});
