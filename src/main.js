import './style.css';
import './brand.css';
import mizanMark from './assets/mizan-mark.svg';
import { supabase } from './lib/supabase.js';
import romeIndex from './rome-index.json';

const seed = [];
const ACTIVITY_OPTIONS=['Finance conventionnelle à intérêt','Banque conventionnelle','Prêts / crédits à intérêts','Alcool','Tabac','Jeux d’argent et paris','Armement','Divertissement pour adultes','Porc et produits dérivés'];
const BLOCKED_ACTIVITY_TERMS=['finance conventionnelle à intérêt','banque conventionnelle','finance','financial','fintech','mufg','banque','bank','banking','paypal','riba','prêt à intérêt','prêts à intérêt','crédit à intérêt','crédits à intérêt','interest-based','interest-bearing','conventional banking','conventional finance','alcool','tabac','jeux d’argent','jeux d\'argent','paris sportifs','casino','armement','armes','divertissement pour adultes','pornographie','contenu adulte','porc et produits dérivés','supermarché','supermarches','supermarket','supermarkets','hypermarché','hypermarket','grocery store','superstore','grande distribution'];
const normalizeActivity=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const isBlockedActivity=s=>BLOCKED_ACTIVITY_TERMS.some(term=>normalizeActivity(s).includes(normalizeActivity(term)));
const serviceIcon='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.7 6.3a5 5 0 0 0-6.4 6.4L3.5 17.5a2.1 2.1 0 0 0 3 3l4.8-4.8a5 5 0 0 0 6.4-6.4l-3 3-3.5-3.5 3.5-3.5Z"/><path d="m14.7 6.3 2.9-2.9a5 5 0 0 1 0 7.1"/></svg>';
const serviceCategories=['Déménagement','Ménage','Bricolage','Montage de meubles','Jardinage','Livraison','Informatique','Transport','Électricité','Plomberie','Peinture & rénovation','Maçonnerie & chantier','Menuiserie','Carrelage','Chauffage & climatisation','Nettoyage professionnel','Débarras','Autre'];
const jobIsBlocked=j=>{const company=normalizeActivity(j.company||j.company_name||''),title=normalizeActivity(j.title||''),context=normalizeActivity([j.title,j.company,j.company_name,j.activity,j.activity_sector,j.company_activity,j.products_services].join(' ')),source=normalizeActivity(j.sourceUrl||j.source_url||'');if(/(^|[^a-z0-9])paypal([^a-z0-9]|$)/.test(company+' '+title))return true;const chains=/(^|[^a-z0-9])(carrefour|auchan|lidl|aldi|e[.]?leclerc|leclerc|intermarche|monoprix|franprix|super u|u express|netto|cora)([^a-z0-9]|$)/;const mousquetaires=/(^|[^a-z0-9])groupement (les )?mousquetaires([^a-z0-9]|$)/.test(company)&&(/(intermarche|netto)/.test(source)||/\\b(intermarche|netto|caissier|hote de caisse|employe rayon|rayon|boucher|charcutier|epicerie|drive|libre service|vendeur boucherie|responsable liquides)\\b/.test(title)||/food and beverages|supermarkets/.test(normalizeActivity(j.activity_sector||'')));const musicRole=/(^|[^a-z0-9])(music|musique|musicien(ne)?|chanteur(se)?|disc jockey|dj|dj set|instrument de musique|professeur de (piano|guitare|batterie|chant|violon|saxophone)|music teacher|music instructor|music producer|music director|music production|music publishing|sound engineer|audio engineer|composer|songwriter|singer|recording studio|record label|orchestre musical|production musicale|production de concerts|concerts solidaires|promoteur de concerts|tour manager|concertiste|percussionniste|pianiste|guitariste|violoniste|violoncelliste)([^a-z0-9]|$)/;const musicCompany=/(^|[^a-z0-9])(allegro musique|anacours musique|spotify|deezer|universal music|warner music|sony music|music hall|believe music|sacem|live ?nation|bmg|warner chappell)([^a-z0-9]|$)/;const details=normalizeActivity([j.description,j.missionDetails,j.mission_details].join(' '));const explicitMusicActivity=/(travail en equipe avec la musique|avec de la musique pendant le travail|musique d ambiance|musique de fond|animation musicale|activites musicales|atelier musical|cours de musique|enseignement de musique|musique diffusee|diffusion de musique|musique live)/.test(details);const hardHaram=/(porcin|porcine|pork|porc|charcuterie|viticole|vigneron|viticulture|vinicole|maitre de chai|oenotourisme|brasseur|barman|barmaid|bartender|serveur.*bar|bar.*serveur|bar brasserie)/.test(context)||/(production porcine|elevage porcin|production de vin|vinification|distillation de cognac|fabrication de nos bieres|fabrication de biere|production de biere|brasserie de biere)/.test(details)||/(brasserie de sutter|kanterbrau|grimbergen|telebar|heineken|carlsberg|pernod ricard|diageo|moet hennessy)/.test(company);const uncertainAlcoholBusiness=/(^|[^a-z0-9])(bar|brasserie|cafe brasserie)([^a-z0-9]|$)/.test(company);return isBlockedActivity(context)||chains.test(company)||mousquetaires||musicRole.test(context)||musicCompany.test(company)||explicitMusicActivity||hardHaram||uncertainAlcoholBusiness;};
const state={page:'jobs',query:'',authMode:'signin',selectedRadarCity:'',excludedActivities:JSON.parse(localStorage.getItem('mizan-excluded-activities')||'[]'),remote:false,entry:false,dress:false,contract:'Tous les contrats',radius:20,searchLocation:'',sector:'Tous les secteurs',saved:new Set(JSON.parse(localStorage.getItem('mizan-saved')||'[]')),applied:new Set(JSON.parse(localStorage.getItem('mizan-applied')||'[]')),jobs:seed,databaseUnavailable:false,jobSearchOffset:0,jobSearchHasMore:false,loadingMoreJobs:false,quickSearchBusy:false,paidSearchActive:false,liveSearchJobs:[],liveSearchBusy:false,liveSearchPage:1,liveSearchHasMore:false,user:null,isModerator:false,importBusy:false,importYubhubBusy:false,importYubhubSearchBusy:false,importCspBusy:false,serviceListings:[],serviceLoading:false,serviceEditingId:'',serviceCategory:'Tous les services',businessResults:[],businessSelected:'',businessSaved:new Set(JSON.parse(localStorage.getItem('mizan-business-saved')||'[]')),businessChecks:JSON.parse(localStorage.getItem('mizan-business-checks')||'{}'),businessCalc:JSON.parse(localStorage.getItem('mizan-business-calc')||'{"fixed":"","price":"","variable":""}'),businessCalcResult:null,mapLocation:'Paris',homeCoords:null,streetMap:null,radarZoom:1,radarPanX:0,radarPanY:0,cvPdfText:'',cvGenerated:localStorage.getItem('mizan-cv-generated')==='1',cvMode:'create',aiTargetJobId:'',aiTargetJobTitle:'',aiJobDescription:'',aiCoverLetter:'',aiBusy:false,aiProgress:'',pendingAiApplicationJobId:'',subscription:null,campaignSelected:new Set(JSON.parse(localStorage.getItem('mizan-campaign-selected')||'[]')),campaignConsent:false,campaignResult:(()=>{try{return JSON.parse(localStorage.getItem('mizan-campaign-result')||'null')}catch{return null}})(),trackedApplications:(()=>{try{const saved=JSON.parse(localStorage.getItem('mizan-application-tracker')||'[]');const campaign=JSON.parse(localStorage.getItem('mizan-campaign-result')||'null');for(const x of (campaign?.prepared||[])){if(!saved.some(v=>String(v.jobId)===String(x.id)))saved.push({jobId:String(x.id),title:x.title,company:x.company,city:'',url:x.applyUrl,status:x.status||'ready',createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()})}return saved}catch{return []}})(),campaignBusy:false,campaignProgress:'',myApplications:[],premiumKit:null,premiumKitJobId:'',findWorkQuery:'',findWorkCity:'',findWorkMatches:[],findWorkSelected:new Set(),findWorkPrepared:[],findWorkBusy:false,findWorkPrepareBusy:false,interviewRole:localStorage.getItem('mizan-interview-role')||'',interviewDescription:localStorage.getItem('mizan-interview-description')||'',interviewHistory:[],interviewPastQuestions:[],interviewSessionSeed:0,interviewFinalReport:null,interviewQuestion:'',interviewFeedback:null,interviewBusy:false,interviewProgress:'',interviewFinished:false,interviewVoiceListening:false,interviewVoiceTranscript:'',interviewVoiceSupported:typeof window!=='undefined'&&('speechSynthesis' in window),businessFilters:{budget:'under100',time:'few',interest:'services',city:'Bobigny',skill:'organisation'},pendingJobs:[],authBusy:false,modal:'',detail:0,map:false,profile:JSON.parse(localStorage.getItem('mizan-profile')||'null')||{name:'Votre prénom',city:'Paris',email:'',headline:'À la recherche de nouvelles opportunités'},cv:JSON.parse(localStorage.getItem('mizan-cv')||'null')||{name:'Votre prénom NOM',role:'Assistant administratif',city:'Île-de-France',email:'',phone:'',summary:'Personne organisée et motivée, je souhaite mettre mes compétences au service d’une équipe dynamique.',experience:'Présentez ici vos expériences, missions et réalisations.',education:'Votre formation et vos diplômes',skills:'Organisation · Relation client · Bureautique'}};
state.cvBase=JSON.parse(localStorage.getItem('mizan-cv-base')||'null')||{...state.cv};
state.cvVersions=JSON.parse(localStorage.getItem('mizan-cv-versions')||'{}')||{};
state.cvCurrentVersionId='';
state.mapLocation=state.profile.city||'Paris';
let liveSearchTimer=null;
let liveSearchSeq=0;
let jobSearchTimer=null;
let jobSearchSeq=0;
let locationSearchTimer=null;
let locationSearchSeq=0;
const app=document.querySelector('#app');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const save=()=>{localStorage.setItem('mizan-saved',JSON.stringify([...state.saved]));localStorage.setItem('mizan-applied',JSON.stringify([...state.applied]));localStorage.setItem('mizan-profile',JSON.stringify(state.profile));localStorage.setItem('mizan-cv',JSON.stringify(state.cv));localStorage.setItem('mizan-cv-base',JSON.stringify(state.cvBase));localStorage.setItem('mizan-cv-versions',JSON.stringify(state.cvVersions));localStorage.setItem('mizan-excluded-activities',JSON.stringify(state.excludedActivities))};
let toastTimer;
function toast(s){const el=document.querySelector('#toast');if(!el)return;el.textContent=s;el.classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('visible'),2600)}
const pages={jobs:'Radar Emploi',saved:'Mes favoris',applications:'Mes candidatures',cv:'Mon CV',profile:'Mon profil',employer:'Espace recruteur',approach:'Notre approche',moderation:'Modération',premium:'Outils IA','find-work':'Trouve-moi un travail',interview:'Simulateur d’entretien'};
function nav(p,label,ico){return '<button class="nav-item '+(state.page===p?'active':'')+'" data-page="'+p+'"><span class="nav-icon">'+ico+'</span><span class="nav-label">'+label+'</span>'+(p==='saved'&&state.saved.size?'<small class="nav-count">'+state.saved.size+'</small>':'')+(state.page===p?'<span class="nav-active-mark"></span>':'')+'</button>'}
function intro(k,t,s){return '<section class="welcome"><div><span class="eyebrow">'+k+'</span><h1>'+t+'</h1><p>'+s+'</p></div><div class="welcome-note"><span class="live-dot"></span> Offres actualisées régulièrement</div></section>'}
function contractDisplay(j){
 const raw=String([j.contractLabel,j.contract].filter(Boolean).join(' ')).toLowerCase();
 if(/altern|apprent/.test(raw))return 'Alternance';if(/cdi|permanent/.test(raw))return 'CDI';if(/cdd|fixed.?term/.test(raw))return 'CDD';if(/interim|temporary/.test(raw))return 'Intérim';if(/stage|intern/.test(raw))return 'Stage';if(/part.?time|temps partiel/.test(raw))return 'Temps partiel';if(/freelance|contractor/.test(raw))return 'Freelance';if(/full.?time/.test(raw))return 'Temps plein';return 'Contrat à préciser';
}
function postedDisplay(value){if(!value)return 'Date non précisée';const date=new Date(value);if(Number.isNaN(date.getTime()))return 'Date non précisée';const days=Math.max(0,Math.floor((Date.now()-date.getTime())/86400000));return days===0?'Aujourd’hui':days===1?'Hier':days<7?'Il y a '+days+' jours':date.toLocaleDateString('fr-FR',{day:'2-digit',month:'short'});}
function card(j){
 const saved=state.saved.has(j.id);
 return '<article class="job-card" data-job-card="'+j.id+'" data-detail="'+j.id+'" tabindex="0" role="button" aria-label="Voir le détail de '+esc(j.title)+'"><button class="company-logo '+j.color+'" data-detail="'+j.id+'">'+esc(j.initials)+'</button><div class="job-main"><div class="job-title-row"><button class="job-title-link" data-detail="'+j.id+'">'+esc(j.title)+'</button>'+(j.charterStatus==='approved'?'<span class="halal-badge"><span>✓</span> PRÉFILTRÉE MIZAN</span>':'')+'</div><div class="job-company-line"><strong>'+esc(j.company)+'</strong><span>·</span><span>'+esc(j.city||'Lieu à préciser')+'</span></div><div class="job-facts"><span class="job-fact contract-fact">'+esc(contractDisplay(j))+'</span><span class="job-fact">'+(j.remote?'Télétravail / hybride':'Présentiel ou non précisé')+'</span><span class="job-fact">'+(j.distance!=null?esc(j.distance.toLocaleString('fr-FR'))+' km':'Distance à calculer')+'</span><span class="job-fact">'+esc(postedDisplay(j.postedAt))+'</span></div><div class="job-tags"><span class="tag">'+(j.entry?'Débutant accepté':'Expérience à vérifier')+'</span><span class="tag">'+esc(j.activity||'Secteur à préciser')+'</span>'+(j.externalOnly?'<span class="tag">Source partenaire · à vérifier</span>':'')+'</div></div><div class="job-side"><strong>'+esc(j.salary||'Salaire non communiqué')+'</strong><small>Annonce MIZAN'+(j.sourceName?' · '+esc(['SmartRecruiters','Greenhouse','Lever','Ashby'].includes(j.sourceName)?'Site employeur':j.sourceName):'')+'</small><button class="save-button '+(saved?'is-saved':'')+'" data-save="'+j.id+'" aria-label="Enregistrer l’offre">'+(saved?'♥':'♡')+'</button><button class="job-ai-link" data-ai-apply="'+j.id+'">Adapter mon CV</button></div></article>';
}

function updateLiveStatus(){
 const note=document.querySelector('#live-search-note');
 if(note)note.textContent=state.liveSearchJobs.length?'MIZAN + sources partenaires · annonces externes à vérifier':'Offres publiées sur MIZAN';
}
function updateLiveResults(jobs=filtered()){
 const list=document.querySelector('.job-list');
 if(list){
  list.innerHTML=(jobs.length?jobs.map(card).join(''):'<div class="empty-state"><strong>Aucune offre examinée ne correspond pour le moment.</strong><p>Essayez un autre mot-clé ou élargissez votre recherche.</p></div>')+(state.jobSearchHasMore?'<div class="live-search-more"><button class="button button-outline" data-action="load-more-jobs" '+(state.loadingMoreJobs?'disabled':'')+'>'+(state.loadingMoreJobs?'Chargement…':'Page suivante · 20 offres ↗')+'</button><small>Résultats paginés : utilisez le bouton pour passer à la page suivante.</small></div>':'');
 }
 const count=document.querySelector('.result-line strong');
 if(count)count.textContent=jobs.length+' offre(s)';
 updateLiveStatus();bindJobs();
}
function mapYubhubBrowserJob(job){
 const pick=(...xs)=>xs.find(x=>x!=null&&String(x).trim()!=="");
 const loc=Array.isArray(job.jobLocation)?job.jobLocation[0]:job.jobLocation;
 const address=loc?.address||{};
 const city=pick(job.location,job.city,address.addressLocality,address.addressRegion,address.addressCountry,"France · localisation à confirmer");
 const title=pick(job.title,job.jobTitle);
 const company=pick(job.company,job.companyName,job.hiringOrganization?.name,"Employeur non communiqué");
 const url=pick(job.applyUrl,job.applicationUrl,job.apply_url,job.url,job.source_url,job["x-apply-url"]);
 const id=pick(job.id,job.jobId,job.identifier?.value,job.identifier,url);
 if(!title||!url||!id)return null;
 try{const u=new URL(url);if(u.protocol!=="https:")return null;}catch{return null;}
 const contract=pick(job.employmentType,job.contract_type,job.contractLabel,job["x-job-type"],"Contrat à vérifier");
 const industry=pick(job.industry,job.category,job.occupationalCategory,"Secteur à vérifier");
 const salary=pick(job.salary_range,job.salaryRange,job["x-salary-range"],job.baseSalary?.value?.value,"Salaire non communiqué");
 const sourceName=pick(job.sourceName,"YubHub");
 const remote=job.remote===true||job.jobLocationType==="TELECOMMUTE"||/remote|hybrid|télétravail/i.test(String(job.work_arrangement||job["x-work-arrangement"]||""));
 const normalizedContract=normalizeJobSearch(contract);
 const contractType=/apprenticeship|apprentissage|alternance/.test(normalizedContract)?"Alternance":/stage|intern/.test(normalizedContract)?"Stage":/\b(cdi|permanent|full time|full-time)\b/.test(normalizedContract)?"CDI":/\b(cdd|fixed term|temporary)\b/.test(normalizedContract)?"CDD":/interim|temporary agency/.test(normalizedContract)?"Intérim":/part.?time|temps partiel/.test(normalizedContract)?"Temps partiel":/freelance|self.?employed/.test(normalizedContract)?"Freelance":"Autre";
 return {id:"external:"+normalizeJobSearch(sourceName).replace(/\s+/g,"-")+":"+String(id).slice(0,150),company,initials:String(company).slice(0,1).toUpperCase(),title,city:String(city).slice(0,150),distance:null,
  contract:contractType,
  contractLabel:String(contract),salary:String(salary),remote,entry:job.entry===true||/entry|junior|graduate|intern|débutant|sans expérience/i.test(String(job.experience_level||job["x-experience-level"]||"")),
  activity:String(industry),dress:"Non renseignée",description:String(pick(job.description,job.summary,job.snippet,"Description non fournie par la source.")+"\n\nAnnonce externe non certifiée halal par MIZAN : vérifiez les missions et l’activité de l’employeur avant de candidater."),
  tasks:[],charterStatus:"unverified",sourceUrl:String(url),sourceName,sourceUpdatedAt:job.sourceUpdatedAt||job.datePosted||job.date_published||null,postedAt:job.postedAt||job.datePosted||job.sourceUpdatedAt||job.date_published||null,liveSearch:true,externalOnly:true};
}
let cspStaticPromise=null;
async function loadCspStaticJobs(){
 if(!cspStaticPromise){
  cspStaticPromise=(async()=>{
   if(typeof DecompressionStream==="undefined")throw new Error("Décompression gzip non prise en charge par ce navigateur");
   const url=new URL("data/csp-jobs.json.gz",document.baseURI);
   const response=await fetch(url,{cache:"no-cache",signal:AbortSignal.timeout(45000)});
   if(!response.ok)throw new Error("Fichier CSP indisponible: "+response.status);
   const stream=response.body?.pipeThrough(new DecompressionStream("gzip"));
   if(!stream)throw new Error("Flux CSP vide");
   const payload=await new Response(stream).json();
   return Array.isArray(payload?.jobs)?payload.jobs:[];
  })().catch(error=>{cspStaticPromise=null;throw error;});
 }
 return cspStaticPromise;
}
async function searchYubhubLive(query,page=1,append=false){
 const q=String(query||"").trim();
 const seq=++liveSearchSeq;state.liveSearchBusy=true;updateLiveStatus();
 try{
  const groups=JOB_SEARCH_GROUPS.filter(group=>group.re.test(normalizeJobSearch(q))).flatMap(group=>group.terms);
  const terms=q.length>=2?[...new Set([q,...groups.slice(0,2)])].slice(0,3):["technicien","alternance","support"];
  const jobrTask=(async()=>{
   try{
    const jr=await supabase.functions.invoke("search-jobr",{body:{query:q,page,perPage:20}});
    if(!jr.error&&Array.isArray(jr.data?.jobs)){return {jobs:jr.data.jobs,hasMore:Boolean(jr.data.hasMore)};}
    if(jr.error)console.info("MIZAN Jobr:",jr.error.message);
   }catch(error){console.info("MIZAN Jobr:",error)}
   return {jobs:[],hasMore:false};
  })();
  const cspTask=(async()=>{
   try{
    const all=await loadCspStaticJobs();
    const tokens=normalizeJobSearch(q).split(/\s+/).filter(Boolean);
    const ranked=all.map(job=>{
     const hay=normalizeJobSearch([job.title,job.company,job.industry,job.category,job.description,job.location].join(" "));
     const score=tokens.reduce((n,t)=>n+(hay.includes(t)?1:0),0);
     return {job,score};
    }).filter(x=>tokens.length?x.score>0:true).sort((a,b)=>b.score-a.score||String(b.job.datePosted||"").localeCompare(String(a.job.datePosted||"")));
    const start=(page-1)*20;
    return {jobs:ranked.slice(start,start+20).map(x=>x.job),hasMore:start+20<ranked.length,total:ranked.length};
   }catch(error){console.info("MIZAN CSP Open Data:",error);return {jobs:[],hasMore:false,total:0};}
  })();
  const territorialTask=(async()=>{
   try{
    const tr=await supabase.functions.invoke("search-emploi-territorial",{body:{query:q,page,perPage:20}});
    if(!tr.error&&Array.isArray(tr.data?.jobs)){return {jobs:tr.data.jobs,hasMore:Boolean(tr.data.hasMore)};}
    if(tr.error)console.info("MIZAN Emploi-Territorial:",tr.error.message);
   }catch(error){console.info("MIZAN Emploi-Territorial:",error)}
   return {jobs:[],hasMore:false};
  })();
  const responses=await Promise.all(terms.map(async term=>{
   try{
    const url=new URL("https://api.yubhub.co/search");
    url.searchParams.set("q",term);url.searchParams.set("country","FR");url.searchParams.set("perPage","30");url.searchParams.set("page",String(page));url.searchParams.set("sort","newest");
    const response=await fetch(url.toString(),{headers:{Accept:"application/json"},signal:AbortSignal.timeout(9000)});
    if(!response.ok)return {};
    return await response.json();
   }catch(error){console.info("MIZAN YubHub "+term+":",error);return {}}
  }));
  // Sources gratuites uniquement : YubHub, Jobr, Emploi-Territorial et Choisir le service public. Pas d'appel Jobo ni France Travail.
  const [jobrResult,territorialResult,cspResult]=await Promise.all([
   Promise.race([jobrTask,new Promise(resolve=>setTimeout(()=>resolve({jobs:[],hasMore:false}),6500))]),
   Promise.race([territorialTask,new Promise(resolve=>setTimeout(()=>resolve({jobs:[],hasMore:false}),6500))]),
   Promise.race([cspTask,new Promise(resolve=>setTimeout(()=>resolve({jobs:[],hasMore:false}),55000))])
  ]);
  const jobrJobs=jobrResult?.jobs||[];
  const jobrHasMore=Boolean(jobrResult?.hasMore);
  const territorialJobs=territorialResult?.jobs||[];
  const territorialHasMore=Boolean(territorialResult?.hasMore);
  const cspJobs=cspResult?.jobs||[];
  const cspHasMore=Boolean(cspResult?.hasMore);
  if(seq!==liveSearchSeq)return false;
  const raw=responses.flatMap(payload=>Array.isArray(payload?.jobs)?payload.jobs:Array.isArray(payload?.data?.jobs)?payload.data.jobs:Array.isArray(payload?.results)?payload.results:Array.isArray(payload?.data)?payload.data:Array.isArray(payload?.items)?payload.items:[]).concat(jobrJobs,territorialJobs,cspJobs);
  const itQuery=/\b(info|informatique|informaticien|it|ordinateur|reseau|systeme|developpeur|developer|cyber|logiciel)\b/.test(normalizeJobSearch(q));
  const incoming=raw.map(mapYubhubBrowserJob).filter(Boolean).filter(j=>{
   if(jobIsBlocked(j)||state.jobs.some(x=>String(x.sourceUrl||"")===String(j.sourceUrl||"")))return false;
   if(!itQuery)return true;
   const title=normalizeJobSearch(j.title),sector=normalizeJobSearch([j.activity,j.originalActivity].join(" "));
   const techSector=/\b(technology|information technology|it|computer|software|engineering|telecommunications|networking|informatique)\b/.test(sector)||/choisir le service public/i.test(j.sourceName||"");
   const techTitle=/\b(it|informatique|computer|software|developer|developpeur|technicien|system|network|cyber|cloud|programmer|helpdesk|help desk)\b/.test(title)||/support (engineer|specialist|technician)/.test(title);
   return techSector&&techTitle;
  });
  const prior=append?state.liveSearchJobs:[];const urls=new Set(prior.map(j=>j.sourceUrl));
  state.liveSearchJobs=[...prior,...incoming.filter(j=>!urls.has(j.sourceUrl)&&urls.add(j.sourceUrl))];
  state.liveSearchPage=page;
  state.liveSearchHasMore=responses.some(p=>Boolean(p?.hasMore||p?.pagination?.hasMore||p?.data?.hasMore)||Number(p?.totalPages||p?.data?.totalPages||p?.pagination?.totalPages||0)>page||Number(p?.data?.count||p?.count||0)>page*30 )||jobrHasMore||territorialHasMore||cspHasMore;
  state.liveSearchBusy=false;updateLiveResults();return true;
 }catch(error){
  if(seq!==liveSearchSeq)return false;
  state.liveSearchBusy=false;console.warn("MIZAN live search:",error);
  if(!append){state.liveSearchJobs=[];state.liveSearchHasMore=false;}
  updateLiveResults();
  const note=document.querySelector("#live-search-note");if(note)note.textContent="Sources externes indisponibles pour le moment · réessayez dans quelques instants";
  return false;
 }
}

function radarDistanceKm(a,b){
 const rad=x=>x*Math.PI/180,R=6371,dLat=rad(b.lat-a.lat),dLon=rad(b.lon-a.lon);
 const h=Math.sin(dLat/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(dLon/2)**2;
 return 2*R*Math.asin(Math.sqrt(h));
}
async function geocodeRadarCity(city){
 const key=String(city||'').trim().toLowerCase();if(!key)return null;
 let cache={};try{cache=JSON.parse(localStorage.getItem('mizan-geocode-cache')||'{}')}catch{}
 if(cache[key])return cache[key];
 try{
  const response=await fetch('https://photon.komoot.io/api/?q='+encodeURIComponent(city+', France')+'&limit=1');
  if(!response.ok)return null;
  const data=await response.json(),coords=data.features?.[0]?.geometry?.coordinates;
  if(!coords||coords.length<2)return null;
  const point={lon:Number(coords[0]),lat:Number(coords[1])};
  cache[key]=point;localStorage.setItem('mizan-geocode-cache',JSON.stringify(cache));return point;
 }catch(error){console.warn('Radar geocoding:',error);return null}
}
async function refreshRadarDistances(){
 state.homeCoords=await geocodeRadarCity(state.searchLocation||state.profile.city||'Paris');
 if(!state.homeCoords){state.jobs.forEach(j=>j.distance=null);return}
 const cities=[...new Set(state.jobs.map(j=>String(j.city||'').trim()).filter(Boolean))].slice(0,120);
 const points=[];
 for(let i=0;i<cities.length;i+=8){const batch=await Promise.all(cities.slice(i,i+8).map(async city=>[city,await geocodeRadarCity(city)]));points.push(...batch)}
 const byCity=new Map(points);
 state.jobs.forEach(j=>{
  const city=String(j.city||'').trim(),point=byCity.get(city);
  j.distance=point?Math.round(radarDistanceKm(state.homeCoords,point)*10)/10:null;
 });
}
function mapHtml(){
 const cityRaw=String(state.searchLocation||state.profile.city||'Paris').trim();
 const city=cityRaw.replace(/\\s+\\d{5}.*$/,'').trim()||'Paris';
 const cityOffers=state.jobs.filter(j=>cityMatches(j.city,city));
 const nearby=state.jobs.filter(j=>j.distance!=null&&j.distance<=state.radius);
 const groups=new Map();
 nearby.forEach(j=>{const name=String(j.city||'').trim();if(!name)return;const item=groups.get(name)||{count:0,distance:j.distance};item.count++;if(j.distance!=null&&(item.distance==null||j.distance<item.distance))item.distance=j.distance;groups.set(name,item)});
 const otherCities=[...groups.entries()].filter(([name])=>!cityMatches(name,city)).sort((a,b)=>(a[1].distance??999)-(b[1].distance??999)).slice(0,4);
 const cityNodes=otherCities.map(([name,item],i)=>'<div class="radar-static-node radar-static-node-'+i+'"><i></i><span><b>'+esc(name)+'</b><small>'+item.count+' offre(s)</small></span></div>').join('');
 const cityCount=groups.size+(cityOffers.length&&!groups.has(city)?1:0);
 return '<div class="radar-artboard radar-static"><div class="radar-art-top"><span><i></i> MIZAN · VOTRE BASSIN D’EMPLOI</span><b>APERÇU LOCAL</b></div><div class="radar-static-layout"><div class="radar-static-illustration"><div class="radar-static-grid"></div><svg class="radar-static-lines" viewBox="0 0 600 340" preserveAspectRatio="none" aria-hidden="true"><path d="M-20 240 C90 190 135 285 235 205 S410 100 620 165"/><path d="M65 -20 C125 75 180 95 225 160 S340 250 390 360"/><path d="M-20 75 C115 135 205 20 330 85 S495 150 620 85"/><path d="M490 -20 C430 85 505 165 420 225 S350 300 325 360"/></svg><div class="radar-static-orbit radar-static-orbit-a"></div><div class="radar-static-orbit radar-static-orbit-b"></div><div class="radar-static-center"><span class="radar-static-pulse"></span><b>M</b><strong>'+esc(city)+'</strong><small>VOTRE ZONE DE RECHERCHE</small></div>'+cityNodes+'<span class="radar-static-star star-one">✦</span><span class="radar-static-star star-two">✧</span></div><div class="radar-static-summary"><span class="radar-static-kicker">VOTRE VILLE</span><h3>'+esc(city)+'</h3><p>Votre recherche reste centrée sur cette zone. Ajustez la ville ou le rayon dans les champs de recherche.</p><div class="radar-static-metrics"><div><strong>'+cityOffers.length.toLocaleString('fr-FR')+'</strong><span>offre(s) dans la ville</span></div><div><strong>'+nearby.length.toLocaleString('fr-FR')+'</strong><span>offre(s) dans le rayon de '+state.radius+' km</span></div></div><div class="radar-static-foot"><span><i></i> Carte illustrative · résultats réels ci-dessous</span><small>'+cityCount+' ville(s) avec des offres proches</small></div></div></div><div class="radar-static-cities"><span>VILLES À PROXIMITÉ</span>'+(otherCities.length?otherCities.slice(0,3).map(([name,item])=>'<span class="radar-static-city">'+esc(name)+' <b>'+item.count+'</b></span>').join(''):'<small>Les villes avec des offres apparaîtront ici.</small>')+'</div></div>';
}
const JOB_SEARCH_GROUPS=[
 {re:/\b(meuble|meubles|montage meuble|monteur de meuble|assemblage meuble)\b/,terms:["furniture assembler","furniture assembly","furniture installer","furniture fitter","handyman","assembler","assembly operative"]},
 {re:/\b(demenagement|demenageur|aide demenagement|aide au demenagement)\b/,terms:["mover","removal operative","moving helper","furniture mover","porter","general labourer","loader","unloader"]},
 {re:/\b(manutention|manutentionnaire|porteur|chargement|dechargement)\b/,terms:["material handler","warehouse operative","general labourer","loader","unloader","porter"]},
 {re:/\b(bricolage|bricoleur|petits travaux|homme toutes mains)\b/,terms:["handyman","maintenance assistant","facilities assistant","repair assistant","general maintenance"]},
 {re:/\b(plombier|plomberie|installateur sanitaire|chauffagiste)\b/,terms:["plumber","plumbing","plumbing technician","heating engineer","pipefitter"]},
 {re:/\b(electricien|electricite|electrotechnicien)\b/,terms:["electrician","electrical technician","electrical installer"]},
 {re:/\b(menuisier|menuiserie|charpentier)\b/,terms:["carpenter","joiner","cabinet maker","woodworker"]},
 {re:/\b(peintre|peinture batiment)\b/,terms:["painter","decorator","painting operative"]},
 {re:/\b(mac(on|on)|maconnerie|ouvrier batiment|manoeuvre batiment)\b/,terms:["mason","bricklayer","construction worker","building labourer"]},
 {re:/\b(jardinage|jardinier|jardinerie|horticulture|horticulteur|pepiniere|tonte|espaces verts|paysagiste)\b/,terms:["gardener","groundskeeper","grounds maintenance operative","landscape labourer","landscaper"]},
 {re:/\b(menage|femme de menage|aide menagere|employe de menage|agent entretien|agent de proprete|nettoyage domicile|nettoyage bureaux)\b/,terms:["femme de ménage","aide ménagère","employé de ménage","agent de propreté","agent d'entretien","nettoyage de bureaux","housekeeper","cleaner","domestic cleaner","cleaning operative","housekeeping assistant"]},
 {re:/\b(plongeur|plonge|aide cuisine|commis de cuisine)\b/,terms:["dishwasher","kitchen porter","kitchen assistant","dishwashing operative","commis chef"]},
 {re:/\b(evenementiel|extra evenementiel|staff evenement|montage evenement)\b/,terms:["event staff","event assistant","event crew","event steward","event setup"]},
 {re:/\b(mise en rayon|rayonniste|employe libre service|reassort|reassortisseur)\b/,terms:["shelf stacker","stock replenishment","stock assistant","retail assistant","store assistant"]},
 {re:/\b(conditionnement|emballage|emballeur|mise en carton)\b/,terms:["packer","packaging operative","packing assistant","production packer","warehouse packer"]},
 {re:/\b(petit boulot|job etudiant|job saisonnier|sans diplome|debutant accepte)\b/,terms:["entry level","no experience","general labourer","warehouse operative","cleaner","kitchen porter","retail assistant","seasonal worker"]},
 {re:/\b(technicien support|support informatique|helpdesk|help desk|support utilisateur|support utilisateurs|technicien de proximite|technicien informatique)\b/,terms:["Information Technology And Services","Technology","Computer Networking","Information Services","Software Engineering","Computer Software","Telecommunications","technicien support informatique","technicien helpdesk","technicien de proximité","support utilisateurs","IT support technician","service desk analyst","helpdesk technician","technicien support N1","technicien support N2"]},
 {re:/\b(info|informatique|informaticien|it|ordinateur|reseau|systeme|developpeur|developer|cyber|logiciel)\b/,terms:["support","IT","software developer","technicien support informatique","technicien helpdesk","support utilisateurs","IT support","help desk","helpdesk","software engineer","systems administrator","network technician","IT technician","cybersecurity","data analyst","computer support"]},
 {re:/\b(nettoyage|menage|agent d entretien|entretien|proprete|cleaner|environnement)\b/,terms:["Environmental Services","Cleaning and Maintenance","Building and Grounds Cleaning","Facilities Services","cleaner","cleaning operative","janitor","housekeeper","housekeeping","custodian","facility cleaner"]},
 {re:/\b(logistique|preparateur|manutention|magasinier|cariste|entrepot|warehouse)\b/,terms:["Transportation/Trucking/Railroad","Transportation and Logistics","Warehousing","Logistics and Supply Chain","warehouse worker","warehouse operative","warehouse associate","order picker","picker packer","forklift operator","stock clerk","logistics assistant","material handler"]},
 {re:/\b(livreur|livraison|chauffeur|conducteur|coursier)\b/,terms:["delivery driver","courier","truck driver","van driver","driver","bus driver","delivery"]},
 {re:/\b(restauration|cuisine|cuisinier|commis|plongeur|serveur|restaurant)\b/,terms:["Hospitality","Hospitality and Tourism","Restaurants","Food and Beverage","Food & Beverage","kitchen assistant","kitchen porter","cook","chef","line cook","waiter","waitress","server","dishwasher","restaurant crew"]},
 {re:/\b(vente|vendeur|commerce|caisse|caissier|magasin|employe polyvalent)\b/,terms:["Retail","Retail and Sales","Sales","retail assistant","sales assistant","sales associate","cashier","store associate","shop assistant","retail worker"]},
 {re:/\b(batiment|chantier|ouvrier|macon|electricien|plombier|peintre|menuisier)\b/,terms:["Construction","Construction and Extraction","Civil Engineering","Skilled Trades & Construction","Building Materials","construction worker","labourer","laborer","mason","bricklayer","electrician","plumber","painter","carpenter","construction"]},
 {re:/\b(securite|agent de securite|surveillance)\b/,terms:["security guard","security officer","loss prevention","site security"]},
 {re:/\b(administratif|secretariat|secretaire|accueil|receptionniste)\b/,terms:["Administrative & Office Support","Administrative Support","Administration","administrative assistant","office assistant","receptionist","front desk","office clerk","data entry clerk","admin assistant"]},
 {re:/\b(aide soignant|aide a domicile|auxiliaire|soins|infirmier|sante)\b/,terms:["Hospital And Health Care","Healthcare","Medical Practice","Health Care","care assistant","healthcare assistant","nursing assistant","home care aide","caregiver","nurse"]},
 {re:/\b(industrie|usine|production|conditionnement|assemblage|operateur)\b/,terms:["production operator","factory worker","packer","packaging operative","assembly operator","manufacturing operative"]},
 {re:/\b(agriculture|agricole|ferme|jardinier|espaces verts)\b/,terms:["farm worker","agricultural worker","gardener","groundskeeper","landscaper"]},
 {re:/\b(comptabilite|comptable|paie|gestionnaire de paie)\b/,terms:["accountant","bookkeeper","payroll assistant","payroll clerk","accounts assistant"]},
 {re:/\b(commercial|marketing|communication|rh|ressources humaines|recrutement)\b/,terms:["sales representative","sales manager","marketing assistant","marketing specialist","recruiter","HR assistant","human resources"]},
 {re:/\b(technicien|maintenance|reparation|mecanicien)\b/,terms:["maintenance technician","mechanic","repair technician","service technician"]},
 {re:/\b(transport|routier|poids lourd|vtc|taxi)\b/,terms:["truck driver","heavy goods vehicle driver","taxi driver","chauffeur"]},
];
const normalizeJobSearch=value=>String(value||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const cityMatches=(city,selected)=>{const a=normalizeJobSearch(city),b=normalizeJobSearch(selected);return Boolean(a&&b&&(a===b||a.startsWith(b+' ')||b.startsWith(a+' ')))};
const ROME_INDEX=romeIndex.records||[];
const ROME_SEARCH_INDEX=ROME_INDEX.map(item=>({terms:[item.n,...(item.a||[]),item.d,item.g].map(normalizeJobSearch).filter(Boolean)}));
const ROME_QUERY_CACHE=new Map();
function romeSuggestionsForQuery(query){
 const raw=normalizeJobSearch(query);const key=raw==="info"?"informatique":raw==="resto"?"restauration":raw;if(key.length<3)return [];
 return ROME_INDEX.map(item=>{const label=normalizeJobSearch(item.n);const aliases=(item.a||[]).map(normalizeJobSearch);const score=label===key?0:label.startsWith(key)?1:aliases.includes(key)?2:aliases.some(alias=>alias.startsWith(key))?3:label.includes(key)?4:aliases.some(alias=>alias.includes(key))?5:9;return {item,score};}).filter(x=>x.score<9).sort((a,b)=>a.score-b.score||a.item.n.length-b.item.n.length||a.item.n.localeCompare(b.item.n,'fr')).slice(0,6).map(x=>x.item);
}
function romeTermsForQuery(query){
 const raw=normalizeJobSearch(query);const key=raw==='info'?'informatique':raw==='resto'?'restauration':raw;
 if(key.length<3)return [];
 if(ROME_QUERY_CACHE.has(key))return ROME_QUERY_CACHE.get(key);
 const matches=[];
 for(const item of ROME_SEARCH_INDEX){
  const relevant=item.terms.filter(term=>term===key||term.startsWith(key)||term.includes(key));
  if(relevant.length)matches.push(...relevant);
 }
 const result=[...new Set(matches)].slice(0,80);ROME_QUERY_CACHE.set(key,result);return result;
}
function jobMatchesSearch(job,query){
 const q=normalizeJobSearch(query);if(!q)return true;
 // Apply the same relevance rules to partner results as to native offers.
 // Never accept every external result just because the partner API returned it.
 // Search the title and sector, not the full description/company/city.
 const fields=[job.title,job.originalTitle,job.activity,job.originalActivity].map(normalizeJobSearch).filter(Boolean);
 const matchesPhrase=(value,field)=>Boolean(value&&field&&(' '+field+' ').includes(' '+value+' '));
 if(fields.some(field=>matchesPhrase(q,field)))return true;
 const tokens=q.split(' ').filter(Boolean);
 if(tokens.length>1&&fields.some(field=>tokens.every(token=>field.split(' ').includes(token))))return true;
 const groups=JOB_SEARCH_GROUPS.filter(group=>group.re.test(q));
 return groups.some(group=>group.terms.some(term=>{
  const alias=normalizeJobSearch(term);
  return fields.some(field=>matchesPhrase(alias,field)||(alias.split(' ').length>1&&alias.split(' ').every(token=>field.split(' ').includes(token))));
 }));
}
function filtered(){return [...state.jobs,...state.liveSearchJobs].filter(j=>!jobIsBlocked(j)&&jobMatchesSearch(j,state.query)&&(!state.remote||j.remote)&&(!state.entry||j.entry)&&(!state.dress||j.dress!=='Non renseignée')&&(state.sector==='Tous les secteurs'||(j.activity||'À renseigner')===state.sector)&&(state.contract==='Tous les contrats'||j.contract===state.contract)&&!ACTIVITY_OPTIONS.includes(j.activity)&&!state.excludedActivities.includes(j.activity)&&(j.liveSearch||!state.homeCoords||j.remote||j.distance==null||j.distance<=state.radius))}
function sourceAttributionHtml(j){
 if(!j?.sourceName)return '';
 const name=String(j.sourceName);
 const raw=String(j.sourceUrl||'').trim();
 if(String(j.sourceId||'').startsWith('headcount:')){
  try{const u=new URL(raw);if(u.protocol==='https:')return '<p class="source-link">Source : <a href="'+esc(u.href)+'" target="_blank" rel="noopener noreferrer">'+esc(name.replace(/^Headcount Labs · /,''))+' · annonce d’origine ↗</a> · Données : <a href="https://headcountlabs.com" target="_blank" rel="noopener noreferrer">Headcount Labs</a> · <a href="https://headcountlabs.com/license/" target="_blank" rel="noopener noreferrer">ODbL 1.0</a>. Description complète chez l’employeur.</p>';}catch{}
  return '<p class="source-link">Données : <a href="https://headcountlabs.com" target="_blank" rel="noopener noreferrer">Headcount Labs</a> · ODbL 1.0. Description complète chez l’employeur.</p>';
 }
 if(String(j.sourceId||'').startsWith('joa:')){
  const lastVerified=j.sourceUpdatedAt?postedDisplay(j.sourceUpdatedAt):'date non communiquée';
  try{const u=new URL(raw);if(u.protocol==='https:')return '<p class="source-link">Source : <a href="'+esc(u.href)+'" target="_blank" rel="noopener noreferrer">'+esc(name)+' · annonce d’origine ↗</a> · Dernière vérification à la source : '+esc(lastVerified)+' · Données : <a href="https://jobopportunitiesapi.org" target="_blank" rel="noopener noreferrer">Job Opportunities API</a></p>';}catch{}
  return '<p class="source-link">Source : '+esc(name)+' · Dernière vérification : '+esc(lastVerified)+' · Données via Job Opportunities API</p>';
 }
 try{
  const u=new URL(raw);
  const host=u.hostname.toLowerCase();
  const allowed=(name==='Jobicy'&&(host==='jobicy.com'||host.endsWith('.jobicy.com')))||(name==='RemoteOK'&&(host==='remoteok.com'||host.endsWith('.remoteok.com')));
  if(u.protocol==='https:'&&allowed)return '<p class="source-link">Source : <a href="'+esc(u.href)+'" target="_blank" rel="noopener noreferrer">'+esc(name)+' · annonce d’origine ↗</a></p>';
 }catch{}
 if(name.startsWith('data.gouv.fr · ')){
  const key=String(j.sourceId||'').split(':')[1]||'';
  const pages={
   'region-idf':'offres-demploi-de-la-region-ile-de-france',
   'tours-metropole':'offres-demploi-tours-metropole-val-de-loire',
   'ville-tours':'offres-demploi-tours'
  };
  const slug=pages[key];
  const datasetUrl=slug?'https://www.data.gouv.fr/datasets/'+slug:'https://www.data.gouv.fr/';
  const label=name.replace(/^data\.gouv\.fr · /,'');
  const note=key==='region-idf'?' · Candidature sur le portail régional avec la référence indiquée dans l’annonce.':'';
  return '<p class="source-link">Données : <a href="'+esc(datasetUrl)+'" target="_blank" rel="noopener noreferrer">'+esc(label)+' · Licence Ouverte 2.0</a> · <a href="https://www.etalab.gouv.fr/wp-content/uploads/2017/04/ETALAB-Licence-Ouverte-v2.0.pdf" target="_blank" rel="noopener noreferrer">licence</a>'+esc(note)+'</p>';
 }
 if(name.startsWith('Stapply · ')){
  const slug=String(j.sourceId||'').split(':')[1]||'';
  const label=name.replace(/^Stapply · /,'').replace(/\s*\(lieux Eurostat NUTS CC BY 4\.0\)$/,'');
  const stapplyLink='<a href="https://data.stapply.ai/sources" target="_blank" rel="noopener noreferrer">Stapply · '+esc(label)+' (CC0 1.0)</a>';
  const eurostat=slug==='eures'?' · Localisation : <a href="https://ec.europa.eu/eurostat/web/nuts" target="_blank" rel="noopener noreferrer">Eurostat NUTS (CC BY 4.0)</a>':'';
  return '<p class="source-link">Source : '+stapplyLink+eurostat+'</p>';
 }
 if(name==='YubHub')return '<p class="source-link">Source : <a href="https://yubhub.co" target="_blank" rel="noopener noreferrer">YubHub (CC BY 4.0)</a></p>';
 if(name==='Jobr.pro'){try{const u=new URL(raw);if(u.protocol==='https:'&&(u.hostname==='jobr.pro'||u.hostname==='www.jobr.pro'))return '<p class="source-link">Offre via <a href="'+esc(u.href)+'" target="_blank" rel="noopener noreferrer">Jobr.pro · annonce d’origine ↗</a> · <a href="https://jobr.pro/job-feed" target="_blank" rel="noopener noreferrer">flux partenaire</a></p>';}catch{}return '<p class="source-link">Offre via <a href="https://jobr.pro/job-feed" target="_blank" rel="noopener noreferrer">Jobr.pro</a></p>';}
 const sourceLabel=['SmartRecruiters','Greenhouse','Lever','Ashby','Workable','Recruitee','Teamtailor','Personio','Pinpoint'].includes(name)?'site employeur':name;
 try{
  const u=new URL(raw);
  if(u.protocol==='https:')return '<p class="source-link">Source : <a href="'+esc(u.href)+'" target="_blank" rel="noopener noreferrer">'+esc(sourceLabel)+' · annonce d’origine ↗</a></p>';
 }catch{}
 return '<p class="source-link">Source de données : '+esc(sourceLabel)+'</p>';
}
function jobDetailPanel(){
 const j=[...state.jobs,...state.liveSearchJobs].find(x=>String(x.id)===String(state.detail));
 if(!j)return '<aside class="job-detail-panel is-empty"><strong>Choisissez une offre</strong><p>Son résumé apparaîtra ici, sans quitter les résultats.</p></aside>';
 return '<aside class="job-detail-panel"><div class="job-detail-top"><span class="eyebrow">DÉTAIL DE L’OFFRE</span><button data-action="clear-detail" class="job-detail-close">×</button></div><div class="detail-company"><div class="company-logo '+j.color+'">'+esc(j.initials)+'</div><div><span class="eyebrow">'+esc(j.company)+'</span><h2>'+esc(j.title)+'</h2><p>'+esc(j.city||'Lieu à préciser')+' · '+esc(contractDisplay(j))+'</p></div></div><div class="detail-salary">'+esc(j.salary||'Salaire non communiqué')+'</div>'+sourceAttributionHtml(j)+'<div class="detail-section detail-overview"><span class="detail-section-kicker">L’ESSENTIEL</span><h3>Résumé du poste</h3>'+summarizeJobText(j.description,j.missionDetails)+'</div><div class="detail-section conditions-box"><h3>Conditions</h3><div class="condition-row"><span>Télétravail</span><strong>'+(j.remote?'Possible':'Non indiqué')+'</strong></div><div class="condition-row"><span>Expérience</span><strong>'+(j.entry?'Débutant accepté':'À vérifier')+'</strong></div><div class="condition-row"><span>Activité</span><strong>'+esc(j.activity||'À renseigner')+'</strong></div>'+(j.applicationDeadline?'<div class="condition-row"><span>Date limite de candidature</span><strong>'+esc(new Date(j.applicationDeadline).toLocaleDateString('fr-FR'))+'</strong></div>':'')+'</div><div class="modal-actions"><button class="button button-light" data-save="'+j.id+'">'+(state.saved.has(j.id)?'♥ Enregistrée':'♡ Sauvegarder')+'</button><button class="button button-dark" data-apply="'+j.id+'">'+(employerApplicationUrl(j)?'Voir l’annonce et postuler ↗':'Lien de candidature indisponible')+'</button></div></aside>';
}
function jobsPage(){
 const jobs=filtered();
 const categories=[['Informatique','Informatique'],['Entretien & environnement','Entretien / nettoyage'],['Administration','Administration'],['Logistique','Logistique'],['Commerce & vente','Vente / commerce'],['Restauration','Restauration'],['Bâtiment & travaux','Bâtiment / travaux publics'],['Jardinage & espaces verts','Jardinage'],['Santé & aide à la personne','Santé / aide à la personne'],['Stages','__contract:Stage'],['Alternance','__contract:Alternance'],['Jobs étudiants','__entry']];
 return '<section class="jobs-home"><div class="jobs-home-heading"><div><span class="jobs-home-kicker"><i></i> MIZAN · EMPLOI HALAL</span><h1>Trouvez le travail<br><em>qui vous correspond.</em></h1><p>Des offres MIZAN examinées, complétées par des annonces partenaires clairement signalées.</p></div><div class="jobs-home-note"><span>✓</span><div><b>La charte au cœur de la recherche</b><small>Consultez les missions et les conditions avant de postuler.</small></div></div></div><div class="jobs-search-box"><label class="jobs-search-field"><span class="jobs-search-icon">⌕</span><span><small>MÉTIER, MOT-CLÉ OU ENTREPRISE</small><input id="job-search" value="'+esc(state.query)+'" placeholder="Ex. Technicien informatique, manutentionnaire..." /></span></label><label class="jobs-search-field jobs-location-field"><span class="jobs-search-icon">⌖</span><span><small>VILLE OU CODE POSTAL</small><input id="job-location" value="'+esc(state.searchLocation||state.profile.city||'Paris')+'" placeholder="Ex. Paris, 75000" /></span></label><button class="jobs-search-submit" data-action="apply-search">Rechercher <b>↗</b></button><div id="rome-suggestions" class="rome-suggestions" hidden></div><div id="location-suggestions" class="rome-suggestions location-suggestions" hidden></div></div><div class="jobs-search-options"><label>Rayon <select id="search-radius">'+[5,10,20,50,100].map(n=>'<option value="'+n+'" '+(state.radius===n?'selected':'')+'>'+n+' km</option>').join('')+'</select></label><span>Recherche autour de '+esc(state.searchLocation||state.profile.city||'Paris')+'</span><button data-page="premium">✧ Optimiser mon CV avec l’IA</button></div><div class="jobs-category-row"><div><b>Recherches populaires</b><small>Choisissez un domaine pour commencer</small></div><div class="jobs-category-list">'+categories.map(([label,query])=>'<button data-quick="'+esc(query)+'" '+(state.quickSearchBusy?'disabled':'')+'>'+(state.quickSearchBusy&&state.query===query?'Recherche… ': '')+esc(label)+' <span>↗</span></button>').join('')+'</div></div><div class="jobs-data-note"><span>✓</span> Offres MIZAN examinées · annonces partenaires signalées et à vérifier · <button data-page="approach">Notre charte</button></div></section><section class="opportunities-section jobs-results-section" id="opportunities"><div class="section-heading"><div><span class="eyebrow">LES OPPORTUNITÉS</span><h2>Toutes les opportunités</h2><p>Emplois, stages, alternances, jobs étudiants et missions disponibles.</p></div><button class="button button-light" data-action="filters">Filtres <span>☷</span></button></div><div class="result-line"><span id="live-search-note">Offres publiées sur MIZAN</span><strong>'+jobs.length+' offre(s)</strong></div><div class="jobs-split-layout"><div class="job-list">'+(jobs.length?jobs.map(card).join(''):'<div class="empty-state roomy"><span>⌕</span><strong>Aucune offre examinée ne correspond pour le moment.</strong><p>Essayez un autre métier, élargissez le rayon ou revenez plus tard. MIZAN préfère ne pas afficher d’annonces qui n’ont pas encore été examinées selon sa charte.</p><div class="empty-actions"><button class="button button-dark" data-action="filters">Élargir ma recherche</button><button class="button button-light" data-page="profile">Modifier ma ville</button></div></div>')+'</div>'+jobDetailPanel()+'</div></section>';
}
async function runQuickSearch(query){
 if(state.quickSearchBusy)return;
 const target=String(query||'').trim();if(!target)return;
 const contractTarget=target.startsWith('__contract:')?target.slice('__contract:'.length):'';
 const entryTarget=target==='__entry';
 const label=contractTarget|| (entryTarget?'Jobs étudiants':target);
 state.quickSearchBusy=true;state.paidSearchActive=true;
 state.query=contractTarget||entryTarget?'':target;
 state.contract=contractTarget||'Tous les contrats';
 state.entry=entryTarget;
 state.jobSearchOffset=0;state.jobSearchHasMore=false;state.liveSearchJobs=[];state.detail=0;state.selectedRadarCity='';
 render();
 try{
  const ok=await loadRemoteJobs(state.query);
  if(!ok){toast('La recherche n’a pas abouti. Réessaie dans un instant.');return}
  await refreshRadarDistances();
  toast('Recherche lancée : '+label);
 }catch(error){console.warn('MIZAN quick search:',error);toast('Recherche momentanément indisponible.');}
 finally{state.quickSearchBusy=false;render();document.querySelector('#opportunities')?.scrollIntoView({behavior:'smooth',block:'start'});}
}
function chip(k,l){return '<button class="chip '+(state[k]?'selected':'')+'" data-filter="'+k+'">'+l+'</button>'}
function savedPage(){const jobs=[...state.jobs,...state.liveSearchJobs].filter(j=>state.saved.has(j.id));return intro('VOTRE SÉLECTION','Les offres que vous gardez en tête.','Retrouvez vos opportunités sauvegardées et prenez le temps de comparer.')+'<section class="panel page-panel"><div class="job-list">'+(jobs.length?jobs.map(card).join(''):'<div class="empty-state roomy"><span>♡</span><strong>Votre sélection est encore vide</strong><p>Enregistrez une offre pour la retrouver ici.</p><button class="button button-dark" data-page="jobs">Explorer les offres</button></div>')+'</div></section>'}
function trackApplication(job,status='opened',extra={}){if(!job)return;const id=String(job.id);const list=Array.isArray(state.trackedApplications)?state.trackedApplications:[];const existing=list.find(x=>String(x.jobId)===id);const entry={jobId:id,title:job.title||existing?.title||'Offre',company:job.company||existing?.company||'Employeur',city:job.city||existing?.city||'',url:employerApplicationUrl(job)||existing?.url||'',status:existing?.status||status,createdAt:existing?.createdAt||new Date().toISOString(),updatedAt:new Date().toISOString(),...extra};if(existing)Object.assign(existing,entry);else list.unshift(entry);state.trackedApplications=list.slice(0,200);localStorage.setItem('mizan-application-tracker',JSON.stringify(state.trackedApplications));}
function updateTrackedApplication(jobId,status){const item=(state.trackedApplications||[]).find(x=>String(x.jobId)===String(jobId));if(!item)return;item.status=status;item.updatedAt=new Date().toISOString();const campaign=state.campaignResult?.prepared?.find(x=>String(x.id)===String(jobId));if(campaign)campaign.status=status;localStorage.setItem('mizan-application-tracker',JSON.stringify(state.trackedApplications));if(state.campaignResult)localStorage.setItem('mizan-campaign-result',JSON.stringify(state.campaignResult));}
function applicationsPage(){const rows=[...(state.trackedApplications||[])].sort((a,b)=>String(b.updatedAt||b.createdAt).localeCompare(String(a.updatedAt||a.createdAt)));const counts={all:rows.length,ready:rows.filter(x=>x.status==='ready').length,opened:rows.filter(x=>x.status==='opened').length,sent:rows.filter(x=>x.status==='sent').length,interview:rows.filter(x=>x.status==='interview').length};return intro('VOTRE RECHERCHE · SUIVI','Mes candidatures.','Retrouvez les offres que vous avez préparées ou ouvertes depuis MIZAN. Mettez leur statut à jour au fil de vos démarches.')+'<section class="tracker-stats"><article><span>Total suivies</span><strong>'+counts.all+'</strong></article><article><span>Dossiers prêts</span><strong>'+counts.ready+'</strong></article><article><span>Sites ouverts</span><strong>'+counts.opened+'</strong></article><article><span>Envoyées</span><strong>'+counts.sent+'</strong></article><article><span>Entretiens</span><strong>'+counts.interview+'</strong></article></section><section class="panel tracker-panel"><div class="panel-heading"><div><span class="eyebrow">TABLEAU DE BORD PERSONNEL</span><h2>Ton suivi, au même endroit</h2><p>Le statut est modifiable à tout moment. Les candidatures sont enregistrées sur cet appareil.</p></div><button class="button button-outline button-small" data-page="premium">Préparer plusieurs dossiers ↗</button></div>'+(rows.length?'<div class="tracker-list">'+rows.map(x=>'<article class="tracker-row"><div class="tracker-main"><strong>'+esc(x.title)+'</strong><span>'+esc(x.company)+(x.city?' · '+esc(x.city):'')+'</span><small>Mis à jour le '+new Date(x.updatedAt||x.createdAt).toLocaleDateString('fr-FR')+'</small></div><div class="tracker-controls"><label class="tracker-status-label">Statut<select class="tracker-status" data-tracker-status="'+esc(x.jobId)+'"><option value="ready" '+(x.status==='ready'?'selected':'')+'>Dossier prêt</option><option value="opened" '+(x.status==='opened'?'selected':'')+'>Site employeur ouvert</option><option value="sent" '+(x.status==='sent'?'selected':'')+'>Candidature envoyée</option><option value="interview" '+(x.status==='interview'?'selected':'')+'>Entretien</option><option value="rejected" '+(x.status==='rejected'?'selected':'')+'>Refusée</option><option value="accepted" '+(x.status==='accepted'?'selected':'')+'>Acceptée</option></select></label>'+(x.url?'<button class="button button-outline button-small" data-open-tracker="'+esc(x.jobId)+'">Voir l’annonce ↗</button>':'')+'</div></article>').join('')+'</div>':'<div class="empty-state roomy"><span>▤</span><strong>Pas encore de candidature suivie</strong><p>Ouvre une annonce depuis MIZAN ou prépare plusieurs dossiers avec Premium : elles apparaîtront ici automatiquement.</p><button class="button button-dark" data-page="jobs">Trouver une offre</button></div>')+'</section>'; }
function cvVersionsPanel(){const versions=Object.values(state.cvVersions||{}).sort((a,b)=>String(b.updatedAt||'').localeCompare(String(a.updatedAt||'')));return '<section class="cv-versions-panel"><div><span class="eyebrow">VOS DOCUMENTS</span><strong>Un CV de base, autant de versions que d’offres.</strong><p>Votre parcours de référence ne change pas. Chaque adaptation IA est enregistrée séparément pour l’emploi visé.</p></div><div class="cv-version-list"><button class="cv-version-chip '+(!state.cvCurrentVersionId?'active':'')+'" data-cv-base>CV de base</button>'+versions.map(v=>'<button class="cv-version-chip '+(state.cvCurrentVersionId===String(v.jobId)?'active':'')+'" data-cv-version="'+esc(v.jobId)+'">'+esc(v.jobTitle||'CV adapté')+(v.companyName?' · '+esc(v.companyName):'')+'</button>').join('')+'</div></section>'}
function field(label,key,value,type){return '<label class="field">'+label+'<input data-cv="'+key+'" type="'+(type||'text')+'" value="'+esc(value)+'" /></label>'}
function area(label,key,value){return '<label class="field full-field">'+label+'<textarea data-cv="'+key+'" rows="3">'+esc(value)+'</textarea></label>'}
function cvPage(){
 const c=state.cv;const target=state.aiTargetJobTitle||'';
 const mode=state.cvMode||'create';
 const cvJobOptions=[...new Map([...state.jobs,...state.liveSearchJobs].filter(j=>j&&!jobIsBlocked(j)).map(j=>[String(j.id),j])).values()].slice(0,120);
 const modeButton=(key,title,desc,icon)=>'<button type="button" class="cv-mode-card '+(mode===key?'active':'')+'" data-cv-mode="'+key+'"><span class="cv-mode-icon">'+icon+'</span><strong>'+title+'</strong><small>'+desc+'</small></button>';
 const modeIntro=mode==='import'?'Importez votre CV PDF : le contenu sera extrait puis reformulé proprement.':mode==='tailor'?'Sélectionnez une annonce précise : le CV sera réorganisé pour répondre à ses missions et compétences demandées.':'Complétez les informations essentielles pour créer votre CV.';
 const aiLabel=mode==='import'?'Analyser et améliorer mon CV':mode==='tailor'?'Créer mon CV ciblé':'Créer mon CV';
 const tailorPanel=mode==='tailor'?'<section class="cv-tailor-target"><div class="cv-tailor-heading"><span class="cv-tailor-number">01</span><div><strong>Quelle offre voulez-vous viser ?</strong><p>Le CV sera adapté à cette annonce, pas simplement renommé.</p></div></div><label class="field">Choisir une offre déjà consultée<select id="ai-target-offer"><option value="">Sélectionner une offre…</option>'+cvJobOptions.map(j=>'<option value="'+esc(j.id)+'" '+(String(j.id)===String(state.aiTargetJobId)?'selected':'')+'>'+esc(j.title)+' · '+esc(j.company||j.location||'Offre')+'</option>').join('')+'</select></label><div class="cv-tailor-manual"><label class="field">Intitulé exact du poste<input id="ai-target-job" type="text" value="'+esc(target)+'" placeholder="Ex. Technicien support informatique" /></label><label class="field">Entreprise (facultatif)<input id="ai-target-company" type="text" value="'+esc(state.aiTargetCompany||'')+'" placeholder="Nom de l’entreprise" /></label></div><label class="field">Missions et compétences demandées dans l’annonce<textarea id="ai-job-description" rows="5" placeholder="Collez ici le texte de l’annonce : missions, compétences, outils, profil recherché…">'+esc(state.aiJobDescription||'')+'</textarea></label><p class="cv-tailor-note">L’IA compare l’annonce à votre CV de base, fait remonter les expériences pertinentes, adapte le résumé professionnel et prépare une lettre de motivation. Elle n’ajoute aucun diplôme ni aucune expérience que vous n’avez pas.</p></section>':'';

 const contact=[c.city,c.email,c.phone].filter(x=>String(x||'').trim());
 const skills=String(c.skills||'').split(/[\n,;·•]+/).map(x=>x.trim()).filter(Boolean);
 const cvSection=(heading,content,cls='')=>content?'<section class="cv-section '+cls+'"><h3>'+heading+'</h3><div class="cv-section-content">'+content+'</div></section>':'';
 const empty=(v,label)=>String(v||'').trim()?esc(v):'<span class="cv-empty-hint">'+label+'</span>';
 return intro('ATELIER CV · VOTRE HISTOIRE','Un CV clair, prêt à évoluer.','Créez votre CV une seule fois, puis adaptez-le à chaque candidature sans jamais déformer votre parcours.')
 +'<section class="cv-start-panel"><div class="cv-start-heading"><div><span class="eyebrow">PAR OÙ COMMENCER ?</span><h2>Choisissez votre point de départ</h2><p>Vous pouvez changer de méthode à tout moment. Votre CV de base reste sauvegardé.</p></div><span class="cv-start-spark">✦</span></div><div class="cv-mode-grid">'+modeButton('import','J’ai déjà un CV','Importer un PDF et l’améliorer','↥')+modeButton('create','Créer mon CV','Partir de mes informations','✎')+modeButton('tailor','Cibler une offre','Créer une version adaptée à un emploi','◎')+'</div><p class="cv-mode-explain">'+modeIntro+'</p></section>'
 +cvVersionsPanel()
  +tailorPanel
 +'<section class="cv-ai-panel"><div class="cv-ai-head"><div><span class="eyebrow">VOTRE CV</span><h2>'+aiLabel+'</h2><p>'+(mode==='tailor'?'Votre CV de base est la source. La version ciblée sera enregistrée à part.':'Créez un CV professionnel pour présenter votre parcours et décrocher un emploi.')+'</p></div><span class="cv-ai-spark">✧</span></div>'
 +(mode==='import'?'<div class="cv-upload-box cv-upload-large"><div><strong>Importer mon CV (PDF)</strong><p>'+(state.profile.cv_filename?'Fichier : '+esc(state.profile.cv_filename)+(state.cvPdfText?' · texte extrait prêt':''):'PDF avec texte sélectionnable · 10 Mo maximum')+'</p></div><input id="cv-upload" type="file" accept="application/pdf,.pdf" /><small class="cv-privacy-note">Le texte de votre CV est analysé directement sur votre appareil. Il n’est pas envoyé à une API d’IA.</small></div>': '')
 +(state.cvGenerated&&mode!=='tailor'?'':'<div class="cv-ai-fields cv-input-fields">'+field('Nom et prénom','name',c.name)+field('Métier recherché','role',c.role)+field('Ville','city',c.city)+field('E-mail','email',c.email,'email')+field('Téléphone','phone',c.phone)+area('Présentation','summary',c.summary)+area('Expérience professionnelle','experience',c.experience)+area('Formation et diplômes','education',c.education)+area('Compétences','skills',c.skills)+area('Langues (précisez le niveau)','languages',c.languages||'')+area('Outils et logiciels maîtrisés','tools',c.tools||'')+area('Réalisations ou projets concrets','achievements',c.achievements||'')+area('Centres d’intérêt (facultatif)','interests',c.interests||'')+'</div>')
 +'<div class="cv-design-settings"><div><span class="eyebrow">PERSONNALISATION VISUELLE</span><strong>Quel style souhaitez-vous pour votre CV ?</strong><p>Choisissez une direction graphique et décrivez votre idée à l’IA. Vous pouvez changer le style même après la création.</p></div><label class="field">Style du CV<select data-cv="design"><option value="minimal" '+((c.design||'minimal')==='minimal'?'selected':'')+'>Minimaliste noir & blanc</option><option value="navy" '+(c.design==='navy'?'selected':'')+'>Élégant bleu nuit</option><option value="beige" '+(c.design==='beige'?'selected':'')+'>Éditorial beige & brun</option><option value="blue" '+(c.design==='blue'?'selected':'')+'>Moderne bleu électrique</option><option value="violet" '+(c.design==='violet'?'selected':'')+'>Créatif violet</option><option value="terracotta" '+(c.design==='terracotta'?'selected':'')+'>Chaleureux terracotta</option></select></label>'+area('Décrivez le design que vous imaginez (facultatif)','designNotes',c.designNotes||'')+'</div>'+'<div class="cv-ai-actions"><button class="button button-green" data-action="generate-ai-cv" '+(state.aiBusy?'disabled':'')+'>'+(state.aiBusy?'Votre CV est en préparation…':'✧ '+aiLabel)+'</button><small>Traitement sur votre appareil · le modèle est téléchargé lors de la première utilisation.</small></div>'+(state.aiBusy?'<div class="cv-loading-card" id="cv-ai-progress" role="status" aria-live="polite"><span class="cv-loading-spinner" aria-hidden="true"></span><div><strong>Création de votre CV en cours</strong><p>'+esc(state.aiProgress||'Préparation du document…')+'</p><small>Ne fermez pas cette page. Le CV apparaîtra automatiquement dès qu’il sera prêt.</small></div></div>':'')
 +(state.aiCoverLetter?'<div class="cv-ai-letter"><div><strong>Lettre de motivation</strong><button class="button button-outline button-small" data-action="copy-ai-letter">Copier la lettre</button></div><p>'+esc(state.aiCoverLetter)+'</p></div>':'')+'</section>'

 +'<section class="cv-result-area"><div class="cv-result-toolbar"><div><span class="eyebrow">'+(mode==='tailor'?'VERSION CIBLÉE · '+esc(target||'OFFRE À PRÉCISER'):'VOTRE DOCUMENT')+'</span><strong>'+(state.cvGenerated?(mode==='tailor'?'CV adapté au poste · cliquez sur un texte pour le modifier':'Votre CV est prêt · cliquez sur un texte pour le modifier'):'Aperçu de votre CV')+'</strong></div><div class="cv-result-actions"><button class="button button-light" data-action="reset-cv">Effacer / recommencer</button><button class="button button-dark" data-action="print-cv">Exporter en PDF ↗</button></div></div><article class="cv-paper cv-paper-modern cv-theme-'+esc(c.design||"minimal")+'"><header class="cv-resume-header"><div class="cv-resume-identity"><div><h1 contenteditable="'+(state.cvGenerated?'true':'false')+'" data-cv-edit="name" spellcheck="false">'+empty(c.name,'Votre nom et prénom')+'</h1><h2 contenteditable="'+(state.cvGenerated?'true':'false')+'" data-cv-edit="role" spellcheck="false">'+empty(c.role,'Intitulé du poste recherché')+'</h2></div><div class="cv-resume-contact"><span contenteditable="'+(state.cvGenerated?'true':'false')+'" data-cv-edit="city">'+empty(c.city,'Ville')+'</span><span contenteditable="'+(state.cvGenerated?'true':'false')+'" data-cv-edit="email">'+empty(c.email,'E-mail')+'</span><span contenteditable="'+(state.cvGenerated?'true':'false')+'" data-cv-edit="phone">'+empty(c.phone,'Téléphone')+'</span></div></div></header>'
 +'<div class="cv-resume-body"><main class="cv-resume-main"><section class="cv-section"><h3>PROFIL</h3><div class="cv-section-content cv-editable" contenteditable="'+(state.cvGenerated?'true':'false')+'" data-cv-edit="summary">'+empty(c.summary,'Votre présentation professionnelle')+'</div></section><section class="cv-section"><h3>EXPÉRIENCE</h3><div class="cv-section-content cv-editable" contenteditable="'+(state.cvGenerated?'true':'false')+'" data-cv-edit="experience">'+empty(c.experience,'Vos expériences et missions')+'</div></section><section class="cv-section"><h3>FORMATION</h3><div class="cv-section-content cv-editable" contenteditable="'+(state.cvGenerated?'true':'false')+'" data-cv-edit="education">'+empty(c.education,'Vos diplômes et formations')+'</div></section><section class="cv-section"><h3>COMPÉTENCES</h3><div class="cv-section-content cv-editable" contenteditable="'+(state.cvGenerated?'true':'false')+'" data-cv-edit="skills">'+empty(c.skills,'Vos compétences')+'</div></section>'+[['LANGUES','languages'],['OUTILS & LOGICIELS','tools'],['RÉALISATIONS','achievements'],['CENTRES D’INTÉRÊT','interests']].map(([label,key])=>String(c[key]||'').trim()?'<section class="cv-section"><h3>'+label+'</h3><div class="cv-section-content cv-editable" contenteditable="'+(state.cvGenerated?'true':'false')+'" data-cv-edit="'+key+'">'+esc(c[key])+'</div></section>':'').join('')+'</main></div></article><p class="preview-help">'+(state.cvGenerated?'Cliquez directement dans le CV pour modifier ou supprimer du texte. Vos changements sont enregistrés automatiquement.':'Remplissez vos informations ci-dessus puis lancez la création. Vous pourrez ensuite modifier chaque texte directement sur le CV.')+'</p></section>'


}
const BUSINESS_IDEAS=[
{id:'digital',title:'Visibilité numérique des petits commerces',category:'Numérique',interest:'digital',budget:'under100',time:'few',skills:['digital','organisation'],cost:'0 à 100 € pour un test simple',customer:'Commerces indépendants, artisans et petites associations',problem:'Des horaires, photos ou informations pratiques incomplets sur leurs pages publiques.',offer:'Un diagnostic de présence en ligne et une mise à jour des informations autorisées par le commerçant.',test:'Repérez 10 commerces dans votre secteur. Notez uniquement les informations publiques manquantes, puis demandez à 3 responsables si un diagnostic leur serait utile.',week:['Choisir une rue commerçante et observer 10 fiches publiques.','Préparer une grille de diagnostic d’une page.','Demander l’autorisation à 3 commerçants avant toute modification.','Présenter un exemple avant/après sans publier de données privées.','Proposer un test limité et demander un retour écrit.','Calculer le temps réellement passé par commerce.','Décider de poursuivre uniquement si un besoin et un prix sont confirmés.'],risks:'Ne jamais modifier une fiche sans autorisation. Ne pas promettre un meilleur classement Google ni un volume de clients.',halal:'Service numérique généraliste. Refuser les clients ou campagnes liés aux activités exclues par la charte MIZAN.'},
{id:'admin',title:'Assistance administrative non réglementée',category:'Services',interest:'services',budget:'under100',time:'few',skills:['organisation','relation'],cost:'0 à 100 € hors assurance et formalités éventuelles',customer:'Particuliers ou petites structures ayant besoin d’aide à l’organisation',problem:'Des démarches et documents difficiles à organiser ou à comprendre.',offer:'Aide matérielle à classer des documents, saisir des informations fournies et préparer des listes de pièces.',test:'Interrogez 5 personnes ou associations sur les tâches administratives simples qui leur prennent du temps.',week:['Lister précisément les tâches que vous savez réaliser.','Vérifier les limites légales et les activités réglementées.','Interroger 5 personnes sans collecter leurs documents personnels.','Définir une prestation très limitée et son prix test.','Faire un essai fictif avec des données inventées.','Demander un avis à une structure d’accompagnement.','Décider si la demande est réelle et le cadre conforme.'],risks:'Ne pas donner de conseil juridique, fiscal, financier ou social réglementé. Ne pas conserver de pièces d’identité, mots de passe ou dossiers sensibles sans cadre sécurisé adapté.',halal:'Prestation de soutien général. Exclure toute mission liée à des prêts à intérêts, banques conventionnelles ou activités interdites.'},
{id:'rental',title:'Location de petit matériel professionnel',category:'Services',interest:'services',budget:'100to500',time:'evenings',skills:['organisation','terrain'],cost:'À chiffrer : achat, stockage, entretien, assurance, transport et caution',customer:'Artisans, associations et particuliers d’un même secteur',problem:'Un besoin ponctuel d’équipement ne justifie pas toujours un achat.',offer:'Louer un équipement non réglementé, bien entretenu, avec contrat, état des lieux et consignes claires.',test:'Avant tout achat, interrogez 10 utilisateurs potentiels et demandez quel matériel ils louent déjà, à quelle fréquence et à quelles conditions.',week:['Choisir une seule famille de matériel et vérifier les règles applicables.','Comparer les offres de location déjà présentes dans la zone.','Interroger 10 clients potentiels sur leurs besoins réels.','Obtenir des devis d’assurance et de maintenance.','Calculer le seuil de rentabilité avec des hypothèses prudentes.','Tester l’intérêt avec une liste d’attente sans encaisser d’argent.','Acheter seulement après validation de la demande, des coûts et du cadre légal.'],risks:'Vérifier normes, sécurité, responsabilité, assurance, stockage, transport, caution et droit de louer. Éviter les engins ou équipements réglementés sans expertise.',halal:'Activité de location à examiner matériel par matériel. Exclure les équipements destinés aux activités interdites et tout financement à intérêts.'},
{id:'tutoring',title:'Ateliers d’initiation au numérique',category:'Formation',interest:'learning',budget:'under100',time:'few',skills:['digital','relation'],cost:'0 à 100 € si vous disposez déjà du matériel',customer:'Adultes débutants, associations ou petites équipes',problem:'Certaines personnes manquent de confiance pour utiliser les outils numériques du quotidien.',offer:'Atelier d’initiation sur un sujet précis : e-mail, visioconférence, classement de fichiers ou sécurité de base.',test:'Proposez un atelier découverte gratuit ou à prix symbolique à une association, après accord.',week:['Choisir un sujet maîtrisé et un public précis.','Écrire un programme de 45 minutes.','Demander à une association si le sujet intéresse son public.','Préparer un support avec des comptes fictifs.','Animer un test auprès de 3 à 5 participants.','Recueillir les retours et mesurer les difficultés.','Adapter le contenu avant de proposer une offre payante.'],risks:'Ne jamais demander les mots de passe des participants ni manipuler leurs comptes personnels. Ne pas promettre de certification ou de résultat professionnel.',halal:'Formation numérique générale, sans promotion de produits ou services exclus.'},
{id:'repair',title:'Réparation et remise en état de petits objets',category:'Commerce & services',interest:'commerce',budget:'100to500',time:'evenings',skills:['terrain','organisation'],cost:'À chiffrer : outils, pièces, consommables, assurance et gestion des déchets',customer:'Habitants et petits commerces proches',problem:'Certains objets simples sont remplacés faute de diagnostic ou de réparation accessible.',offer:'Diagnostic transparent et réparation de petits objets dans un périmètre de compétence maîtrisé.',test:'Demandez à 10 personnes quels objets elles ont récemment jetés ou remplacés et pourquoi.',week:['Choisir uniquement les objets que vous savez réparer sans risque.','Vérifier les obligations, garanties et règles de sécurité.','Interroger 10 personnes sur les réparations recherchées.','Chiffrer pièces, temps et frais fixes.','Faire un test sur un objet personnel ou fictif.','Demander un avis à un réparateur expérimenté.','Ne proposer que les réparations maîtrisées et assurables.'],risks:'Attention à l’électricité, batteries, appareils sous garantie, déchets et responsabilité. Ne jamais intervenir sur un équipement dangereux sans qualification.',halal:'Réparation généraliste. Refuser les équipements servant directement à des activités exclues.'},
{id:'photo',title:'Photos de produits pour petites entreprises',category:'Création',interest:'digital',budget:'under100',time:'evenings',skills:['digital','relation'],cost:'0 à 100 € pour un test sans achat important',customer:'Artisans, boutiques et vendeurs de produits autorisés',problem:'Des produits sont difficiles à présenter clairement avec des photos de mauvaise qualité.',offer:'Une petite série de photos simples, avec lumière naturelle et livraison convenue.',test:'Créer 3 exemples avec vos propres objets, puis demander à 5 commerçants si le rendu répond à un besoin.',week:['Créer un mini-portfolio avec vos propres objets.','Définir les formats et le nombre de retouches inclus.','Contacter 5 commerces dont l’activité est compatible.','Proposer un essai limité avec accord écrit.','Chronométrer prise de vue et retouches.','Calculer un prix qui couvre le temps et les frais.','Continuer seulement si des clients confirment leur intérêt.'],risks:'Obtenir l’autorisation avant de photographier ou publier. Respecter les droits à l’image, marques, données et conditions des plateformes.',halal:'Ne photographier ni promouvoir des produits ou activités exclus par la charte.'},
{id:'organize',title:'Organisation et rangement de petits espaces',category:'Services',interest:'services',budget:'under100',time:'few',skills:['organisation','terrain'],cost:'0 à 100 € hors transport et assurance',customer:'Particuliers et petites structures',problem:'Des espaces de rangement encombrés font perdre du temps au quotidien.',offer:'Une séance de tri et d’organisation selon les consignes du client, sans jeter ni déplacer d’objet sans accord.',test:'Demandez à 5 personnes quelles zones de leur logement ou local leur posent le plus de difficultés.',week:['Définir le périmètre exact de la prestation.','Créer une méthode simple et réversible.','Interroger 5 clients potentiels.','Tester sur un espace personnel.','Obtenir un accord écrit pour un premier essai.','Mesurer le temps, les frais et la satisfaction.','Vérifier assurance et formalités avant commercialisation.'],risks:'Respect de la vie privée, objets de valeur, sécurité et assurance. Ne pas proposer de débarras ou traitement spécialisé sans vérifier les obligations.',halal:'Service domestique généraliste, sans intervention liée à une activité exclue.'}
];
function businessPage(){
 const f=state.businessFilters;
 const selected=BUSINESS_IDEAS.find(x=>x.id===state.businessSelected);
 const results=state.businessResults.map(id=>BUSINESS_IDEAS.find(x=>x.id===id)).filter(Boolean);
 const resultHtml=results.length?'<section class="business-results" id="business-results"><div class="section-heading"><div><span class="eyebrow">PISTES COMPATIBLES AVEC VOS CONTRAINTES</span><h2>À tester dans votre secteur</h2><p>Ce classement compare vos critères aux caractéristiques des idées. Il ne mesure pas la demande locale ni la rentabilité.</p></div><span class="explore-pill">'+results.length+' pistes</span></div><div class="signal-grid">'+results.map((idea,i)=>'<article class="panel signal-card"><span class="signal-category">'+esc(idea.category)+'</span><span class="explore-pill">PISTE '+(i+1)+'</span><h3>'+esc(idea.title)+'</h3><div class="signal-area">⌖ '+esc(f.city||'Votre secteur')+'</div><p>'+esc(idea.problem)+'</p><div class="signal-detail"><span>Test de départ</span><strong>'+esc(idea.test)+'</strong></div><div class="business-card-actions"><button class="button button-outline" data-business-detail="'+idea.id+'">Voir le plan sur 7 jours ↗</button><button class="save-button '+(state.businessSaved.has(idea.id)?'is-saved':'')+'" data-business-save="'+idea.id+'" aria-label="Enregistrer cette idée">'+(state.businessSaved.has(idea.id)?'♥':'♡')+'</button></div></article>').join('')+'</div></section>':'';
 const plan=selected?'<section class="panel business-plan" id="business-plan"><div class="business-plan-head"><div><span class="eyebrow">MIZAN · PLAN DE VALIDATION</span><h2>'+esc(selected.title)+'</h2><p>Zone de test : '+esc(f.city||'à préciser')+' · Coût indicatif : '+esc(selected.cost)+'</p></div><button class="button button-outline" data-business-save="'+selected.id+'">'+(state.businessSaved.has(selected.id)?'♥ Idée enregistrée':'♡ Enregistrer l’idée')+'</button></div><div class="business-plan-grid"><div><h3>Le besoin à vérifier</h3><p>'+esc(selected.problem)+'</p><h3>Clients à interroger</h3><p>'+esc(selected.customer)+'</p><h3>Votre première offre</h3><p>'+esc(selected.offer)+'</p><h3>Premier test terrain</h3><p>'+esc(selected.test)+'</p></div><div class="business-guard"><strong>Points de vigilance</strong><p>'+esc(selected.risks)+'</p><strong>Compatibilité avec la charte MIZAN</strong><p>'+esc(selected.halal)+'</p><p class="business-disclaimer">Une idée n’est pas automatiquement validée halal. Vérifiez les clients, les fournisseurs, les produits, le financement et les missions exactes avant de lancer.</p></div></div><div class="business-week"><h3>Votre feuille de route sur 7 jours</h3>'+selected.week.map((x,i)=>'<label><input type="checkbox" data-business-check="'+selected.id+':'+i+'" '+(state.businessChecks[selected.id+':'+i]?'checked':'')+'/><span><b>Jour '+(i+1)+'</b>'+esc(x)+'</span></label>').join('')+'</div><section class="business-calculator"><div><span class="eyebrow">CALCULATEUR DE TEST</span><h3>Combien de ventes pour couvrir vos frais ?</h3><p>Entrez vos propres hypothèses. Le calcul est volontairement simplifié et ne remplace pas un prévisionnel comptable.</p></div><div class="business-calc-fields"><label>Frais fixes mensuels (€)<input type="number" min="0" step="0.01" id="business-fixed" data-business-calc="fixed" value="'+esc(state.businessCalc.fixed)+'"/></label><label>Prix facturé par vente (€)<input type="number" min="0" step="0.01" id="business-price" data-business-calc="price" value="'+esc(state.businessCalc.price)+'"/></label><label>Coût variable par vente (€)<input type="number" min="0" step="0.01" id="business-variable" data-business-calc="variable" value="'+esc(state.businessCalc.variable)+'"/></label><button class="button button-dark" data-action="calculate-business">Calculer mon seuil ↗</button></div><div class="business-calc-result">'+(state.businessCalcResult?state.businessCalcResult.error?'<strong>Calcul impossible</strong><p>'+esc(state.businessCalcResult.error)+'</p>':'<strong>'+state.businessCalcResult.units+' vente(s) / mois</strong><p>Marge sur coût variable : '+state.businessCalcResult.margin.toFixed(2)+' € par vente · Chiffre d’affaires au seuil : '+state.businessCalcResult.revenue.toFixed(2)+' € / mois.</p>':'Renseignez vos frais fixes, votre prix et vos coûts variables pour obtenir un seuil indicatif.')+'</div><small>Hors TVA, impôts, cotisations, rémunération, investissements, frais exceptionnels et temps non facturé. Un résultat positif ne prouve pas qu’il existe des clients.</small></section><div class="business-plan-foot"><button class="button button-dark" data-action="business-reset-checks">Réinitialiser la checklist</button><span>Progression enregistrée sur cet appareil.</span></div></section>':'';
 return intro('BUSINESS RADAR · ENTREPRENDRE','Passez de l’idée au terrain.','Repérez un besoin, testez-le à petite échelle et ne dépensez pas avant d’avoir des retours concrets.')+
 '<section class="business-hero"><div><span class="eyebrow">MIZAN · RADAR DES OPPORTUNITÉS</span><h2>Une bonne activité commence par un besoin réel.</h2><p>Le radar ne prétend pas connaître la demande d’un quartier sans enquête. Il vous aide à choisir une piste et à vérifier vous-même si des clients sont prêts à payer.</p><div class="business-hero-tags"><span>✓ Activités compatibles avec la charte</span><span>⌖ Validation locale</span><span>↗ Test avant investissement</span></div></div><div class="hero-orbit"><div class="hero-core">M</div><span class="orbit-label label-one">Observer</span><span class="orbit-label label-two">Interroger</span><span class="orbit-label label-three">Tester</span></div></section>'+
 '<section class="panel business-finder"><div class="business-finder-head"><div><span class="eyebrow">RADAR PERSONNALISÉ</span><h2>Quelles opportunités sont réalistes pour vous ?</h2><p>Indiquez vos moyens et votre zone. Les résultats sont des pistes à valider, pas des offres de marché.</p></div><span class="explore-pill">ATELIER À IDÉES MIZAN</span></div><div class="business-filters"><label class="field">Votre ville / secteur<input id="business-city" maxlength="80" value="'+esc(f.city)+'" placeholder="Ex. Bobigny, Pantin..."/></label><label class="field">Budget de test<select id="business-budget"><option value="under100" '+(f.budget==='under100'?'selected':'')+'>Moins de 100 €</option><option value="100to500" '+(f.budget==='100to500'?'selected':'')+'>100 à 500 €</option><option value="500plus" '+(f.budget==='500plus'?'selected':'')+'>500 à 2 000 €</option></select></label><label class="field">Temps disponible<select id="business-time"><option value="few" '+(f.time==='few'?'selected':'')+'>Quelques heures / semaine</option><option value="evenings" '+(f.time==='evenings'?'selected':'')+'>Soirs et week-ends</option><option value="full" '+(f.time==='full'?'selected':'')+'>Temps plein</option></select></label><label class="field">Domaine qui vous attire<select id="business-interest"><option value="services" '+(f.interest==='services'?'selected':'')+'>Services</option><option value="digital" '+(f.interest==='digital'?'selected':'')+'>Numérique / création</option><option value="commerce" '+(f.interest==='commerce'?'selected':'')+'>Commerce / réparation</option><option value="learning" '+(f.interest==='learning'?'selected':'')+'>Formation</option><option value="all" '+(f.interest==='all'?'selected':'')+'>Peu importe</option></select></label><label class="field">Votre point fort<select id="business-skill"><option value="organisation" '+(f.skill==='organisation'?'selected':'')+'>Organisation</option><option value="digital" '+(f.skill==='digital'?'selected':'')+'>Informatique / numérique</option><option value="relation" '+(f.skill==='relation'?'selected':'')+'>Relationnel</option><option value="terrain" '+(f.skill==='terrain'?'selected':'')+'>Travail manuel / terrain</option><option value="none" '+(f.skill==='none'?'selected':'')+'>Je ne sais pas encore</option></select></label><button class="button button-dark" data-action="generate-business">Trouver mes pistes ↗</button></div></section>'+
 resultHtml+plan+
 '<section class="panel business-method"><div><span class="eyebrow">LA MÉTHODE MIZAN</span><h2>Ne confondez pas une idée intéressante et un marché rentable.</h2><p>Avant d’acheter du matériel, de louer un local ou de créer une société, vérifiez trois choses : un problème réel, des clients identifiables et un prix qui couvre vos coûts.</p></div><div class="business-method-steps"><div><b>01</b><span><strong>Observer</strong>Regardez les offres déjà présentes et les besoins mal servis.</span></div><div><b>02</b><span><strong>Questionner</strong>Interrogez de vrais clients sur leurs pratiques et leurs dépenses actuelles.</span></div><div><b>03</b><span><strong>Calculer</strong>Intégrez temps, charges, assurance, transport, taxes et entretien.</span></div><div><b>04</b><span><strong>Décider</strong>Ne lancez que si le cadre légal, la charte et les chiffres tiennent.</span></div></div></section>'+
 '<section class="business-saved"><div><span class="eyebrow">VOTRE CARNET</span><h2>Idées enregistrées</h2><p>'+state.businessSaved.size+' idée(s) sauvegardée(s) sur cet appareil.</p></div><div class="business-saved-list">'+(state.businessSaved.size?[...state.businessSaved].map(id=>BUSINESS_IDEAS.find(x=>x.id===id)).filter(Boolean).map(x=>'<button class="button button-outline" data-business-detail="'+x.id+'">'+esc(x.title)+' ↗</button>').join(''):'<span>Aucune idée enregistrée pour le moment.</span>')+'</div></section>'+
 '<p class="business-disclaimer">Les pistes et coûts affichés sont des hypothèses pédagogiques, pas des études de marché, des devis ou des prévisions de revenus. Vérifiez les obligations légales, assurances, autorisations, fiscalité et la conformité à la charte MIZAN avant toute activité.</p>';
}
async function loadServiceListings(){
 state.serviceLoading=true;
 const {data,error}=await supabase.from('service_listings').select('id,owner_id,title,category,description,city,service_area,price_text,contact_phone,contact_email,status,created_at').in('status',['published','paused']).order('created_at',{ascending:false}).limit(150);
 state.serviceLoading=false;
 if(error){console.warn('MIZAN services:',error.message);return}
 state.serviceListings=data||[];
}
function servicesPage(){
 const categories=['Tous les services',...serviceCategories];
 const rows=state.serviceListings.filter(x=>(state.serviceCategory==='Tous les services'||x.category===state.serviceCategory)&&(!state.searchLocation||String(x.city||'').toLowerCase().includes(state.searchLocation.toLowerCase())||String(x.service_area||'').toLowerCase().includes(state.searchLocation.toLowerCase())));
 const active=premiumIsActive();
 return intro('MIZAN · SERVICES','Trouvez un indépendant près de chez vous.','Déménageurs, artisans, aide à domicile et auto-entrepreneurs : découvrez les services proposés près de votre ville.')+
 '<section class="services-toolbar"><div class="services-toolbar-title"><span class="service-brand-mark">'+serviceIcon+'</span><div><span class="eyebrow">ANNONCES DE SERVICES</span><h2>Les indépendants du quartier</h2><p>Artisans, dépannage, chantier et services à domicile près de chez vous.</p><small class="service-expiry-note">Votre annonce reste en ligne tant que vous le souhaitez. Vous pouvez la mettre en pause ou la supprimer.</small></div></div><button class="button button-green" data-action="service-publish">＋ Publier mon annonce</button></section>'+
 '<div class="services-filters"><label class="field">Ville<input id="service-city-filter" value="'+esc(state.searchLocation||state.profile.city||'Paris')+'" placeholder="Paris, Bobigny…" /></label><label class="field">Catégorie<select id="service-category-filter">'+categories.map(c=>'<option '+(state.serviceCategory===c?'selected':'')+'>'+esc(c)+'</option>').join('')+'</select></label><button class="button button-light" data-action="service-filter">Rechercher</button></div>'+
 '<div class="service-listings">'+(rows.length?rows.map(x=>'<article class="service-card"><div class="service-card-heading"><span class="service-category-pill">'+esc(x.category)+'</span><span class="service-city">⌖ '+esc(x.city)+(x.service_area?' · '+esc(x.service_area):'')+'</span></div><h3>'+esc(x.title)+'</h3><p>'+esc(x.description)+'</p><div class="service-card-bottom"><strong>'+esc(x.price_text||'Tarif à convenir')+'</strong><div>'+(x.contact_phone?'<a class="button button-light" href="tel:'+esc(x.contact_phone.replace(/[^+\\d]/g,''))+'">Appeler le prestataire</a>':'')+(x.contact_email?'<a class="button button-green" href="mailto:'+esc(x.contact_email)+'">Contacter</a>':'')+'</div></div>'+(state.user&&x.owner_id===state.user.id?'<div class="service-owner-actions"><span>Votre annonce · '+(x.status==='paused'?'En pause':'En ligne')+'</span><button class="button button-light button-small" data-service-edit="'+esc(x.id)+'">Modifier</button><button class="button button-light button-small" data-service-toggle="'+esc(x.id)+'" data-service-status="'+esc(x.status)+'">'+(x.status==='paused'?'Remettre en ligne':'Mettre en pause')+'</button><button class="button button-light button-small" data-service-delete="'+esc(x.id)+'">Supprimer</button></div>':'')+'</article>').join(''):'<div class="empty-state roomy"><strong>'+(state.serviceLoading?'Chargement des annonces…':'Pas encore d’annonce dans cette recherche.')+'</strong><p>Les annonces publiées restent visibles. Le prestataire peut les mettre en pause ou les supprimer à tout moment.</p></div>')+'</div>'+
 '<section class="services-publish-panel" id="service-publish-panel"><div><span class="eyebrow">POUR LES INDÉPENDANTS</span><h2>Fais connaître tes services.</h2><p>Une annonce claire avec ton métier, ta ville, tes tarifs et tes coordonnées.</p><ul><li>Annonce visible dans la rubrique Services</li><li>Contact direct avec les personnes intéressées</li><li>Modification ou suppression depuis ton compte</li></ul></div><div class="services-subscription-card"><span class="eyebrow">MIZAN PREMIUM</span><strong>9,99 € <small>/ mois</small></strong><p>Publie tes annonces de services avec ton abonnement Premium : déménagement, ménage, bricolage, jardinage, livraison, informatique et plus encore.</p>'+(active?'<button class="button button-green" data-action="service-publish">Créer mon annonce</button>':'<button class="button button-green" data-page="premium">Découvrir Premium</button>')+'</div></section>';
}
async function submitServiceListing(form){
 if(!state.user){state.authMode='signin';state.modal='auth';render();toast('Connectez-vous pour publier une annonce.');return}
 if(!premiumIsActive()){state.page='premium';render();toast('La publication de services est réservée à MIZAN Premium.');return}
 const f=new FormData(form),title=String(f.get('title')||'').trim(),category=String(f.get('category')||''),description=String(f.get('description')||'').trim(),city=String(f.get('city')||'').trim(),phone=String(f.get('phone')||'').trim(),email=String(f.get('email')||'').trim();
 if(isBlockedActivity([title,category,description].join(' '))){toast('Cette annonce semble contraire à la charte MIZAN.');return}
 if(!phone&&!email){toast('Ajoutez au moins un moyen de contact.');return}
 const payload={title,category,description,city,service_area:String(f.get('area')||'').trim(),price_text:String(f.get('price')||'').trim(),contact_phone:phone,contact_email:email,};
 const button=form.querySelector('button[type="submit"]');if(button)button.disabled=true;
 const query=state.serviceEditingId?supabase.from('service_listings').update(payload).eq('id',state.serviceEditingId).eq('owner_id',state.user.id):supabase.from('service_listings').insert({...payload,owner_id:state.user.id,status:'published'});
 const {error}=await query;
 if(error){if(button)button.disabled=false;toast('Enregistrement impossible : '+error.message);return}
 state.serviceEditingId='';await loadServiceListings();render();toast('Ton annonce de service a été enregistrée.');
}
function servicePublishModal(){
 const item=state.serviceListings.find(x=>x.id===state.serviceEditingId);
 const val=k=>esc(item?.[k]||'');
 return '<div class="modal-backdrop" data-close><section class="modal-card service-modal" role="dialog" aria-modal="true"><button class="modal-close" data-action="close">×</button><span class="eyebrow">MIZAN PREMIUM · SERVICES</span><h2>'+(item?'Modifier mon annonce':'Publier une annonce')+'</h2><p class="idea-lead">Présente ton activité et indique comment te contacter. Tes coordonnées seront visibles dans l’annonce.</p><form id="service-form" class="form-grid"><label class="field full-field">Titre de l’annonce<input name="title" required maxlength="100" value="'+val('title')+'" placeholder="Ex. Auto-entrepreneur déménageur à Paris" /></label><label class="field">Catégorie<select name="category">'+serviceCategories.map(x=>'<option '+((item?.category||'Déménagement')===x?'selected':'')+'>'+x+'</option>').join('')+'</select></label><label class="field">Ville<input name="city" required value="'+val('city')+'" placeholder="Paris" /></label><label class="field">Zone d’intervention<input name="area" value="'+val('service_area')+'" placeholder="Paris et petite couronne" /></label><label class="field">Tarif indicatif<input name="price" value="'+val('price_text')+'" placeholder="Ex. À partir de 40 €/h" /></label><label class="field">Téléphone<input name="phone" type="tel" value="'+val('contact_phone')+'" placeholder="06…" /></label><label class="field">E-mail<input name="email" type="email" value="'+val('contact_email')+'" placeholder="contact@…" /></label><label class="field full-field">Description<textarea name="description" rows="4" required minlength="20" placeholder="Présente ton expérience, les prestations proposées, tes disponibilités…">'+val('description')+'</textarea></label><label class="check-field full-field"><input type="checkbox" required '+(item?'checked':'')+' /> J’accepte que mes coordonnées soient affichées publiquement et je confirme que mon annonce respecte la charte MIZAN.</label><button class="button button-green full-width" type="submit">'+(item?'Enregistrer les modifications':'Publier mon annonce')+' ↗</button></form></section></div>';
}
function premiumPage(){
 const active=premiumIsActive();
 const selectable=state.jobs.filter(j=>j.charterStatus==='approved'&&employerApplicationUrl(j));
 const selected=selectable.filter(j=>state.campaignSelected.has(String(j.id)));
 const result=state.campaignResult;
 return intro('MIZAN PREMIUM · TON COPILOTE EMPLOI','Passe de la recherche à des candidatures solides.','Un CV ciblé pour chaque offre, des lettres personnalisées, plusieurs dossiers préparés ensemble, un recruteur vocal pour t’entraîner et tes candidatures à suivre. La recherche d’emploi reste gratuite.')+
 '<section class="premium-hero"><div><span class="eyebrow">MIZAN · OUTILS OPTIONNELS</span><h2>Un coach emploi dans ta poche.</h2><p>Pour 9,99 € par mois, prépare tes candidatures plus vite, améliore tes documents et entraîne-toi à l’entretien. Tu gardes toujours le contrôle de tes envois.</p><div class="premium-feature-list"><span>✓ CV et lettre de motivation adaptés à une offre avec l’IA</span><span>✓ Préparation de plusieurs dossiers en une seule fois</span><span>✓ Candidatures préparées, à valider sur le site du recruteur</span><span>✓ Pour les autres offres : lettre prête + formulaire direct de l’employeur</span><span>✓ Publication d’annonces de services : déménagement, ménage, bricolage, informatique, livraison…</span><span>✓ Coordonnées et zone d’intervention visibles pour les personnes intéressées</span></div></div><div class="premium-price"><span>ACCÈS AUX OUTILS</span><strong>9,99 €</strong><small>par mois · sans engagement</small>'+(active?'<b class="premium-active">✓ Accès actif</b>':'<button class="button button-green" data-action="subscribe-premium">Activer Premium · 9,99 €/mois ↗</button>')+(state.subscription?.stripe_customer_id?'<button class="button button-outline" data-action="manage-premium">Gérer mon abonnement</button>':'')+'</div></section>'+
 (!state.user?'<div class="premium-notice">Connecte-toi pour retrouver tes documents et tes campagnes. <button class="button button-outline" data-action="auth">Se connecter</button></div>':'<div class="premium-notice">Compte : '+esc(state.user.email||'connecté')+' · <button class="button button-outline" data-action="refresh-premium">Actualiser l’accès</button></div>')+
 '<section class="premium-value-grid"><article><span>01</span><strong>Un CV pour chaque offre</strong><p>Tu gardes ton CV de base et crées une version ciblée avec une lettre adaptée.</p></article><article><span>02</span><strong>Moins de répétitions</strong><p>Prépare jusqu’à 8 dossiers à la fois et garde la validation finale avant chaque candidature externe.</p></article><article><span>03</span><strong>Plus de visibilité locale</strong><p>Les indépendants peuvent publier leurs prestations et être contactés directement.</p></article></section>'+'<section class="premium-value-grid premium-ai-tools"><article><span>04</span><strong>Trouve-moi un travail</strong><p>MIZAN repère les offres examinées qui correspondent à ton objectif et prépare un CV et une lettre pour chacune.</p><button class="button button-outline button-small" data-page="find-work">Lancer ma recherche ↗</button></article><article><span>05</span><strong>Simulateur d’entretien IA</strong><p>Entraîne-toi avec un recruteur virtuel, reçois une évaluation de tes réponses et progresse question après question.</p><button class="button button-outline button-small" data-page="interview">M’entraîner ↗</button></article></section><section class="panel campaign-panel"><div class="campaign-head"><div><span class="eyebrow">01 · MULTI-POSTULATION</span><h2>Prépare jusqu’à 8 candidatures à la fois</h2><p>Un seul CV de référence, puis MIZAN prépare sur ton appareil un CV ciblé et une lettre pour chaque offre examinée. Les formulaires des sites employeurs s’ouvrent ensuite un par un : tu vérifies et tu valides chaque envoi.</p></div><span class="explore-pill">'+selected.length+' / 8 sélectionnées</span></div><div class="campaign-list">'+(selectable.length?selectable.map(j=>'<label class="campaign-row"><input type="checkbox" data-campaign-job value="'+esc(String(j.id))+'" '+(state.campaignSelected.has(String(j.id))?'checked':'')+'/><span><strong>'+esc(j.title)+'</strong><small>'+esc(j.company)+' · '+esc(j.city)+'</small></span><em>Formulaire employeur direct</em></label>').join(''):'<p>Aucune offre examinée avec un formulaire employeur direct n’est disponible pour cette sélection.</p>')+'</div><div class="campaign-actions"><label class="campaign-consent"><input id="campaign-consent" type="checkbox" '+(state.campaignConsent?'checked':'')+'/><span>J’autorise MIZAN à utiliser les informations de mon CV pour créer des versions ciblées et des lettres. Aucune candidature externe ne sera envoyée sans ma validation sur le site du recruteur.</span></label><button class="button button-green" data-action="launch-premium-campaign" '+(!active||!selected.length||selected.length>8||!state.user||!state.campaignConsent||state.campaignBusy?'disabled':'')+'>'+(state.campaignBusy?'Préparation en cours…':'✧ Préparer '+selected.length+' dossier(s)')+'</button><small>'+(state.campaignBusy?esc(state.campaignProgress||'Préparation des documents…')+' · Ne ferme pas cette page.':'Les documents sont préparés localement, sans appel à une API IA payante. Aucune candidature externe n’est envoyée sans ta validation sur le site de l’employeur.')+'</small></div></section>'+
 (result?'<section class="panel campaign-results"><div class="panel-heading"><div><span class="eyebrow">RÉSULTAT DE LA CAMPAGNE</span><h2>Vos dossiers sont prêts</h2></div></div>'+(result.sent?.length?'<div class="campaign-result-group"><strong>Déposés dans les espaces recruteurs MIZAN ('+result.sent.length+')</strong><ul>'+result.sent.map(x=>'<li>✓ '+esc(x.title)+' · '+esc(x.company)+'</li>').join('')+'</ul></div>':'')+(result.prepared?.length?'<div class="campaign-result-group"><strong>À envoyer sur le site employeur ('+result.prepared.length+')</strong>'+result.prepared.map((x,i)=>'<article class="prepared-application"><div><b>'+esc(x.title)+'</b><small>'+esc(x.company)+' · '+(x.status==='sent'?'Candidature marquée envoyée':'À envoyer')+'</small></div><div class="prepared-cv-summary"><strong>CV ciblé · '+esc(x.cv?.role||x.title)+'</strong><p>'+esc(x.cv?.summary||'Profil adapté à cette offre.')+'</p></div><textarea readonly rows="6">'+esc(x.coverLetter)+'</textarea><div class="prepared-actions"><button class="button button-outline button-small" data-campaign-cv="'+i+'">Voir le CV ciblé</button>'+(x.status==='sent'?'':'<button class="button button-outline button-small" data-campaign-sent="'+i+'">Marquer envoyée</button>')+'<button class="button button-outline button-small" data-copy-letter="'+esc(x.coverLetter)+'">Copier la lettre</button><button class="button button-dark button-small" data-open-apply="'+esc(x.applyUrl)+'" data-track-job="'+esc(x.id)+'">Ouvrir le formulaire employeur ↗</button></div></article>').join('')+'</div>':'')+(result.failed?.length?'<div class="campaign-result-group"><strong>Non préparés</strong><ul>'+result.failed.map(x=>'<li>'+esc(x.reason)+'</li>').join('')+'</ul></div>':'')+'</section>':'')+
 '<section class="panel premium-kit-panel"><div class="panel-heading"><div><span class="eyebrow">02 · CV DE BASE</span><h2>Construis ton CV de référence</h2><p>Renseigne ton parcours une fois. Le CV IA Premium pourra ensuite créer une version réellement adaptée à chaque offre.</p></div><span class="premium-kit-icon">✧</span></div><div class="premium-kit-empty">Ton CV et ta lettre restent sous ton contrôle : relis chaque proposition avant de l’utiliser.</div><button class="button button-dark" data-page="cv">Ouvrir mon CV ↗</button></section>'+
 '<section class="panel premium-kit-panel"><div class="panel-heading"><div><span class="eyebrow">03 · ESPACE SERVICES</span><h2>Présente ton activité sur MIZAN</h2><p>Publie une annonce avec ton métier, ta ville, ta zone d’intervention, tes tarifs et tes coordonnées. Les particuliers peuvent te contacter directement.</p></div><span class="premium-kit-icon">⌂</span></div><div class="premium-kit-empty">Idéal pour les indépendants et auto-entrepreneurs : déménagement, ménage, petits travaux, montage de meubles, jardinage, livraison, informatique et transport. Chaque annonce doit respecter la charte MIZAN.</div><button class="button button-dark" data-page="services">Découvrir les services ↗</button></section>'+
 '<p class="business-disclaimer">Les candidatures envoyées via MIZAN sont déposées dans l’espace recruteur de l’employeur partenaire. Pour les autres annonces, MIZAN prépare les documents mais tu dois terminer l’envoi sur le site officiel de l’employeur. Les sites tiers exigent parfois des questions et consentements propres à leur formulaire.</p>';
}

function findWorkPage(){
 const matches=state.findWorkMatches||[],selected=state.findWorkSelected||new Set(),prepared=state.findWorkPrepared||[];
 return intro('MIZAN PREMIUM · ACCOMPAGNEMENT','Trouve-moi un travail.','Définis le poste que tu recherches. MIZAN repère les offres déjà examinées, compare ton profil et prépare des dossiers personnalisés. Tu gardes toujours la décision finale.')
 +'<section class="panel find-work-search"><div class="panel-heading"><div><span class="eyebrow">01 · TON OBJECTIF</span><h2>Quel emploi recherches-tu ?</h2><p>Le moteur utilise ton CV de base et les offres disponibles dans MIZAN.</p></div></div><div class="find-work-fields"><label class="field">Métier recherché<input id="find-work-role" value="'+esc(state.findWorkQuery||state.cvBase.role||'')+'" placeholder="Ex. Technicien support informatique"/></label><label class="field">Ville ou zone<input id="find-work-city" value="'+esc(state.findWorkCity||state.profile.city||'Paris')+'" placeholder="Paris, Bobigny…"/></label><button class="button button-green" data-action="find-work-search" '+(state.findWorkBusy?'disabled':'')+'>'+(state.findWorkBusy?'Recherche en cours…':'Trouver des offres compatibles ↗')+'</button></div><p class="find-work-note">Seules les annonces marquées comme examinées selon la charte MIZAN sont proposées ici. Les annonces partenaires non vérifiées ne sont pas présentées comme halal.</p></section>'
 +'<section class="panel find-work-results"><div class="panel-heading"><div><span class="eyebrow">02 · OPPORTUNITÉS</span><h2>Les offres qui correspondent à ton profil</h2><p>'+matches.length+' offre(s) compatibles · sélectionne jusqu’à 5 offres pour préparer tes dossiers.</p></div><span class="explore-pill">'+selected.size+' / 5 choisies</span></div>'
 +(matches.length?'<div class="find-work-list">'+matches.map(j=>'<label class="find-work-row"><input type="checkbox" data-find-job value="'+esc(String(j.id))+'" '+(selected.has(String(j.id))?'checked':'')+' '+(!selected.has(String(j.id))&&selected.size>=5?'disabled':'')+'/ ><span><strong>'+esc(j.title)+'</strong><small>'+esc(j.company)+' · '+esc(j.city||'Lieu à préciser')+' · '+esc(contractDisplay(j))+'</small><em>'+esc(j.activity||'Secteur examiné')+'</em></span><b>'+esc(j.salary||'Salaire non communiqué')+'</b></label>').join('')+'</div><div class="find-work-actions"><button class="button button-green" data-action="prepare-find-work" '+(!premiumIsActive()||!selected.size||state.findWorkPrepareBusy?'disabled':'')+'>'+(state.findWorkPrepareBusy?'Préparation des dossiers…':'✧ Préparer mes '+selected.size+' candidature(s)')+'</button><small>CV ciblé + lettre personnalisée. Rien n’est envoyé automatiquement.</small></div>':'<div class="empty-state"><strong>Aucune offre examinée ne correspond encore.</strong><p>Essaie un autre métier ou une autre ville. MIZAN ne transforme pas les annonces non vérifiées en offres halal.</p><button class="button button-outline" data-page="jobs">Consulter toutes les offres</button></div>')+'</section>'
 +(prepared.length?'<section class="panel find-work-prepared"><div class="panel-heading"><div><span class="eyebrow">03 · DOSSIERS PRÉPARÉS</span><h2>Relis avant de candidater</h2><p>Chaque dossier contient une version ciblée de ton CV et une lettre. Tu peux modifier les documents avant de les envoyer.</p></div></div>'+prepared.map((p,i)=>'<article class="find-work-dossier"><div><span class="eyebrow">DOSSIER '+(i+1)+'</span><h3>'+esc(p.job.title)+'</h3><p>'+esc(p.job.company)+' · '+esc(p.job.city||'')+'</p></div><div class="find-work-document"><strong>Profil ciblé</strong><p>'+esc(p.cv.summary||'Résumé à compléter')+'</p><strong>Lettre de motivation</strong><p class="find-work-letter">'+esc(p.cv.coverLetter||'Lettre non générée sur cet appareil. Vérifie ton CV et relance la préparation.')+'</p></div><div class="find-work-dossier-actions"><button class="button button-outline button-small" data-find-cv="'+i+'">Ouvrir mon CV ciblé</button>'+(employerApplicationUrl(p.job)?'<button class="button button-dark button-small" data-find-open="'+i+'">Ouvrir le site employeur ↗</button>':'<small>Lien de candidature non disponible.</small>')+'</div></article>').join('')+'</section>':'')
 +'<p class="business-disclaimer">La préparation dépend de la compatibilité WebGPU de ton appareil. L’IA ne doit pas inventer d’informations. Vérifie chaque document et valide toi-même la candidature sur le site officiel de l’employeur.</p>';
}
function interviewPage(){
 const history=state.interviewHistory||[];
 const lastQuestion=history.filter(x=>x.type==='question').slice(-1)[0]?.text||'';
 const recognitionSupported=typeof window!=='undefined'&&('SpeechRecognition' in window||'webkitSpeechRecognition' in window)&&Boolean(navigator.mediaDevices?.getUserMedia);
 return intro('MIZAN PREMIUM · ENTRAÎNEMENT','Passe un vrai entretien, à voix haute.','Un recruteur virtuel en costume, sans visage, te parle. Tu réponds au micro ou au clavier et l’IA analyse tes réponses.')
 +'<section class="panel interview-setup"><div class="panel-heading"><div><span class="eyebrow">SIMULATEUR D’ENTRETIEN IA</span><h2>Prépare ton prochain entretien</h2><p>Choisis le poste et, si tu le souhaites, colle l’annonce pour personnaliser les questions.</p></div><span class="premium-kit-icon">✧</span></div><div class="find-work-fields"><label class="field">Poste visé<input id="interview-role" value="'+esc(state.interviewRole||'')+'" placeholder="Le poste que tu veux préparer"/></label><label class="field full-field">Description de l’offre (facultatif)<textarea id="interview-description" rows="3" placeholder="Colle les missions et compétences de l’annonce…">'+esc(state.interviewDescription||'')+'</textarea></label></div><div class="interview-setup-actions"><button class="button button-green" data-action="start-interview" '+(state.interviewBusy?'disabled':'')+'>✧ '+(history.length?'Recommencer un entretien':'Commencer l’entretien')+'</button><span>6 questions · recruteur vocal · bilan détaillé</span></div></section>'
 +(history.length?'<section class="panel interview-room"><div class="interview-room-head"><div><span class="eyebrow">ENTRETIEN EN COURS</span><h2>'+esc(state.interviewRole)+'</h2></div><span class="explore-pill">'+Math.min(6,history.filter(x=>x.type==='answer').length)+' / 6 réponses</span></div><div class="interview-stage"><div class="interviewer-avatar" role="img" aria-label="Illustration d’un recruteur en costume, sans visage"><div class="avatar-glow"></div><svg class="interviewer-portrait" viewBox="0 0 180 190" aria-hidden="true"><defs><linearGradient id="suitTone" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#426c55"/><stop offset="1" stop-color="#193d2d"/></linearGradient><linearGradient id="skinTone" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#e9c6a5"/><stop offset="1" stop-color="#c99470"/></linearGradient></defs><ellipse cx="90" cy="180" rx="58" ry="7" fill="#193d2d" opacity=".1"/><path d="M37 178c3-42 21-62 53-62s50 20 53 62" fill="url(#suitTone)"/><path d="M69 116l21 21 21-21 17 10-18 52H70l-18-52z" fill="#f8faf7"/><path d="M90 135l-10 9 10 31 10-31z" fill="#b9d6bd"/><path d="M90 116l-25 7 14 21-12 33H40c5-39 21-59 50-61zM90 116l25 7-14 21 12 33h27c-5-39-21-59-50-61z" fill="#294d39"/><path d="M73 40c0-20 11-31 28-31 18 0 29 13 29 33v24c0 25-16 39-35 39S60 90 60 66V47c0-5 5-7 13-7z" fill="url(#skinTone)"/><path d="M60 52c-4-25 10-43 35-43 21 0 34 14 35 37-8-6-14-15-17-23-12 14-31 21-53 21z" fill="#26382f"/><path d="M74 116l16 19 16-19-7-8H81z" fill="#e2b895"/></svg><span class="avatar-caption">VOTRE RECRUTEUR</span></div><div class="interviewer-dialog"><span class="eyebrow">VOTRE RECRUTEUR VIRTUEL</span><strong>'+(state.interviewBusy?'Il prépare sa question…':'Je vous écoute.')+'</strong><p>'+(state.interviewBusy?'Un instant, je prépare la suite de notre échange.':esc(lastQuestion||'Bienvenue. Commençons.'))+'</p><div class="interview-voice-actions"><button class="button button-outline button-small" type="button" data-action="interview-speak" '+(!lastQuestion?'disabled':'')+'>🔊 Écouter la question</button><button class="button button-green button-small" type="button" data-action="interview-listen" '+(state.interviewBusy||state.interviewFinished||!recognitionSupported?'disabled':'')+'>'+(state.interviewVoiceListening?'🎙 Écoute en cours…':'🎙 Répondre au micro')+'</button>'+(state.interviewVoiceListening?'<button class="button button-outline button-small" type="button" data-action="interview-stop">Arrêter</button>':'')+'</div><small data-interview-mic-status>'+(state.interviewVoiceListening?'Parle maintenant, ta réponse sera retranscrite.':recognitionSupported?'Clique sur « Répondre au micro », autorise le navigateur, puis parle.':'Micro non pris en charge ici : réponds au clavier.')+'</small></div></div><div class="interview-transcript">'+history.map((item,i)=>'<article class="interview-turn"><span class="interview-speaker">'+(item.type==='question'?'RECRUTEUR':item.type==='answer'?'TA RÉPONSE':'RETOUR DU COACH')+'</span><p>'+esc(item.text)+'</p>'+(item.feedback?'<div class="interview-feedback"><strong>Évaluation : '+esc(String(item.feedback.score??'—'))+'/5</strong><p>'+esc(item.feedback.feedback||'')+'</p>'+(item.feedback.strengths?.length?'<small>Points forts : '+esc(item.feedback.strengths.join(' · '))+'</small>':'')+(item.feedback.improvements?.length?'<small>À améliorer : '+esc(item.feedback.improvements.join(' · '))+'</small>':'')+'</div>':'')+'</article>').join('')+'</div>'
 +(state.interviewFinished?'<div class="interview-finished"><strong>Ton bilan personnalisé</strong><p>'+esc(state.interviewFinalReport?.feedback||'Ton entretien est terminé. Consulte les retours détaillés ci-dessus.')+'</p><h3>Ce que tu peux dire pour le poste de '+esc(state.interviewRole)+'</h3><p>'+esc(state.interviewFinalReport?.advice||'Prépare une présentation courte, deux exemples concrets liés aux missions et une motivation précise pour cette entreprise.')+'</p><button class="button button-outline button-small" type="button" data-action="interview-speak-report">🔊 Écouter mon bilan</button><p>Les conseils sont basés sur tes réponses et les informations du poste. Adapte les exemples à ton expérience réelle.</p><button class="button button-outline" data-action="start-interview">Refaire un entretien</button></div>':state.interviewQuestion?'<form id="interview-answer-form" class="interview-answer-form"><label class="field">Ta réponse<textarea id="interview-answer" rows="4" required placeholder="Parle dans le micro ou écris ta réponse ici…">'+esc(state.interviewVoiceTranscript||'')+'</textarea></label><div class="interview-submit-row"><span>Tu peux corriger la transcription avant l’envoi.</span><button class="button button-green" type="submit" '+(state.interviewBusy?'disabled':'')+'>'+(state.interviewBusy?'Analyse de ta réponse…':'Envoyer ma réponse ↗')+'</button></div></form>':'')
 +(state.interviewBusy?'<div class="cv-loading-card" role="status"><span class="cv-loading-spinner"></span><div><strong>Le recruteur prépare la suite</strong><p>'+esc(state.interviewProgress||'Analyse en cours…')+'</p><small data-interview-progress>Analyse de ta réponse…</small></div></div>':'')+'</section>':'')
 +(state.interviewBusy&&!history.length?'<div class="cv-loading-card" role="status"><span class="cv-loading-spinner"></span><div><strong>Préparation de ton entretien</strong><p>'+esc(state.interviewProgress||'Chargement du modèle IA…')+'</p><small data-interview-progress>Initialisation du modèle IA sur cet appareil…</small></div></div>':'')+'<p class="business-disclaimer">La voix est générée par le navigateur. L’IA locale est utilisée si WebGPU est disponible ; sinon, un mode d’entretien compatible prend le relais. Tes réponses ne sont pas envoyées à un recruteur.</p>';
}
function speakInterviewText(text){
 const phrase=String(text||'').trim();if(!phrase||!('speechSynthesis' in window))return;
 window.speechSynthesis.cancel();
 const utterance=new SpeechSynthesisUtterance(phrase);utterance.lang='fr-FR';utterance.rate=.94;utterance.pitch=.88;
 const voices=window.speechSynthesis.getVoices();const french=voices.filter(v=>/^fr(-|_)/i.test(v.lang||''));const preferred=french.find(v=>/male|homme|thomas|henri|paul|nicolas|antoine/i.test(v.name))||french.find(v=>!/female|woman|amelie|audrey|julie|celine|marie/i.test(v.name))||french[0];if(preferred)utterance.voice=preferred;
 window.speechSynthesis.speak(utterance);
}
function stopInterviewListening(){
 if(state.interviewRecognition){try{state.interviewRecognition.stop()}catch{}}
 state.interviewVoiceListening=false;
}
async function runFindWorkSearch(){
 const role=(document.querySelector('#find-work-role')?.value||state.findWorkQuery||'').trim(),city=(document.querySelector('#find-work-city')?.value||state.findWorkCity||state.profile.city||'Paris').trim();
 if(role.length<2){toast('Indique le métier que tu recherches.');return}
 state.findWorkQuery=role;state.findWorkCity=city;state.searchLocation=city;state.query=role;state.findWorkBusy=true;state.findWorkPrepared=[];state.findWorkSelected=new Set();render();
 try{await loadRemoteJobs(role);const all=[...state.jobs,...state.liveSearchJobs].filter(j=>!jobIsBlocked(j)&&j.charterStatus==='approved'&&!j.externalOnly);const terms=role.toLowerCase().split(/[^a-zà-ÿ0-9]+/i).filter(x=>x.length>2),cityNorm=city.toLowerCase();const scored=all.map(j=>{const title=String(j.title||'').toLowerCase(),text=[j.title,j.activity,j.description,j.company].join(' ').toLowerCase();const score=terms.reduce((n,t)=>n+(title.includes(t)?5:text.includes(t)?1:0),0)+(cityNorm&&String(j.city||'').toLowerCase().includes(cityNorm)?2:0);return {job:j,score}}).filter(x=>x.score>0).sort((x,y)=>y.score-x.score).slice(0,30);state.findWorkMatches=scored.map(x=>x.job);if(!state.findWorkMatches.length)toast('Aucune offre examinée ne correspond. Essaie un terme plus large.');else toast(state.findWorkMatches.length+' offre(s) examinée(s) trouvée(s).')}
 catch(error){console.warn('MIZAN find work:',error);toast('Recherche momentanément indisponible.')}finally{state.findWorkBusy=false;render()}
}
async function prepareFindWorkApplications(){
 if(!state.user){state.authMode='signin';state.modal='auth';render();return}
 if(!premiumIsActive()){state.page='premium';render();toast('Cette fonctionnalité est incluse dans Premium à 9,99 €/mois.');return}
 const jobs=state.findWorkMatches.filter(j=>state.findWorkSelected.has(String(j.id))).slice(0,5);if(!jobs.length){toast('Sélectionne au moins une offre.');return}
 const base={...state.cvBase};if(![base.summary,base.experience,base.skills,base.education].some(x=>String(x||'').trim()&&!/Présentez ici|Votre formation|Personne organisée et motivée/.test(String(x)))){toast('Complète d’abord ton CV de base.');state.page='cv';render();return}
 state.findWorkPrepareBusy=true;state.findWorkPrepared=[];render();
 try{const {generateCvLocally}=await import('./lib/local-cv-ai.js');for(const job of jobs){const cv=await generateCvLocally({mode:'tailor',cv:base,targetJob:job.title,jobDescription:String(job.description||job.missionDetails||'').slice(0,2600),onProgress:msg=>{state.interviewProgress=msg}});const id=String(job.id),version={jobId:id,jobTitle:job.title,companyName:job.company||'',cvData:cv,coverLetter:cv.coverLetter||'',updatedAt:new Date().toISOString()};state.cvVersions[id]=version;await persistCvVersion(version);state.findWorkPrepared.push({job,cv});trackApplication(job,'ready');save()};toast(state.findWorkPrepared.length+' dossier(s) préparé(s). Relis-les avant de candidater.')}
 catch(error){console.warn('MIZAN find work AI:',error);toast(error?.message||'L’IA locale ne peut pas fonctionner sur cet appareil.')}finally{state.findWorkPrepareBusy=false;state.interviewProgress='';render()}
}
async function startInterviewSession(){
 if(!state.user){state.authMode='signin';state.modal='auth';render();return}
 if(!premiumIsActive()){state.page='premium';render();toast('Le simulateur d’entretien est inclus dans Premium à 9,99 €/mois.');return}
 state.interviewRole=(document.querySelector('#interview-role')?.value||state.interviewRole||state.cvBase.role||'').trim();state.interviewDescription=(document.querySelector('#interview-description')?.value||state.interviewDescription||'').trim();if(state.interviewRole.length<2){toast('Indique le poste que tu veux préparer.');return}
 stopInterviewListening();if('speechSynthesis' in window)window.speechSynthesis.cancel();state.interviewVoiceTranscript='';state.interviewPastQuestions=[...(state.interviewPastQuestions||[]),...(state.interviewHistory||[]).filter(x=>x.type==='question').map(x=>x.text)].slice(-30);state.interviewSessionSeed=Math.floor(Math.random()*1000000);state.interviewHistory=[];state.interviewQuestion='';state.interviewFeedback=null;state.interviewFinalReport=null;state.interviewFinished=false;state.interviewBusy=true;state.interviewProgress='Préparation de la première question…';render();
 try{const {generateInterviewTurn}=await import('./lib/local-cv-ai.js');const result=await generateInterviewTurn({phase:'opening',role:state.interviewRole,jobDescription:state.interviewDescription,cv:state.cvBase,history:[],sessionSeed:state.interviewSessionSeed,avoidQuestions:state.interviewPastQuestions,onProgress:msg=>{state.interviewProgress=msg;const label=document.querySelector('[data-interview-progress]');if(label)label.textContent=msg}});if(result.fallback)toast('Entretien lancé en mode compatible : aucun téléchargement IA nécessaire.');state.interviewQuestion=String(result.nextQuestion||'');if(state.interviewQuestion){state.interviewHistory.push({type:'question',text:state.interviewQuestion});}else throw new Error('Le recruteur virtuel n’a pas préparé de question. Réessaie.')}
 catch(error){console.warn('MIZAN interview:',error);toast(error?.message||'Impossible de démarrer le simulateur sur cet appareil.')}finally{state.interviewBusy=false;state.interviewProgress='';render();if(state.interviewQuestion)speakInterviewText(state.interviewQuestion);else if(state.interviewFinished&&state.interviewFinalReport)speakInterviewText('Bilan de votre entretien. '+state.interviewFinalReport.feedback+' Voici maintenant ce que vous pouvez dire pour ce poste. '+state.interviewFinalReport.advice)}
}
async function submitInterviewAnswer(event){
 event.preventDefault();if(state.interviewBusy||!state.interviewQuestion)return;stopInterviewListening();const answer=String(document.querySelector('#interview-answer')?.value||state.interviewVoiceTranscript||'').trim();if(answer.length<3){toast('Développe un peu ta réponse avant de l’envoyer.');return}
 state.interviewHistory.push({type:'answer',text:answer});state.interviewBusy=true;state.interviewProgress='Analyse de ta réponse…';render();
 try{const {generateInterviewTurn}=await import('./lib/local-cv-ai.js');const result=await generateInterviewTurn({phase:'answer',role:state.interviewRole,jobDescription:state.interviewDescription,cv:state.cvBase,history:state.interviewHistory.map(x=>({type:x.type,text:x.text})),onProgress:msg=>{state.interviewProgress=msg;const label=document.querySelector('[data-interview-progress]');if(label)label.textContent=msg}});const feedback={score:Math.max(0,Math.min(5,Number(result.score)||0)),feedback:String(result.feedback||''),strengths:Array.isArray(result.strengths)?result.strengths.slice(0,4):[],improvements:Array.isArray(result.improvements)?result.improvements.slice(0,4):[]};state.interviewHistory.push({type:'feedback',text:feedback.feedback,feedback});state.interviewFinished=Boolean(result.finished)||state.interviewHistory.filter(x=>x.type==='answer').length>=6;state.interviewQuestion=state.interviewFinished?'':String(result.nextQuestion||'');if(state.interviewQuestion)state.interviewHistory.push({type:'question',text:state.interviewQuestion});else state.interviewFinished=true;if(state.interviewFinished){state.interviewProgress='Préparation de ton bilan vocal personnalisé…';const report=await generateInterviewTurn({phase:'summary',role:state.interviewRole,jobDescription:state.interviewDescription,cv:state.cvBase,history:state.interviewHistory.map(x=>({type:x.type,text:x.text})),sessionSeed:state.interviewSessionSeed,onProgress:msg=>{state.interviewProgress=msg;const label=document.querySelector('[data-interview-progress]');if(label)label.textContent=msg}});state.interviewFinalReport={feedback:String(report.feedback||''),advice:String(report.nextQuestion||''),score:report.score};}}
 catch(error){console.warn('MIZAN interview answer:',error);state.interviewHistory.pop();toast(error?.message||'L’analyse a échoué. Réessaie.')}finally{state.interviewBusy=false;state.interviewProgress='';state.interviewVoiceTranscript='';render();if(state.interviewQuestion)speakInterviewText(state.interviewQuestion)}
}

function profilePage(){const p=state.profile;return intro('VOTRE ESPACE','Votre profil, vos règles.','Indiquez les informations utiles à votre recherche. Vous choisissez ce que vous partagez.')+'<section class="panel profile-panel"><div class="profile-cover"><div class="profile-avatar">M</div><div><span class="eyebrow">PROFIL CANDIDAT</span><h2>'+esc(p.name)+'</h2><p>'+esc(p.headline)+'</p></div></div><div class="form-grid profile-fields"><label class="field">Nom et prénom<input data-profile="name" value="'+esc(p.name)+'"/></label><label class="field">Ville<input data-profile="city" value="'+esc(p.city)+'"/></label><label class="field">Adresse e-mail<input data-profile="email" type="email" value="'+esc(p.email)+'"/></label><label class="field full-field">Votre objectif<input data-profile="headline" value="'+esc(p.headline)+'"/></label></div><div class="editor-actions"><span class="privacy-note">🔒 '+(state.user?'Profil synchronisé avec votre compte MIZAN.':'Connectez-vous pour synchroniser vos informations.')+'</span><button class="button button-dark" data-action="save-profile">Enregistrer mon profil</button></div></section><section class="privacy-panel"><span>✳</span><div><strong>Vous gardez le contrôle.</strong><p>MIZAN ne vous demande pas votre religion. Les informations sur les postes et les règles vestimentaires doivent être factuelles, publiées par les employeurs et vérifiables.</p></div></section>'}
function approachPage(){return intro('NOTRE APPROCHE · MIZAN','Des convictions, du respect et une place pour chacun.','MIZAN est une plateforme d’emploi et d’entrepreneuriat inspirée par des valeurs musulmanes. Elle aide chacun à examiner les activités au regard de ses convictions, tout en restant ouverte à toutes et tous.')+'<section class="approach-hero"><span class="eyebrow">UNE AMBITION SIMPLE</span><h2>Travailler et entreprendre sans avoir à mettre ses valeurs de côté.</h2><p>Nous voulons rendre les informations plus transparentes, faciliter les rencontres professionnelles et encourager une économie fondée sur l’intégrité, le respect et l’entraide.</p><div class="approach-tags"><span>Intégrité</span><span>Respect</span><span>Transparence</span><span>Entraide</span></div></section><div class="approach-grid"><article class="panel approach-card"><span class="approach-icon">☾</span><span class="eyebrow">INSPIRATION MUSULMANE</span><h3>Un cadre qui respecte les convictions</h3><p>MIZAN prend au sérieux les questions que certains candidats se posent sur le caractère halal de l’activité, les missions et les conditions de travail. Nous facilitons l’accès aux informations, sans prétendre délivrer une certification halal ni décider à la place de chacun.</p></article><article class="panel approach-card"><span class="approach-icon">✦</span><span class="eyebrow">OUVERT À TOUS</span><h3>Votre religion n’est pas un critère</h3><p>Musulman, d’une autre confession ou sans religion : chacun peut consulter les offres, créer son profil et candidater. Nous ne demandons pas votre croyance et ne classons pas les personnes selon leur religion.</p></article><article class="panel approach-card"><span class="approach-icon">◈</span><span class="eyebrow">TRANSPARENCE VESTIMENTAIRE</span><h3>Les personnes voilées méritent des informations claires</h3><p>Les employeurs sont invités à préciser les règles vestimentaires réellement applicables au poste, les équipements obligatoires et les éventuelles contraintes. Cela permet notamment aux femmes portant le hijab de poser leurs questions avant de postuler. Ce n’est pas une garantie d’acceptation : les informations doivent être vérifiées directement.</p></article></div><section class="panel approach-commitment"><div><span class="eyebrow">ENGAGEMENT MIZAN</span><h2>Les mêmes règles de respect pour tout le monde.</h2><p>Les recruteurs doivent décrire le travail et ses exigences de manière objective. Aucun candidat ne doit être écarté sur la base de sa religion, de son origine ou de ses convictions. Les annonces trompeuses ou discriminatoires peuvent être signalées et modérées.</p></div><div class="commitment-list"><div><b>01</b><span>Ne jamais demander la religion d’un candidat.</span></div><div><b>02</b><span>Décrire les règles vestimentaires avec précision et cohérence.</span></div><div><b>03</b><span>Expliquer l’activité de l’entreprise et les missions du poste.</span></div><div><b>04</b><span>Garder le choix final entre les mains du candidat.</span></div></div></section><section class="approach-faq"><span class="eyebrow">QUESTIONS FRÉQUENTES</span><h2>MIZAN, concrètement.</h2><details><summary>Est-ce que MIZAN est réservé aux musulmans ?</summary><p>Non. La plateforme s’inspire de valeurs musulmanes, mais elle est ouverte à toutes les personnes, sans distinction de croyance.</p></details><details><summary>Est-ce que les offres sont certifiées halal ?</summary><p>Non. MIZAN ne certifie pas les offres halal. Un filtre automatique repère les mots-clés clairement incompatibles et met de côté les cas ambigus, à partir des informations disponibles. Lisez le descriptif complet, vérifiez l’activité réelle et posez vos questions à l’employeur : l’absence de mot-clé ne garantit pas que chaque mission est conforme à vos convictions.</p></details><details><summary>Est-ce qu’une femme portant le hijab peut utiliser MIZAN ?</summary><p>Bien sûr. Les employeurs sont encouragés à publier des informations précises sur les règles vestimentaires et les équipements. MIZAN ne promet pas qu’un poste acceptera le hijab : il faut vérifier les conditions auprès de l’employeur et tenir compte du cadre applicable.</p></details><details><summary>Les recruteurs peuvent-ils réserver leurs offres à une religion ?</summary><p>Non. MIZAN est un espace ouvert. Les annonces doivent porter sur les compétences, les missions et les exigences objectives du poste, pas sur la religion des candidats.</p></details></section><div class="approach-cta"><div><strong>Vous cherchez un poste qui correspond à vos priorités ?</strong><p>Explorez les annonces et examinez les informations disponibles.</p></div><button class="button button-dark" data-page="jobs">Explorer le radar emploi ↗</button></div>'}function employerPage(){return intro('ESPACE RECRUTEUR','Recrutez avec transparence.','Déposez une offre complète : elle restera privée jusqu’à la vérification de l’entreprise et de la charte MIZAN.')+'<div class="employer-layout"><section class="panel editor-panel"><div class="panel-heading"><div><h2>Déposer une annonce</h2><p>Votre annonce sera envoyée dans la file de modération. Elle ne sera pas visible avant validation.</p></div><span class="draft-pill">À VÉRIFIER</span></div><form id="employer-form" class="form-grid"><label class="field">Entreprise<input name="company" required /></label><label class="field">Intitulé du poste<input name="title" required /></label><label class="field">Ville<input name="city" required /></label><label class="field">Salaire indicatif<input name="salary" placeholder="Ex. 28–32 k€" /></label><label class="field">Activité de l’entreprise<select name="activity"><option>Commerce</option><option>Conseil et services</option><option>Énergie</option><option>Finance conventionnelle à intérêt</option><option>Banque conventionnelle</option><option>Prêts / crédits à intérêts</option><option>Alcool</option><option>Tabac</option><option>Jeux d’argent et paris</option><option>Armement</option><option>Divertissement pour adultes</option><option>Porc et produits dérivés</option><option>Alimentation / restauration</option><option>Industrie</option><option>Logistique</option><option>Communication et numérique</option><option>Santé</option><option>Autre / à préciser</option></select></label><label class="field">Contrat<select name="contract"><option>CDI</option><option>CDD</option><option>Alternance</option><option>Intérim</option><option>Stage</option></select></label><label class="field full-field">Description de l’entreprise et activité réelle<textarea name="company_activity" rows="3" required placeholder="Que fait concrètement votre entreprise ?"></textarea></label><label class="field full-field">Produits et services proposés<textarea name="products_services" rows="3" required placeholder="Quels produits ou services vendez-vous ou fournissez-vous ?"></textarea></label><label class="field full-field">Description du poste<textarea name="description" rows="4" required></textarea></label><label class="field full-field">Missions principales<textarea name="missions" rows="3" required placeholder="Décrivez les tâches réellement effectuées."></textarea></label><label class="field full-field">Conditions pratiques et tenue / équipements<textarea name="conditions" rows="3" placeholder="Horaires, télétravail, équipements, règles vestimentaires..."></textarea></label><label class="check-field"><input name="remote" type="checkbox"/> Télétravail possible</label><label class="check-field"><input name="entry" type="checkbox"/> Débutant accepté</label><label class="check-field full-field"><input name="charter" type="checkbox" required/> Je confirme que l’annonce décrit objectivement le poste et ne comporte aucun critère discriminatoire.</label><button class="button button-dark full-width" type="submit">Envoyer l’annonce pour vérification ↗</button></form></section><aside class="panel recruiter-aside"><span class="eyebrow">MIZAN RECRUTEUR</span><h2>Une annonce utile commence par des informations claires.</h2><ul><li>Décrivez les missions réelles, les produits et les services concernés.</li><li>Les activités interdites sont refusées ; les cas ambigus restent en attente de contrôle.</li><li>Indiquez les conditions concrètes de travail.</li><li>Précisez les informations vestimentaires pertinentes.</li><li>Ne demandez aucune information sensible sans nécessité légale.</li></ul><div class="recruiter-count"><strong>'+state.jobs.length+'</strong><span>annonces publiées</span></div></aside></div>'}
function modal(){if(!state.modal)return '';if(state.modal==='service-publish')return servicePublishModal();if(state.modal==='auth'){const signup=state.authMode==='signup';return '<div class="modal-backdrop" data-close><section class="modal-card auth-modal" role="dialog" aria-modal="true" aria-labelledby="auth-title"><button class="modal-close" data-action="close" aria-label="Fermer">×</button><span class="eyebrow">VOTRE ESPACE MIZAN</span><h2 id="auth-title">'+(signup?'Créer votre compte':'Ravi de vous revoir.')+'</h2><p class="idea-lead">'+(signup?'Créez votre compte pour sauvegarder vos offres et suivre vos candidatures.':'Connectez-vous pour retrouver vos favoris et vos candidatures.')+'</p><div class="auth-mode-switch"><button type="button" class="button '+(!signup?'button-green':'button-light')+'" data-auth-mode="signin" aria-pressed="'+(!signup)+'">Se connecter</button><button type="button" class="button '+(signup?'button-green':'button-light')+'" data-auth-mode="signup" aria-pressed="'+signup+'">Créer un compte</button></div><form id="auth-form" novalidate>'+(signup?'<label class="field">Nom et prénom<input id="auth-name" name="full_name" autocomplete="name" required placeholder="Votre nom et prénom" /></label>':'')+'<label class="field">Adresse e-mail<input id="auth-email" name="email" type="email" autocomplete="email" required placeholder="vous@exemple.fr" /></label><label class="field">Mot de passe<input id="auth-password" name="password" type="password" autocomplete="'+(signup?'new-password':'current-password')+'" minlength="8" required placeholder="8 caractères minimum" /></label><button class="button button-green auth-submit" type="submit">'+(signup?'Créer mon compte':'Se connecter')+'</button></form>'+(signup?'':'<button class="button button-outline button-small" type="button" data-action="forgot-password">Mot de passe oublié ?</button>')+'<p class="auth-footnote">Aucune information sur votre religion ne vous sera demandée.</p></section></div>';}if(state.modal==='password-reset')return '<div class="modal-backdrop"><section class="modal-card auth-modal" role="dialog" aria-modal="true"><span class="eyebrow">SÉCURITÉ DU COMPTE</span><h2>Choisir un nouveau mot de passe</h2><p class="idea-lead">Saisissez un nouveau mot de passe pour votre compte MIZAN.</p><form id="password-reset-form"><label class="field">Nouveau mot de passe<input id="new-password" type="password" autocomplete="new-password" minlength="8" required placeholder="8 caractères minimum" /></label><button class="button button-green" type="submit">Enregistrer le mot de passe</button></form></section></div>';if(state.modal==='detail'){
 const j=state.jobs.find(x=>String(x.id)===String(state.detail))||state.liveSearchJobs.find(x=>String(x.id)===String(state.detail));
 if(!j)return '';
 return '<div class="modal-backdrop" data-close><section class="modal-card detail-modal" role="dialog" aria-modal="true">'+
 '<button class="modal-close" data-action="close">×</button>'+
 '<div class="detail-company"><div class="company-logo '+j.color+'">'+esc(j.initials)+'</div><div><span class="eyebrow">'+esc(j.company)+'</span><h2>'+esc(j.title)+'</h2><p>'+esc(j.city)+' · '+esc(j.contract)+' · '+(j.distance?j.distance+' km':'Distance à calculer')+'</p></div></div>'+
 '<div class="detail-salary">'+esc(j.salary)+' <span>· '+(j.externalOnly?'Piste externe · non validée par MIZAN':'Offre active')+'</span></div>'+
 '<div class="detail-section detail-overview"><span class="detail-section-kicker">L’ESSENTIEL</span><h3>Résumé du poste</h3>'+summarizeJobText(j.description,j.missionDetails)+'</div>'+
 ((j.companyActivity||j.productsServices)?'<div class="detail-section detail-company-context compact-company-context"><strong>Activité :</strong> '+esc(summarizePlainText(j.companyActivity||j.productsServices,180))+'</div>':'')+
 '<div class="detail-section conditions-box"><h3>'+(j.externalOnly?'Informations disponibles':'Transparence des conditions')+'</h3><div class="condition-row"><span>Télétravail</span><strong>'+(j.remote?'Possible':'Non indiqué')+'</strong></div><div class="condition-row"><span>Expérience requise</span><strong>'+(j.entry?'Aucune exigée':'À vérifier')+'</strong></div><div class="condition-row"><span>Activité de l’entreprise</span><strong>'+esc(j.activity||'À renseigner')+'</strong></div><div class="condition-row"><span>Tenue / équipements</span><strong>'+esc(j.dress)+'</strong></div><small>'+(j.externalOnly?'Cette piste provient d’une source externe et n’a pas été validée par MIZAN. Elle n’est pas incluse dans les offres approuvées. Vérifiez l’activité réelle et les missions sur le site de l’employeur.':'Cette annonce a passé le filtre automatique de la charte MIZAN à partir des informations transmises par la source. Ce repère n’est pas une certification religieuse et ne garantit pas que toutes les missions réelles ont été décrites.')+'</small></div><div class="detail-section verification-reminder"><h3>Avant de postuler : vérifiez directement</h3><p>Demandez à l’employeur de confirmer l’activité réelle de l’entreprise, ses produits et services, ainsi que les missions quotidiennes du poste. Si un point reste flou, posez vos questions avant d’accepter une proposition : les activités et les missions peuvent évoluer.</p><ul><li>Quelle sera ma mission concrète au quotidien ?</li><li>Le poste implique-t-il de vendre, gérer ou promouvoir des prêts ou produits à intérêts ?</li><li>Les informations sur l’activité et les produits de l’entreprise sont-elles toujours exactes ?</li></ul></div>'+
 (j.charterStatus==='approved'?'<span class="halal-badge"><span>✓</span> PRÉVALIDÉE MIZAN</span>':'')+
 sourceAttributionHtml(j)+
 (j.sourceName==='Jobo'?'<p class="source-note">Annonce référencée depuis une source publique. MIZAN n’est ni l’employeur ni le recruteur. Le poste peut avoir été pourvu ou modifié : vérifiez sa disponibilité avant de postuler.</p>':'')+
 (employerApplicationUrl(j)?'<div class="application-note"><strong>Candidature sur le site d’origine</strong><p>Le bouton ouvre le lien de l’annonce ou le formulaire de recrutement disponible. Tu termines et envoies ta candidature sur le site externe ; MIZAN ne l’envoie pas à ta place.</p></div>':'<div class="application-note"><strong>Lien de candidature indisponible</strong><p>Cette annonce n’a pas de lien externe exploitable. Elle ne doit pas être présentée comme une offre sur laquelle on peut postuler.</p></div>')+'<div class="modal-actions"><button class="button button-light" data-save="'+j.id+'">'+(state.saved.has(j.id)?'♥ Enregistrée':'♡ Sauvegarder')+'</button><button class="button button-dark" data-apply="'+j.id+'">'+(employerApplicationUrl(j)?'Voir l’annonce et postuler ↗':'Lien de candidature indisponible')+'</button></div>'+
 '</section></div>';
}if(state.modal==='apply-choice'){const job=[...state.jobs,...state.liveSearchJobs].find(j=>String(j.id)===String(state.applyChoiceJobId));return '<div class="modal-backdrop" data-close><section class="modal-card idea-modal apply-choice-modal" role="dialog" aria-modal="true"><button class="modal-close" data-action="close">×</button><span class="eyebrow">MIZAN · PRÉPARER SA CANDIDATURE</span><h2>Avant de postuler'+(job?' à cette offre':'')+', optimise ton dossier.</h2><p class="idea-lead">Avec le CV IA Premium, adapte ton CV à cette offre précise et prépare une lettre de motivation personnalisée. Tu peux ensuite poursuivre gratuitement ta candidature sur le site du recruteur.</p><div class="premium-gate-price"><strong>CV et lettre personnalisés par IA</strong><span>Inclus dans Premium · 9,99 €/mois</span></div><div class="idea-steps"><div><b>01 · CV ciblé</b><span>L’IA valorise ton parcours pour cette offre, sans inventer d’expérience ni de diplôme.</span></div><div><b>02 · Lettre de motivation</b><span>Une lettre personnalisée à relire et modifier.</span></div><div><b>03 · Tu postules</b><span>Tu ouvres ensuite le site d’origine pour envoyer ta candidature.</span></div></div><div class="modal-actions"><button class="button button-light" data-continue-apply="'+esc(state.applyChoiceJobId)+'">Continuer vers le recruteur ↗</button><button class="button button-green" data-ai-apply="'+esc(state.applyChoiceJobId)+'">Préparer mon CV avec Premium ✦</button></div><p class="premium-gate-foot">La candidature sur le site du recruteur reste gratuite. Premium est facultatif.</p></section></div>';}if(state.modal==='premium-gate')return '<div class="modal-backdrop" data-close><section class="modal-card idea-modal premium-gate-modal" role="dialog" aria-modal="true"><button class="modal-close" data-action="close">×</button><span class="eyebrow">MIZAN PREMIUM · MULTI-POSTULATION</span><h2>Prépare plusieurs candidatures plus rapidement.</h2><p class="idea-lead">Le CV IA et la lettre de motivation sont inclus dans Premium. L’abonnement ajoute aussi la préparation de candidatures groupées auprès des employeurs partenaires et la publication d’annonces de services.</p><div class="premium-gate-price"><strong>9,99 € / mois</strong><span>Sans engagement · multi-postulation + annonces de services</span></div><div class="idea-steps"><div><b>01 · Ton CV</b><span>Importe ton PDF ou complète le modèle MIZAN, puis utilise l’IA Premium pour l’améliorer.</span></div><div><b>02 · Candidatures groupées</b><span>Prépare plusieurs dossiers pour les employeurs partenaires.</span></div><div><b>03 · Tu gardes la main</b><span>Tu relis, modifies et valides chaque document avant de postuler.</span></div></div><div class="modal-actions"><button class="button button-light" data-action="close">Plus tard</button><button class="button button-green" data-action="subscribe-premium">Activer Premium · 9,99 €/mois</button></div><p class="premium-gate-foot">La recherche, les offres, les favoris et le CV classique restent gratuits.</p></section></div>';if(state.modal==='idea')return '<div class="modal-backdrop" data-close><section class="modal-card idea-modal" role="dialog" aria-modal="true"><button class="modal-close" data-action="close">×</button><span class="eyebrow">ATELIER À IDÉES MIZAN · PISTE GÉNÉRÉE</span><h2>Un service de présence numérique pour petits commerces.</h2><p class="idea-lead">Aidez quelques commerces indépendants à mettre à jour leurs horaires, photos et informations pratiques.</p><div class="idea-steps"><div><b>01 · Observer</b><span>Repérez 10 commerces avec des informations en ligne incomplètes.</span></div><div><b>02 · Tester</b><span>Proposez un mini-diagnostic à 3 commerçants.</span></div><div><b>03 · Mesurer</b><span>Vérifiez si le service leur fait gagner du temps et s’ils paieraient.</span></div><div><b>04 · Décider</b><span>Ne dépensez rien d’important avant d’avoir des retours concrets.</span></div></div><div class="idea-warning">Suggestion créative, pas une preuve de demande ni une promesse de revenu.</div><button class="button button-dark full-width" data-action="close">J’ai compris</button></section></div>';if(state.modal==='fit')return '<div class="modal-backdrop" data-close><section class="modal-card idea-modal" role="dialog" aria-modal="true"><button class="modal-close" data-action="close">×</button><span class="eyebrow">INDICATEUR MIZAN · TRANSPARENCE</span><h2>Un repère explicable, jamais un verdict.</h2><p class="idea-lead">MIZAN Fit compare les informations vérifiables d’une annonce avec les préférences choisies par le candidat, y compris les secteurs qu’il souhaite masquer.</p><div class="idea-steps"><div><b>Conditions</b><span>Horaires, contrat, télétravail et équipements publiés.</span></div><div><b>Trajet</b><span>Distance estimée et accessibilité.</span></div><div><b>Transparence</b><span>Informations manquantes signalées comme « à vérifier ».</span></div><div><b>Contrôle candidat</b><span>Les priorités sont définies par la personne.</span></div></div><div class="idea-warning">MIZAN exclut les activités incompatibles avec sa charte. Les préférences personnelles peuvent affiner les résultats, mais ne permettent jamais de réafficher une activité exclue. Aucune information religieuse n’est demandée aux candidats.</div><button class="button button-dark full-width" data-action="close">Compris</button></section></div>';if(state.modal==='filters')return '<div class="modal-backdrop" data-close><section class="modal-card filters-modal" role="dialog" aria-modal="true"><button class="modal-close" data-action="close">×</button><span class="eyebrow">VOTRE RECHERCHE</span><h2>Affiner les opportunités</h2><label class="field">Contrat<select id="modal-contract">'+['Tous les contrats','CDI','CDD','Alternance','Intérim','Stage','Temps partiel','Freelance','Autre'].map(c=>'<option '+(state.contract===c?'selected':'')+'>'+c+'</option>').join('')+'</select></label><label class="field">Activité de l’entreprise<select id="modal-sector">'+['Tous les secteurs','Commerce','Conseil et services','Énergie','Finance conventionnelle à intérêt','Industrie','Logistique','Communication et numérique','Santé','Autre / à préciser'].map(c=>'<option '+(state.sector===c?'selected':'')+'>'+c+'</option>').join('')+'</select></label><div class="activity-filter-box"><strong>Charte MIZAN · activités exclues</strong><p>Ces activités ne sont pas proposées sur MIZAN. Ce blocage s’applique à toutes les recherches ; vos autres préférences restent personnalisables. Chaque annonce doit aussi être examinée selon ses missions réelles.</p><ul>'+ACTIVITY_OPTIONS.map(a=>'<li>'+esc(a)+'</li>').join('')+'</ul></div><label class="field">Rayon<select id="modal-radius">'+[5,10,20,50,100].map(n=>'<option value="'+n+'" '+(state.radius===n?'selected':'')+'>'+n+' km</option>').join('')+'</select></label><div class="modal-actions"><button class="button button-light" data-action="close">Annuler</button><button class="button button-dark" data-action="apply-filters">Appliquer</button></div></section></div>';return ''}

async function autoImportSources(){
  const now=Date.now();
  const due=(key,interval)=>now-Number(localStorage.getItem(key)||0)>interval;
  const tasks=[];
  const sources=[
    // YubHub and Jobicy are handled by server-side schedules; avoid duplicate browser imports.
    ['mizan-csp-last-sync',24*60*60*1000,'import-csp','Choisir le service public']
  ];
  for(const [key,interval,fn,label] of sources){
    if(!due(key,interval))continue;
    localStorage.setItem(key,String(now));
    tasks.push(supabase.functions.invoke(fn).then(({error,data})=>{if(error)throw error;return data})
      .catch(error=>{localStorage.removeItem(key);console.warn('Import '+label+':',error.message||error)}));
  }
  if(!tasks.length)return;
  await Promise.all(tasks);
  await loadRemoteJobs();
  await loadServiceListings();
  await refreshRadarDistances();
  render();
}
function premiumIsActive(){return Boolean(state.subscription&&["active","trialing"].includes(state.subscription.status)&&(!state.subscription.current_period_end||new Date(state.subscription.current_period_end).getTime()>Date.now()))}
function startClassicCVApplication(jobId){
 const job=state.jobs.find(x=>String(x.id)===String(jobId))||state.liveSearchJobs.find(x=>String(x.id)===String(jobId));if(!job)return;
 state.aiTargetJobId=String(job.id);state.aiTargetJobTitle=job.title;state.aiJobDescription=job.description||'';
 state.cvCurrentVersionId='';state.cv={...state.cvBase};state.aiCoverLetter='';
 state.page='cv';state.modal='';render();window.scrollTo({top:0,behavior:'smooth'});
}
function startAiApplication(jobId){
 const job=state.jobs.find(x=>String(x.id)===String(jobId))||state.liveSearchJobs.find(x=>String(x.id)===String(jobId));if(!job)return;
 state.aiTargetJobId=String(job.id);state.aiTargetJobTitle=job.title;state.aiTargetCompany=job.company||'';state.aiJobDescription=job.description||'';state.cvMode='tailor';
 state.cvCurrentVersionId='';state.cv={...state.cvBase};state.aiCoverLetter='';
 if(!state.user){state.pendingAiApplicationJobId=String(job.id);state.authMode='signin';state.modal='auth';render();toast('Connectez-vous pour accéder au CV IA.');return}
 state.pendingAiApplicationJobId='';
 state.page='cv';
 state.modal='';render();window.scrollTo({top:0,behavior:'smooth'});
}
function buildFreeCvLocally(base,source,target,description,mode){
 const cv={...base};
 const norm=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 if(mode==='import'&&source){
  const lines=source.split(/\n+/).map(v=>v.trim()).filter(Boolean);
  cv.email=cv.email||((source.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)||[])[0]||'');
  cv.phone=cv.phone||((source.match(/(?:\+33|0)[1-9](?:[ .-]?\d{2}){4}/)||[])[0]||'');
  cv.experience=cv.experience||lines.filter(v=>/20\d{2}|19\d{2}|stage|alternance|emploi|experience|technicien|assistant/i.test(norm(v))).slice(0,16).join('\n');
  cv.education=cv.education||lines.filter(v=>/diplome|bac|bts|licence|master|formation|certificat|cap|bep/i.test(norm(v))).slice(0,8).join('\n');
  cv.skills=cv.skills||lines.filter(v=>/competence|informatique|logiciel|anglais|excel|word|permis/i.test(norm(v))).slice(0,10).join(' · ');
  cv.summary=cv.summary||lines.slice(0,4).join(' ');
 }
 if(!String(cv.summary||'').trim()&&String(cv.role||target||'').trim()){
  cv.summary='Candidat en recherche d’un poste de '+(target||cv.role)+'. Souhaite présenter clairement son parcours et ses compétences, puis les développer au sein d’une équipe.';
 }
 let coverLetter='';
 if(mode==='tailor'){
  const keywords=[...new Set(norm((target||cv.role)+' '+description).split(/[^a-z0-9+#]+/).filter(v=>v.length>3))];
  const rank=text=>String(text||'').split(/\n+/).map((line,i)=>({line,i,score:keywords.reduce((n,k)=>n+(norm(line).includes(k)?1:0),0)})).sort((a,b)=>b.score-a.score||a.i-b.i).map(x=>x.line).join('\n');
  cv.role=target||cv.role;
  cv.experience=rank(cv.experience);
  cv.skills=rank(String(cv.skills||'').split(/[,;·|]+/).join('\n')).replace(/\n/g,' · ');
  const original=String(cv.summary||'').trim();
  const focus=keywords.filter(k=>norm(original+' '+cv.experience+' '+cv.skills).includes(k)).slice(0,5);
  cv.summary=[original,focus.length?'Compétences et expériences pertinentes pour le poste : '+focus.join(', ')+'.':''].filter(Boolean).join(' ');
  coverLetter='Madame, Monsieur,\n\nJe vous adresse ma candidature au poste de '+(target||cv.role||'à préciser')+(state.aiTargetCompany?' au sein de '+state.aiTargetCompany:'')+'. Mon parcours et mes compétences présentés dans le CV correspondent aux éléments pertinents de votre annonce. Je serais heureux d’échanger avec vous sur les besoins du poste.\n\nCordialement,\n'+(cv.name||'');
 }
 return {...cv,coverLetter};
}
async function generateCvWithAI(){
 if(!state.user){state.authMode='signin';state.modal='auth';render();toast('Connectez-vous pour utiliser le CV IA.');return}
 if(!premiumIsActive()){state.page='premium';render();toast('Le CV IA est inclus dans MIZAN Premium à 9,99 €/mois.');return}
 const mode=state.cvMode||'create';
 const target=(document.querySelector('#ai-target-job')?.value||state.aiTargetJobTitle||'').trim();
 const description=(document.querySelector('#ai-job-description')?.value||state.aiJobDescription||'').trim();
 state.aiTargetJobTitle=target;state.aiJobDescription=description;
 const source=mode==='import'?String(state.cvPdfText||'').trim():'';
 if(mode==='import'&&source.length<40){toast('Importez d’abord un PDF lisible.');return}
 const base=mode==='tailor'?{...state.cvBase}:{...state.cv};
 {
  for(const key of ['name','role','city','email','phone','summary','experience','education','skills'])if(/Votre prénom|Présentez ici|Votre formation/i.test(String(base[key]||'')))base[key]='';
  if(base.summary==='Personne organisée et motivée, je souhaite mettre mes compétences au service d’une équipe dynamique.')base.summary='';
  if(base.experience==='Présentez ici vos expériences, missions et réalisations.')base.experience='';
  if(base.education==='Votre formation et vos diplômes')base.education='';
  if(base.skills==='Organisation · Relation client · Bureautique')base.skills='';
 }
 if([base.name,base.role,base.summary,base.experience,base.education,base.skills,source].join(' ').trim().length<30){toast('Ajoutez quelques informations sur votre parcours avant de lancer la création.');return}
 if(mode==='tailor'&&!target){toast('Indiquez le métier souhaité ou choisissez une offre.');return}
 if(mode==='tailor'&&description.length<40){toast('Ajoutez la description de l’annonce (missions et compétences) pour obtenir un vrai CV ciblé.');document.querySelector('#ai-job-description')?.focus();return}
 state.aiBusy=true;state.aiProgress='Préparation de l’IA sur votre appareil…';render();
 try{
  const {generateCvLocally}=await import('./lib/local-cv-ai.js');
  const tailored=await generateCvLocally({
   mode,cv:base,targetJob:target,jobDescription:description,sourceText:source,
   onProgress:(message)=>{state.aiProgress=message;const el=document.querySelector('#cv-ai-progress');if(el)el.textContent=message;}
  });
  if(!tailored||typeof tailored!=='object')throw new Error('Réponse de l’IA locale invalide.');
  const isTailored=mode==='tailor'||Boolean(state.aiTargetJobId);
  const versionId=isTailored?String(state.aiTargetJobId||('manual-'+Date.now())):'';
  if(isTailored){
   const version={jobId:versionId,jobTitle:target||'CV personnalisé',companyName:state.aiTargetCompany||'',cvData:tailored,coverLetter:tailored.coverLetter||'',updatedAt:new Date().toISOString()};
   const job=state.jobs.find(x=>String(x.id)===versionId)||state.liveSearchJobs.find(x=>String(x.id)===versionId);
   if(job)version.companyName=job.company||'';
   state.cvVersions[versionId]=version;state.cvCurrentVersionId=versionId;state.aiCoverLetter=version.coverLetter;await persistCvVersion(version);
  }else{
   state.cvBase={...tailored};state.cvCurrentVersionId='';state.aiCoverLetter='';await persistBaseCv();
  }
  state.cv={...tailored};state.cvGenerated=true;localStorage.setItem('mizan-cv-generated','1');state.aiTargetJobId=isTailored?versionId:'';save();
  toast(mode==='tailor'?'Votre CV a été adapté localement à votre poste cible. Relisez-le avant envoi.':mode==='import'?'Votre CV a été analysé et amélioré sur votre appareil. Vérifiez les informations extraites.':'Votre CV a été créé sur votre appareil et enregistré.');
 }catch(error){
  console.warn('CV IA locale:',error);
   const fallbackResult=buildFreeCvLocally(base,source,target,description,mode);const fallback={...fallbackResult,role:target||fallbackResult.role||'Profil professionnel'};
  if(mode==='import'&&source){fallback.summary=fallback.summary||source.slice(0,900)}
  const fallbackIsTailored=mode==='tailor'||Boolean(state.aiTargetJobId);
  const fallbackId=fallbackIsTailored?String(state.aiTargetJobId||('manual-'+Date.now())):'';
  state.cv=fallback;state.aiCoverLetter=fallback.coverLetter||'';state.cvGenerated=true;localStorage.setItem('mizan-cv-generated','1');
  if(fallbackIsTailored){state.cvCurrentVersionId=fallbackId;state.aiTargetJobId=fallbackId;state.cvVersions[fallbackId]={jobId:fallbackId,jobTitle:target||'CV personnalisé',companyName:state.aiTargetCompany||'',cvData:fallback,coverLetter:fallback.coverLetter||'',updatedAt:new Date().toISOString()};persistCvVersion(state.cvVersions[fallbackId]);}
  else{state.cvBase={...fallback};state.cvCurrentVersionId='';persistBaseCv();}
  save();
  toast('Le moteur IA ne démarre pas sur cet appareil. Votre CV a tout de même été mis en page : vous pouvez le modifier directement.');
 }finally{state.aiBusy=false;state.aiProgress='';render()}
}
async function persistBaseCv(){if(!state.user)return;const {error}=await supabase.from('profiles').update({cv_data:state.cvBase}).eq('id',state.user.id);if(error)console.warn('MIZAN CV base:',error.message)}
async function loadCvVersions(){if(!state.user)return;const {data,error}=await supabase.from('candidate_cv_versions').select('job_id,job_title,company_name,cv_data,cover_letter,updated_at').eq('candidate_id',state.user.id).order('updated_at',{ascending:false}).limit(100);if(error){console.warn('MIZAN CV versions:',error.message);return}state.cvVersions=Object.fromEntries((data||[]).map(v=>[String(v.job_id),{jobId:String(v.job_id),jobTitle:v.job_title,companyName:v.company_name,cvData:v.cv_data||{},coverLetter:v.cover_letter||'',updatedAt:v.updated_at}]));save()}
async function persistCvVersion(v){if(!state.user)return;const {error}=await supabase.from('candidate_cv_versions').upsert({candidate_id:state.user.id,job_id:String(v.jobId),job_title:v.jobTitle||'CV adapté',company_name:v.companyName||'',cv_data:v.cvData||{},cover_letter:v.coverLetter||''},{onConflict:'candidate_id,job_id'});if(error){console.warn('MIZAN CV version:',error.message);toast('Version gardée sur cet appareil ; synchronisation du compte impossible.')}}
async function loadMyApplications(){
 if(!state.user){state.myApplications=[];return}
 const {data,error}=await supabase.from('applications').select('id,job_id,status,created_at,updated_at,jobs(title,company_name,city,source_url)').eq('candidate_id',state.user.id).order('created_at',{ascending:false}).limit(100);
 if(error){console.warn('MIZAN applications:',error.message);return}
 state.myApplications=data||[];
}
async function loadSubscription(){
 if(!state.user){state.subscription=null;return}
 const {data,error}=await supabase.from('subscriptions').select('status,current_period_end,cancel_at_period_end,stripe_customer_id').eq('user_id',state.user.id).maybeSingle();
 if(error){console.warn('MIZAN subscription:',error.message);return}
 state.subscription=data||null;
}
async function refreshSubscription(){
 await loadSubscription();render();
 const active=state.subscription&&["active","trialing"].includes(state.subscription.status);
 toast(active?"Votre abonnement Premium est actif.":"Le statut n’est pas encore actualisé. Réessayez dans quelques instants.");
}
async function subscribePremium(){
 if(!state.user){state.authMode='signin';state.modal='auth';render();toast('Connectez-vous pour souscrire.');return}
 const storageKey='mizan-premium-checkout-request';
 let saved=null;try{saved=JSON.parse(localStorage.getItem(storageKey)||'null')}catch{}
 if(!saved?.id||!saved?.createdAt||Date.now()-saved.createdAt>6*60*60*1000){
  saved={id:crypto.randomUUID(),createdAt:Date.now()};
  localStorage.setItem(storageKey,JSON.stringify(saved));
 }
 const {data,error}=await supabase.functions.invoke('create-checkout-session',{body:{requestKey:saved.id}});
 if(error||data?.error){
  let message=data?.error||'';
  if(error?.context?.json){try{const body=await error.context.json();message=body?.error||message}catch{}}
  toast(message||'Paiement indisponible. Vérifiez la configuration Stripe.');
  return;
 }
 if(data?.url)window.location.assign(data.url);else toast('Lien de paiement indisponible.');
}
async function managePremium(){
 if(!state.user){state.authMode='signin';state.modal='auth';render();toast('Connectez-vous pour gérer votre abonnement.');return}
 const {data,error}=await supabase.functions.invoke('customer-portal-session',{body:{}});
 if(error||data?.error){
  let message=data?.error||'';
  if(error?.context?.json){try{const body=await error.context.json();message=body?.error||message}catch{}}
  toast(message||'Gestion de l’abonnement indisponible. Réessayez.');
  return;
 }
 if(data?.url)window.location.assign(data.url);else toast('Lien de gestion indisponible.');
}
async function launchPremiumCampaign(){
 if(!state.user){state.authMode='signin';state.modal='auth';render();return}
 if(!premiumIsActive()){toast('Un abonnement Premium actif est nécessaire.');return}
 if(!state.campaignConsent){toast('Confirmez l’utilisation de votre CV pour préparer les dossiers.');return}
 const jobs=[...state.campaignSelected].map(id=>state.jobs.find(j=>String(j.id)===String(id))).filter(j=>j&&j.charterStatus==='approved'&&employerApplicationUrl(j)).slice(0,8);
 if(!jobs.length){toast('Sélectionnez au moins une offre examinée avec un lien direct vers le recruteur.');return}
 const base={...state.cvBase};
 if(![base.summary,base.experience,base.skills,base.education].some(x=>String(x||'').trim()&&!/Présentez ici|Votre formation|Personne organisée et motivée/.test(String(x)))){toast('Complète d’abord ton CV de référence.');state.page='cv';render();return}
 state.campaignBusy=true;state.campaignProgress='Démarrage de l’IA locale…';state.campaignResult=null;render();
 const prepared=[],failed=[];
 try{
  const {generateCvLocally}=await import('./lib/local-cv-ai.js');
  for(let i=0;i<jobs.length;i++){
   const job=jobs[i];state.campaignProgress='Dossier '+(i+1)+'/'+jobs.length+' · '+job.title;const note=document.querySelector('.campaign-actions small');if(note)note.textContent=state.campaignProgress+' · Ne ferme pas cette page.';
   try{
    const cv=await generateCvLocally({mode:'tailor',cv:base,targetJob:job.title,jobDescription:String(job.description||job.missionDetails||'').slice(0,2600),onProgress:msg=>{state.campaignProgress=String(msg||'Préparation…');const status=document.querySelector('.campaign-actions small');if(status)status.textContent=state.campaignProgress+' · Ne ferme pas cette page.'}});
    if(!String(cv.coverLetter||'').trim())throw new Error('Lettre non générée par le modèle local.');
    const version={jobId:String(job.id),jobTitle:job.title,companyName:job.company||'',cvData:cv,coverLetter:cv.coverLetter,updatedAt:new Date().toISOString()};
    state.cvVersions[String(job.id)]=version;await persistCvVersion(version);
    prepared.push({id:String(job.id),title:job.title,company:job.company,applyUrl:employerApplicationUrl(job),coverLetter:cv.coverLetter,cv,status:'ready'});trackApplication(job,'ready');
   }catch(error){failed.push({title:job.title,reason:error?.message||'Préparation impossible sur cet appareil.'})}
  }
  state.campaignResult={sent:[],prepared,failed};localStorage.setItem('mizan-campaign-result',JSON.stringify(state.campaignResult));
  if(prepared.length)toast(prepared.length+' dossier(s) prêt(s). Ouvre chaque formulaire et valide toi-même l’envoi.');else toast(failed[0]?.reason||'Aucun dossier n’a pu être préparé.');
 }catch(error){console.warn('MIZAN multi-postulation locale:',error);toast(error?.message||'Impossible de démarrer l’IA locale. Essaie Chrome ou Edge à jour avec WebGPU.');}
 finally{state.campaignBusy=false;state.campaignProgress='';render()}
}
async function initAuth(){
  const passwordRecovery=new URLSearchParams(window.location.hash.replace(/^#/,'')).get('type')==='recovery';
  const premiumReturn=new URLSearchParams(window.location.search).get('premium');
  if(premiumReturn){
    localStorage.removeItem('mizan-premium-checkout-request');
    const cleanUrl=new URL(window.location.href);cleanUrl.searchParams.delete('premium');
    window.history.replaceState({},'',cleanUrl.pathname+cleanUrl.search+cleanUrl.hash);
  }
  const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  let sessionResult={data:{session:null},error:null};
  try{
    sessionResult=await Promise.race([
      supabase.auth.getSession(),
      delay(3000).then(()=>({data:{session:null},error:{message:"Authentification temporairement indisponible"}}))
    ]);
  }catch(error){console.warn("MIZAN auth:",error)}
  if(sessionResult?.error)console.warn("MIZAN auth:",sessionResult.error.message);
  state.user=sessionResult?.data?.session?.user||null;
  const background=[];
  if(state.user){
    const profileTasks=Promise.all([loadProfile(),checkModerator(),loadSubscription(),loadMyApplications()]).then(async()=>{
      state.mapLocation=state.profile.city||"Paris";
      await refreshRadarDistances();
      render();
      if(state.isModerator)autoImportSources();
    }).catch(error=>console.warn("MIZAN account bootstrap:",error));
    background.push(profileTasks);
  }
  const serviceTask=loadServiceListings().then(()=>{if(state.page==="services")render()}).catch(error=>console.warn("MIZAN services:",error));
  background.push(serviceTask);
  const jobsTask=loadRemoteJobs().then(()=>{render();return refreshRadarDistances().then(()=>render())}).catch(error=>console.warn("MIZAN initial jobs:",error));
  background.push(jobsTask);
  await Promise.race([Promise.allSettled(background),delay(10000)]);
  render();
  if(passwordRecovery){state.modal='password-reset';render()}
  if(premiumReturn==='success'){toast('Paiement transmis à Stripe. L’accès Premium sera activé après confirmation.');setTimeout(()=>refreshSubscription(),1800)}
  if(premiumReturn==='cancel')toast('Souscription annulée. Aucun abonnement n’a été activé.');
  supabase.auth.onAuthStateChange((_event,session)=>{
    if(_event==="INITIAL_SESSION"&&state.user?.id===session?.user?.id)return;
    state.user=session?.user||null;
    if(state.user){Promise.all([loadProfile(),checkModerator(),loadSubscription(),loadMyApplications()]).then(async()=>{state.mapLocation=state.profile.city||"Paris";await refreshRadarDistances();render();if(state.isModerator)autoImportSources()})}
    else {state.isModerator=false;state.pendingJobs=[];state.profile={name:"Votre prénom",city:"Paris",email:"",headline:"À la recherche de nouvelles opportunités"};render()}
  });
}

async function loadProfile(){
  if(!state.user)return;
  const {data,error}=await supabase.from('profiles').select('full_name,city,headline,cv_path,cv_filename,cv_data').eq('id',state.user.id).maybeSingle();
  if(error){console.warn('MIZAN profile:',error.message);return}
  if(data){state.profile={...state.profile,name:data.full_name||state.profile.name,city:data.city||state.profile.city,headline:data.headline||state.profile.headline,email:state.user.email||'',cv_path:data.cv_path||'',cv_filename:data.cv_filename||''};if(data.cv_data&&Object.keys(data.cv_data).length){state.cvBase={...state.cvBase,...data.cv_data};state.cv={...state.cvBase};}else{await supabase.from('profiles').update({cv_data:state.cvBase}).eq('id',state.user.id)}}
  state.mapLocation=state.profile.city||'Paris';
  await loadCvVersions();
  await loadSavedJobs();
}
async function loadSavedJobs(){
  if(!state.user)return;
  const {data,error}=await supabase.from('saved_jobs').select('job_id').eq('candidate_id',state.user.id);
  if(error){console.warn('MIZAN saved jobs:',error.message);return}
  state.saved=new Set((data||[]).map(row=>row.job_id));save();
}
async function toggleSavedJob(jobId){
  const exists=state.saved.has(jobId);
  if(state.user){
    const result=exists?await supabase.from('saved_jobs').delete().eq('candidate_id',state.user.id).eq('job_id',jobId):await supabase.from('saved_jobs').insert({candidate_id:state.user.id,job_id:jobId});
    if(result.error){toast(result.error.message);return}
  }
  exists?state.saved.delete(jobId):state.saved.add(jobId);save();render();toast(exists?'Offre retirée des favoris.':'Offre ajoutée aux favoris.');
}
async function checkModerator(){
  if(!state.user){state.isModerator=false;state.pendingJobs=[];return}
  const {data,error}=await supabase.rpc('is_mizan_moderator');
  state.isModerator=!error&&data===true;
  if(state.isModerator)await loadModerationQueue();
  else state.pendingJobs=[];
}
async function loadModerationQueue(){
  if(!state.isModerator)return;
  const {data,error}=await supabase.from('jobs').select('id,title,description,city,contract_type,contract_label,salary_text,activity_sector,company_name,company_activity,products_services,mission_details,source_type,source_name,source_url,moderation_flags,created_at,employer_profiles(company_name)').eq('status','pending').order('created_at',{ascending:true}).limit(100);
  if(error){console.warn('MIZAN moderation:',error.message);return}
  state.pendingJobs=data||[];
}
async function importJobicy(){if(!state.isModerator||state.importBusy)return;state.importBusy=true;render();const {data,error}=await supabase.functions.invoke('import-jobicy');state.importBusy=false;if(error){render();toast('Import impossible : '+error.message);return}await loadModerationQueue();render();toast((data?.inserted??0)+' nouvelle(s) annonce(s) Jobicy ajoutée(s) à la modération.');}
async function importYubHubFrance(){if(!state.isModerator||state.importYubhubBusy)return;state.importYubhubBusy=true;render();const {data,error}=await supabase.functions.invoke('import-yubhub-france');state.importYubhubBusy=false;if(error){render();toast('Import YubHub impossible : '+error.message);return}await loadModerationQueue();render();toast((data?.inserted??0)+' nouvelle(s) annonce(s) YubHub ajoutée(s) à la modération.');}
async function importYubHubSearch(){if(!state.isModerator||state.importYubhubSearchBusy)return;state.importYubhubSearchBusy=true;render();const {data,error}=await supabase.functions.invoke('import-yubhub-search');state.importYubhubSearchBusy=false;if(error){render();toast('Recherche YubHub impossible : '+error.message);return}await loadModerationQueue();render();toast((data?.inserted??0)+' nouvelle(s) annonce(s) YubHub ajoutée(s) · '+(data?.pendingReview??0)+' à vérifier.');}
async function importCsp(){if(!state.isModerator||state.importCspBusy)return;state.importCspBusy=true;render();const {data,error}=await supabase.functions.invoke('import-csp');state.importCspBusy=false;if(error){render();toast('Import service public impossible : '+error.message);return}await loadModerationQueue();render();toast((data?.inserted??0)+' nouvelle(s) offre(s) du service public importée(s).');}
function moderationPage(){
  const rows=state.pendingJobs;
  return intro('ESPACE MODÉRATION · MIZAN','Les annonces à examiner.','Vérifiez l’activité réelle, les produits et services et les missions avant toute décision.')+
  '<section class="moderation-list"><div class="moderation-toolbar"><div><strong>Collecte des offres autorisées</strong><p>Automatique : YubHub France + télétravail Europe/monde toutes les 3 min · Stapply CC0 : 116 flux ATS et services publics (EURES, Bundesagentur, Workday, SAP, Oracle, etc.) parcourus automatiquement par lots · Jobicy et RemoteOK chaque heure · près de 11 000 pages carrières (LastRound AI CC BY 4.0 + Stapply CC0 + découvertes) : Greenhouse, Lever, Ashby, Workable, Recruitee, Teamtailor, Personio et Pinpoint · 1 017 pages Pinpoint · 20 pages contrôlées chaque minute · SmartRecruiters toutes les 5 min.</p></div><div class="moderation-import-actions"><button class="button button-dark" data-action="import-yubhub-search" '+(state.importYubhubSearchBusy?'disabled':'')+'>'+(state.importYubhubSearchBusy?'Recherche…':'YubHub · recherche élargie ↻')+'</button><button class="button button-light" data-action="import-csp" '+(state.importCspBusy?'disabled':'')+'>'+(state.importCspBusy?'Import…':'Service public ↻')+'</button><button class="button button-light" data-action="import-jobicy" '+(state.importBusy?'disabled':'')+'>'+(state.importBusy?'Import…':'Jobicy ↻')+'</button></div></div>'+(rows.length?rows.map(j=>'<article class="panel moderation-card"><div class="moderation-head"><div><span class="eyebrow">'+esc(j.company_name||j.employer_profiles?.company_name||'Employeur')+'</span><h2>'+esc(j.title)+'</h2><p>'+esc(j.city)+' · '+esc(j.contract_label||j.contract_type)+' · '+esc(j.activity_sector)+'</p></div><span class="pending-pill">À examiner</span></div><div class="moderation-facts"><div><strong>Activité réelle</strong><p>'+esc(j.company_activity||'Non renseignée')+'</p></div><div><strong>Produits et services</strong><p>'+esc(j.products_services||'Non renseignés')+'</p></div><div><strong>Missions</strong><p>'+esc(j.mission_details||j.description||'Non renseignées')+'</p></div><div><strong>Source</strong><p>'+esc(j.source_name||'Employeur MIZAN')+(j.source_url?' · <a href="'+esc(j.source_url)+'" target="_blank" rel="noopener noreferrer">Ouvrir la source ↗</a>':'')+'</p></div></div><div class="review-flags"><strong>Analyse automatique · aide au tri uniquement</strong><p>'+(j.moderation_flags?.length?j.moderation_flags.map(esc).join(' · '):'Aucun mot-clé sensible détecté. Cela ne prouve PAS que l’activité est conforme.')+'</p></div><div class="moderation-questions"><strong>Questions à poser à l’employeur si les réponses ne sont pas déjà prouvées</strong><ol><li>Quelle est l’activité exacte de l’entreprise et quelle part du chiffre d’affaires vient de chaque activité ?</li><li>Quels produits ou services sont vendus, financés ou fournis concrètement ?</li><li>Le poste implique-t-il de proposer, vendre, gérer ou promouvoir des prêts à intérêts ou des produits financiers à intérêts ?</li><li>Qui sont les clients et partenaires concernés ? Pouvez-vous fournir une source officielle qui confirme vos réponses ?</li></ol></div><div class="review-checklist"><strong>Contrôles obligatoires avant validation</strong><label><input type="checkbox" data-review-check="'+j.id+'"/> J’ai consulté l’annonce complète et une source officielle de l’entreprise.</label><label><input type="checkbox" data-review-check="'+j.id+'"/> J’ai vérifié l’activité réelle ainsi que les produits et services.</label><label><input type="checkbox" data-review-check="'+j.id+'"/> J’ai vérifié les missions réelles du poste, pas seulement son intitulé.</label><label><input type="checkbox" data-review-check="'+j.id+'"/> En cas de doute, j’ai interrogé l’employeur et consigné sa réponse.</label></div><label class="field">Compte rendu et éléments de preuve<textarea rows="3" data-review-note="'+j.id+'" placeholder="Source consultée, réponse de l’employeur, éléments vérifiés, raison de la décision..."></textarea></label><div class="moderation-actions"><button class="button button-light" data-job-id="'+j.id+'" data-review="rejected">Refuser</button><button class="button button-green" data-job-id="'+j.id+'" data-review="approved" '+(((j.moderation_flags||[]).some(x=>String(x).startsWith('BLOCAGE CHARTE'))||isBlockedActivity([j.company_name,j.title,j.activity_sector,j.company_activity,j.products_services,j.description,j.mission_details].join(' ')))?'disabled':'')+'>Valider selon la charte</button></div></div></article>').join(''):'<div class="empty-state roomy"><span>✓</span><strong>Aucune annonce en attente.</strong><p>Les nouvelles annonces déposées apparaîtront ici pour examen.</p></div>')+'</section>';
}
async function reviewJob(jobId,decision){
  if(!state.isModerator)return;
  const job=state.pendingJobs.find(x=>String(x.id)===String(jobId));
  const note=document.querySelector('[data-review-note="'+jobId+'"]')?.value.trim()||'';
  const checks=[...document.querySelectorAll('[data-review-check="'+jobId+'"]:checked')];
  const hardBlock=(job?.moderation_flags||[]).some(x=>String(x).startsWith('BLOCAGE CHARTE'))||isBlockedActivity([job?.company_name,job?.title,job?.activity_sector,job?.company_activity,job?.products_services,job?.description,job?.mission_details].join(' '));
  if(decision==='approved'){
    if(hardBlock){toast('Blocage charte détecté : cette annonce ne peut pas être validée. Refuse-la.');return}
    if(checks.length!==4){toast('Coche les 4 contrôles après vérification de l’annonce et de l’employeur.');return}
    if(note.length<20){toast('Ajoute un compte rendu précis (20 caractères minimum).');return}
  }
  const {error}=await supabase.rpc('review_mizan_job',{p_job_id:jobId,p_decision:decision,p_note:note});
  if(error){toast(error.message);return}
  await loadModerationQueue();await loadRemoteJobs();render();
  toast(decision==='approved'?'Offre validée et publiée.':'Offre refusée.');
}
function summarizePlainText(value,max=420){
 const raw=String(value||'').replace(/<script[\s\S]*?<\/script>/gi,' ').replace(/<style[\s\S]*?<\/style>/gi,' ').replace(/<[^>]+>/g,' ').replace(/&nbsp;/gi,' ').replace(/&amp;/gi,'&').replace(/&quot;/gi,'"').replace(/&#39;|&apos;/gi,"'").replace(/&lt;/gi,'<').replace(/&gt;/gi,'>').replace(/\s+/g,' ').trim();
 if(!raw)return '';
 const sentences=raw.split(/(?<=[.!?])\s+/).filter(Boolean),out=[];let used=0;
 for(const sentence of sentences){const clean=sentence.trim();if(!clean||out.some(x=>normalizeJobSearch(x)===normalizeJobSearch(clean)))continue;if(used+clean.length>max){if(!out.length)out.push(clean.slice(0,max-1).replace(/\s+\S*$/,'')+'…');break}out.push(clean);used+=clean.length}
 return out.join(' ');
}
async function searchEasyJobsLive(query,page=1,append=false){
 const q=String(query||'').trim();
 if(q.length<2){if(!append){state.liveSearchJobs=[];state.liveSearchHasMore=false;state.liveSearchPage=1}return true}
 const normalized=q.normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').toLowerCase();
 let term=q,workStudy=false;
 if(/\\b(alternance|apprentissage|apprenti)\\b/.test(normalized)){
  term=q.replace(/\\b(alternance|apprentissage|apprenti)\\b/ig,' ').trim()||'alternance';workStudy=true;
 }else if(/\\b(btp|batiment|construction|travaux publics|chantier)\\b/.test(normalized))term='bâtiment';
 else if(/\\b(jardin|jardinier|jardinerie|horticulture|paysagiste|espaces verts)\\b/.test(normalized))term='jardinier';
 else if(/\\b(informatique|informaticien|developpeur|developer|cyber|reseau|systeme)\\b/.test(normalized))term='informatique';
 try{
  const url=new URL('https://api.easyjobs.fr/public/v1/jobs/search');
  url.searchParams.set('query',term);url.searchParams.set('location',state.searchLocation||'France');
  url.searchParams.set('published_within_days','30');url.searchParams.set('page',String(page));url.searchParams.set('limit','20');
  if(workStudy)url.searchParams.set('work_study','true');
  const response=await fetch(url,{headers:{Accept:'application/json'},cache:'no-store'});
  if(!response.ok)throw new Error('EasyJobs HTTP '+response.status);
  const payload=await response.json(),prior=append?state.liveSearchJobs:[];
  const known=new Set([...state.jobs.map(j=>String(j.sourceUrl||'')),...prior.map(j=>String(j.sourceUrl||''))]);
  const incoming=[];
  for(const raw of Array.isArray(payload.data)?payload.data:[]){
   const sourceUrl=String(raw.job_url||'').trim();let parsed;
   try{parsed=new URL(sourceUrl)}catch{continue}
   if(parsed.protocol!=='https:'||!['easyjobs.fr','www.easyjobs.fr'].includes(parsed.hostname)||known.has(sourceUrl))continue;
   const title=String(raw.title||'').trim(),company=String(raw.subsidiary||raw.company_name||raw.company||'Employeur non communiqué').trim();
   if(!title)continue;
   const rawContract=String(raw.contract_type||raw.contract_label||'');
   const contract=raw.is_work_study===true||/altern|apprent/i.test(rawContract)?'Alternance':/stage/i.test(rawContract)?'Stage':/\\bcdi\\b|indetermine/i.test(rawContract)?'CDI':/\\bcdd\\b|determine/i.test(rawContract)?'CDD':/interim|temporaire/i.test(rawContract)?'Intérim':'Autre';
   const place=[raw.location,raw.postcode,raw.region].filter(Boolean).join(' · ')||'France · lieu à préciser';
   const validThrough=raw.valid_through?new Date(raw.valid_through):null;
   if(validThrough&&!Number.isNaN(validThrough.getTime())&&validThrough.getTime()<Date.now())continue;
   const description=String(raw.position||raw.description||raw.profile||raw.snippet||'').slice(0,5000);
   const job={id:'easyjobs-live:'+String(raw.id||sourceUrl),company,initials:company.slice(0,1).toUpperCase(),title,city:place,distance:null,contract,contractLabel:raw.contract_label||raw.contract_type||contract,salary:raw.salary||'Salaire non communiqué',remote:/remote|teletravail|hybrid|hybride/i.test(String(raw.remote_work_mode||'')),entry:/debutant accepte|sans experience|junior/i.test(String(raw.experience||'')+' '+description.slice(0,300)),activity:raw.activity_sector||raw.sector||raw.industry||'Secteur à vérifier',dress:'Non renseignée',description,missionDetails:String(raw.profile||''),tasks:[],charterStatus:'unverified',sourceUrl,sourceName:'EasyJobs',sourceId:'easyjobs:'+String(raw.id||sourceUrl),sourceUpdatedAt:raw.updated_at||raw.date||null,postedAt:raw.date||raw.updated_at||null,applicationDeadline:raw.valid_through||null,color:'mint',liveSearch:true,externalOnly:true};
   if(jobIsBlocked(job))continue;
   known.add(sourceUrl);incoming.push(job);
  }
  state.liveSearchJobs=[...prior,...incoming];
  state.liveSearchPage=page;
  state.liveSearchHasMore=Boolean(payload.pagination?.has_next||payload.pagination?.hasNext||Number(payload.pagination?.total||payload.pagination?.total_count||0)>page*20);
  return true;
 }catch(error){
  console.warn('MIZAN EasyJobs:',error?.message||error);
  if(!append){state.liveSearchJobs=[];state.liveSearchHasMore=false;state.liveSearchPage=1}
  return false;
 }
}

function summarizeJobText(description,missions){
 const parts=[description,missions].map(x=>summarizePlainText(x,900)).filter(Boolean);
 const unique=[];for(const part of parts){for(const sentence of part.split(/(?<=[.!?])\s+/)){const clean=sentence.trim();if(clean&&!unique.some(x=>normalizeJobSearch(x)===normalizeJobSearch(clean)))unique.push(clean)}}
 const summary=unique.join(' ');
 if(!summary)return '<p class="detail-empty">Aucune description détaillée fournie par l’employeur.</p>';
 return '<p>'+esc(summarizePlainText(summary,520))+'</p>';
}
function formatJobText(value){
 const raw=String(value||'').replace(/<script[\s\S]*?<\/script>/gi,' ').replace(/<style[\s\S]*?<\/style>/gi,' ').replace(/<br\s*\/?\s*>/gi,'\n').replace(/<\/(p|div|li|h[1-6]|section)>/gi,'\n').replace(/<li[^>]*>/gi,'• ').replace(/<[^>]+>/g,' ').replace(/&nbsp;/gi,' ').replace(/&amp;/gi,'&').replace(/&quot;/gi,'"').replace(/&#39;|&apos;/gi,"'").replace(/&lt;/gi,'<').replace(/&gt;/gi,'>').replace(/[ \t]+/g,' ').replace(/\r/g,'').trim();
 if(!raw)return '<p class="detail-empty">Information non communiquée par l’employeur.</p>';
 let lines=raw.split(/\n+/).map(x=>x.trim()).filter(Boolean);
 if(lines.length===1&&lines[0].length>380){const sentences=lines[0].split(/(?<=[.!?])\s+(?=[A-ZÀ-ÖØ-Þ0-9•])/);if(sentences.length>3){lines=[];for(let i=0;i<sentences.length;i+=3)lines.push(sentences.slice(i,i+3).join(' '))}}
 let out='',paragraph=[];const flush=()=>{if(paragraph.length){out+='<p>'+esc(paragraph.join(' '))+'</p>';paragraph=[]}};
 for(const line of lines){if(/^([•*▪–-])\s*/.test(line)){flush();out+='<div class="detail-bullet"><span>✓</span><p>'+esc(line.replace(/^([•*▪–-])\s*/,''))+'</p></div>'}else paragraph.push(line)}
 flush();return out||'<p class="detail-empty">Information non communiquée par l’employeur.</p>';
}
async function loadRemoteJobs(searchQuery='',append=false){
  const requestId=++jobSearchSeq;
  state.databaseUnavailable=false;
  const searchText=String(searchQuery||'').trim();
  let request=supabase.from('jobs').select('id,title,description,mission_details,company_activity,products_services,city,contract_type,contract_label,salary_text,activity_sector,company_name,remote_possible,entry_level,dress_code_policy,source_url,charter_status,employer_id,employer_profiles(company_name,sector),source_name,source_id,created_at').eq('status','active').eq('charter_status','approved').order('created_at',{ascending:false}).order('id',{ascending:true});
  if(state.contract&&state.contract!=='Tous les contrats')request=request.eq('contract_type',state.contract);
  if(state.entry)request=request.eq('entry_level',true);
  if(searchText.length>=2){
    const groupTerms=JOB_SEARCH_GROUPS.filter(group=>group.re.test(normalizeJobSearch(searchText))).flatMap(group=>group.terms);
    const terms=[searchText,...groupTerms.slice(0,8),...romeTermsForQuery(searchText).slice(0,1)];
    const uniqueTerms=[...new Set(terms.map(term=>String(term||'').replace(/[\\"():!&|*]/g,' ').replace(/\\s+/g,' ').trim()).filter(term=>term.length>=2))];
    const webQuery=uniqueTerms.map(term=>'"'+term.replace(/"/g,' ')+'"').join(' OR ');
    if(webQuery)request=request.textSearch('search_vector',webQuery,{type:'websearch',config:'simple'});
  }
  const offset=append?state.jobSearchOffset:0;
  let timeoutId;
  const timeout=new Promise(resolve=>{timeoutId=setTimeout(()=>resolve({data:null,error:{message:"Délai Supabase dépassé · bascule vers les sources partenaires"}}),4500)});
  const result=await Promise.race([request.range(offset,offset+19),timeout]);
  clearTimeout(timeoutId);
  const {data,error}=result;
  if(requestId!==jobSearchSeq)return;
  if(error){
    state.databaseUnavailable=false;
    console.warn('MIZAN jobs: base indisponible, bascule vers la recherche externe.',error.message);
    state.jobs=[];
    // Les résultats externes restent accessibles même si la base Supabase ne répond plus.
    const externalQuery=searchText.length>=2?searchText:'';
    const liveOk=await searchYubhubLive(externalQuery,append?state.liveSearchPage+1:1,false);
    if(requestId!==jobSearchSeq)return false;
    state.jobSearchHasMore=Boolean(state.liveSearchHasMore);
    state.jobSearchOffset=append?state.jobSearchOffset:0;
    return liveOk;
  }
  const activityFR=(value)=>{const raw=String(value||'').trim();const key=raw.toLowerCase().replace(/&/g,'and').replace(/\s+/g,' ');const dict={'information technology':'Informatique','software development':'Informatique / développement','it support':'Support informatique','food service':'Restauration','food preparation':'Restauration','food preparation and serving':'Restauration','cleaning and maintenance':'Entretien / nettoyage','building and grounds cleaning':'Entretien / nettoyage','skilled trades':'Métiers manuels / bâtiment','personal care':'Services à la personne','personal care and service':'Services à la personne','healthcare support':'Santé / aide à la personne','transportation and logistics':'Transport / logistique','administrative support':'Administration','manufacturing and production':'Industrie / production','retail and sales':'Commerce / vente','hospitality and tourism':'Hôtellerie / tourisme','construction and extraction':'Bâtiment / travaux publics','installation maintenance and repair':'Maintenance / réparation','community and social service':'Social / accompagnement','farming fishing and forestry':'Agriculture','protective service':'Sécurité','computer software':'Logiciels / informatique','computer networking':'Réseaux informatiques','telecommunications':'Télécommunications','warehousing':'Logistique / entrepôt','transportation':'Transport','food and beverage':'Restauration','food & beverage':'Restauration','hospitality':'Hôtellerie-restauration','retail':'Commerce / vente','construction':'Bâtiment / travaux publics','facilities services':'Entretien / nettoyage','health care':'Santé','healthcare':'Santé','accounting':'Comptabilité','human resources':'Ressources humaines','manufacturing':'Industrie / production','agriculture':'Agriculture','horticulture':'Jardinage / espaces verts','landscaping':'Jardinage / espaces verts','grounds maintenance':'Jardinage / espaces verts','security and investigations':'Sécurité','education management':'Éducation','consumer services':'Services aux particuliers','customer service':'Relation client','marketing and advertising':'Marketing / publicité','administration':'Administration','logistics and supply chain':'Logistique / transport','automotive':'Automobile / mécanique','technology':'Informatique / technologie','sales':'Vente / commerce','manufacturing':'Industrie / production','healthcare':'Santé','automotive':'Automobile','motorsport':'Sport automobile','design':'Design / création','hospitality':'Hôtellerie-restauration','finance':'Finance (à vérifier)','education':'Éducation','logistics':'Logistique','transportation':'Transport','construction':'Bâtiment / travaux publics','retail':'Commerce / vente','facilities services':'Entretien / nettoyage','food and beverage':'Restauration','customer service':'Relation client','administration':'Administration','human resources':'Ressources humaines','accounting':'Comptabilité','agriculture':'Agriculture','security':'Sécurité','telecommunications':'Télécommunications','real estate':'Immobilier','energy':'Énergie','real estate':'Immobilier','hospital and health care':'Santé','mechanical or industrial engineering':'Ingénierie industrielle','civil engineering':'Génie civil','industrial engineering':'Ingénierie industrielle','environmental services':'Environnement','renewables and environment':'Énergies renouvelables','oil and energy':'Énergie','utilities':'Services énergétiques','architecture and planning':'Architecture / urbanisme','electrical/electronic manufacturing':'Industrie électrique et électronique','building materials':'Matériaux de construction','management consulting':'Conseil','business consulting and services':'Conseil aux entreprises','staffing and recruiting':'Recrutement','aerospace':'Aéronautique et spatial','automated manufacturing':'Automatisme industriel','mechanical engineering':'Ingénierie mécanique','civil infrastructure':'Infrastructures'};const partial=Object.entries(dict).sort((a,b)=>b[0].length-a[0].length).find(([source])=>key.includes(source));return dict[key]||partial?.[1]||raw;};
  const titleFR=(value)=>{const raw=String(value||'').trim();const key=raw.toLowerCase().replace(/[–—]/g,'-').replace(/\s+/g,' ');const dict={'software engineer':'Ingénieur logiciel','senior software engineer':'Ingénieur logiciel senior','frontend developer':'Développeur front-end','front-end developer':'Développeur front-end','backend developer':'Développeur back-end','back-end developer':'Développeur back-end','full stack developer':'Développeur full stack','full-stack developer':'Développeur full stack','data analyst':'Analyste de données','data engineer':'Ingénieur data','product manager':'Chef de produit','project manager':'Chef de projet','customer support specialist':'Chargé de support client','customer support representative':'Conseiller clientèle','customer success manager':'Responsable expérience client','sales manager':'Responsable commercial','account executive':'Commercial grands comptes','sales development representative':'Commercial sédentaire','marketing manager':'Responsable marketing','digital marketing specialist':'Spécialiste marketing digital','graphic designer':'Graphiste','ux designer':'Designer UX','ui designer':'Designer UI','recruiter':'Chargé de recrutement','talent acquisition specialist':'Chargé de recrutement','human resources manager':'Responsable des ressources humaines','hr manager':'Responsable RH','administrative assistant':'Assistant administratif','executive assistant':'Assistant de direction','virtual assistant':'Assistant virtuel','operations manager':'Responsable des opérations','business analyst':'Analyste métier','quality assurance engineer':'Ingénieur assurance qualité','qa engineer':'Ingénieur tests logiciels','devops engineer':'Ingénieur DevOps','accountant':'Comptable','office manager':'Responsable de bureau','intern':'Stagiaire','warehouse worker':'Préparateur de commandes','warehouse operative':'Agent logistique','warehouse associate':'Agent logistique','order picker':'Préparateur de commandes','picker packer':'Préparateur de commandes','forklift operator':'Cariste','stock clerk':'Magasinier','material handler':'Manutentionnaire','logistics assistant':'Agent logistique','cleaner':'Agent de nettoyage','cleaning operative':'Agent d\'entretien','janitor':'Agent d\'entretien','housekeeper':'Employé d\'étage / Agent d\'entretien','housekeeping':'Employé d\'étage','delivery driver':'Chauffeur-livreur','courier':'Coursier','truck driver':'Chauffeur poids lourd','van driver':'Chauffeur-livreur','bus driver':'Conducteur de bus','kitchen assistant':'Aide de cuisine','kitchen porter':'Plongeur','cook':'Cuisinier','chef':'Chef cuisinier','line cook':'Commis de cuisine','waiter':'Serveur','waitress':'Serveuse','server':'Serveur','dishwasher':'Plongeur','retail assistant':'Employé de commerce','sales assistant':'Vendeur','sales associate':'Vendeur','cashier':'Hôte de caisse','store associate':'Employé polyvalent de magasin','shop assistant':'Vendeur','retail worker':'Employé de commerce','construction worker':'Ouvrier du bâtiment','labourer':'Manœuvre bâtiment','laborer':'Manœuvre bâtiment','mason':'Maçon','bricklayer':'Maçon','electrician':'Électricien','plumber':'Plombier','painter':'Peintre en bâtiment','carpenter':'Menuisier','security guard':'Agent de sécurité','security officer':'Agent de sécurité','receptionist':'Agent d\'accueil','front desk':'Agent d\'accueil','office clerk':'Employé administratif','admin assistant':'Assistant administratif','data entry clerk':'Opérateur de saisie','care assistant':'Aide-soignant','healthcare assistant':'Aide-soignant','nursing assistant':'Aide-soignant','home care aide':'Aide à domicile','caregiver':'Auxiliaire de vie','nurse':'Infirmier','production operator':'Opérateur de production','factory worker':'Agent de production','packer':'Agent de conditionnement','packaging operative':'Agent de conditionnement','assembly operator':'Agent de montage','manufacturing operative':'Opérateur de fabrication','farm worker':'Ouvrier agricole','agricultural worker':'Ouvrier agricole','gardener':'Jardinier','groundskeeper':'Agent des espaces verts','landscaper':'Jardinier paysagiste','horticulturist':'Horticulteur','nursery worker':'Ouvrier en pépinière','garden centre assistant':'Vendeur en jardinerie','garden center assistant':'Vendeur en jardinerie','landscape gardener':'Jardinier paysagiste','bookkeeper':'Aide-comptable','payroll assistant':'Assistant paie','payroll clerk':'Gestionnaire de paie','accounts assistant':'Assistant comptable','sales representative':'Commercial','marketing assistant':'Assistant marketing','marketing specialist':'Chargé de marketing','recruiter':'Chargé de recrutement','hr assistant':'Assistant RH','human resources':'Ressources humaines','maintenance technician':'Technicien de maintenance','mechanic':'Mécanicien','repair technician':'Technicien réparateur','service technician':'Technicien de service','taxi driver':'Chauffeur VTC','it support specialist':'Technicien support informatique','it support engineer':'Technicien support informatique','it technician':'Technicien informatique','help desk technician':'Technicien support informatique','helpdesk technician':'Technicien support informatique','systems administrator':'Administrateur systèmes','system administrator':'Administrateur systèmes','network engineer':'Ingénieur réseaux','network administrator':'Administrateur réseaux','technical support engineer':'Technicien support informatique','technical support specialist':'Technicien support informatique','software developer':'Développeur logiciel','junior software developer':'Développeur logiciel junior','customer service agent':'Conseiller clientèle','customer service representative':'Conseiller clientèle','customer support agent':'Chargé de support client','warehouse team member':'Agent logistique','delivery associate':'Agent de livraison','general labourer':'Manœuvre','general laborer':'Manœuvre','grounds maintenance worker':'Agent des espaces verts','food service worker':'Employé de restauration','barista':'Barista','dishwashing attendant':'Plongeur','hotel housekeeper':'Employé d’étage','hotel receptionist':'Réceptionniste','call center agent':'Téléconseiller','call centre agent':'Téléconseiller','sales assistant':'Vendeur','retail sales associate':'Vendeur en magasin','storekeeper':'Magasinier','forklift driver':'Cariste','cleaning staff':'Agent de nettoyage','support specialist':'Spécialiste support','business development manager':'Responsable développement commercial','department assistant':'Assistant de service','operations assistant':'Assistant des opérations','logistics coordinator':'Coordinateur logistique','maintenance worker':'Agent de maintenance','maintenance assistant':'Assistant maintenance','production technician':'Technicien de production','quality technician':'Technicien qualité','reservation agent':'Agent de réservation','reservations agent':'Agent de réservation','housekeeping assistant':'Assistant gouvernant','front office agent':'Agent d’accueil','reception and control assistant':'Agent d’accueil et de contrôle','customer service specialist':'Chargé de relation client','sales consultant':'Conseiller commercial','commercial manager':'Responsable commercial','accounting assistant':'Assistant comptable','finance assistant':'Assistant financier','store assistant':'Employé de magasin','general assistant':'Employé polyvalent'};const partial=[
 [/\\b(it support|help ?desk|service desk)\\b/i,'Technicien support informatique'],
 [/\\b(software engineer|software developer)\\b/i,'Développeur logiciel'],
 [/\\bfront[- ]end developer\\b/i,'Développeur front-end'],
 [/\\bback[- ]end developer\\b/i,'Développeur back-end'],
 [/\\bfull[- ]stack developer\\b/i,'Développeur full stack'],
 [/\\b(customer service|customer support)\\b/i,'Conseiller clientèle'],
 [/\\b(warehouse|order picker|picker packer)\\b/i,'Agent logistique'],
 [/\\b(delivery driver|courier)\\b/i,'Chauffeur-livreur'],
 [/\\b(cleaner|cleaning|janitor|housekeeper)\\b/i,'Agent de nettoyage'],
 [/\\b(waiter|waitress|server)\\b/i,'Serveur / Serveuse'],
 [/\\b(cook|chef)\\b/i,'Cuisinier / Cuisinière'],
 [/\\b(dishwasher|kitchen porter)\\b/i,'Plongeur / Plongeuse'],
 [/\\bcashier\\b/i,'Hôte / Hôtesse de caisse'],
 [/\\b(retail assistant|sales assistant|sales associate)\\b/i,'Vendeur / Vendeuse'],
 [/\\b(general laborer|general labourer|construction worker)\\b/i,'Manœuvre / Ouvrier'],
 [/\\b(security guard|security officer)\\b/i,'Agent de sécurité'],
 [/\\b(receptionist|front desk)\\b/i,'Agent d’accueil'],
 [/\\b(care assistant|caregiver|home care)\\b/i,'Aide à domicile'],
 [/\\bmaintenance technician\\b/i,'Technicien de maintenance'],
 [/\\b(production operator|factory worker)\\b/i,'Agent de production'],
 [/\\b(farm worker|agricultural worker)\\b/i,'Ouvrier agricole'],
 [/\\bdriver\\b/i,'Chauffeur'],
 [/\\bnurse\\b/i,'Infirmier / Infirmière'],
 [/\\btechnician\\b/i,'Technicien / Technicienne'],
 [/\\bassistant\\b/i,'Assistant / Assistante'],
 [/\\bmanager\\b/i,'Responsable']
];return dict[key]||partial.find(([pattern])=>pattern.test(raw))?.[1]||raw;};
  const mapped=(data||[]).map(j=>({id:j.id,employerId:j.employer_id||null,company:j.company_name||j.employer_profiles?.company_name||'Employeur',initials:(j.company_name||j.employer_profiles?.company_name||'M').slice(0,1).toUpperCase(),title:titleFR(j.title),originalTitle:j.title,city:j.city||'Lieu à préciser',distance:null,contract:j.contract_type,contractLabel:j.contract_label,salary:j.salary_text,remote:j.remote_possible,entry:j.entry_level,activity:activityFR(j.activity_sector),originalActivity:j.activity_sector,dress:j.dress_code_policy||'Non renseignée',postedAt:String(j.source_id||'').startsWith('joa:')?(j.source_updated_at||j.created_at):j.created_at,sourceUpdatedAt:j.source_updated_at||null,applicationDeadline:j.application_deadline||null,color:'mint',description:j.description,missionDetails:j.mission_details||'',companyActivity:j.company_activity||'',productsServices:j.products_services||'',tasks:[],charterStatus:j.charter_status,sourceUrl:j.source_url,sourceName:j.source_name,sourceId:j.source_id,demo:false}));
  state.jobs=mapped;
  state.jobSearchOffset=offset+mapped.length;
  const externalQuery=searchText||(state.contract==='Alternance'?'alternance':'');
  await searchYubhubLive(externalQuery,append?state.liveSearchPage+1:1,false);
  state.jobSearchHasMore=mapped.length===20||state.liveSearchHasMore;
  return true;
}
async function sendPasswordReset(){
 const email=(document.querySelector('#auth-email')?.value||'').trim();
 if(!email){toast('Saisissez votre adresse e-mail avant de demander un lien de réinitialisation.');document.querySelector('#auth-email')?.focus();return}
 const {error}=await supabase.auth.resetPasswordForEmail(email,{redirectTo:window.location.origin+window.location.pathname});
 if(error){toast(error.message||'Impossible d’envoyer le lien de réinitialisation.');return}
 state.modal='';render();toast('Si un compte correspond à cette adresse, un lien de réinitialisation vient d’être envoyé.');
}
async function handlePasswordReset(e){
 e.preventDefault();
 const form=e.currentTarget,password=form.querySelector('#new-password')?.value||'';
 if(password.length<8){toast('Le mot de passe doit contenir au moins 8 caractères.');return}
 const button=form.querySelector('button[type="submit"]');if(button)button.disabled=true;
 const {error}=await supabase.auth.updateUser({password});
 if(error){toast(error.message||'Impossible de modifier le mot de passe.');if(button)button.disabled=false;return}
 state.modal='';render();toast('Mot de passe modifié. Vous pouvez vous reconnecter.');
}
function authErrorMessage(error){
  const raw=String(error?.message||'').trim();
  const key=raw.toLowerCase();
  if(/invalid login credentials|invalid email or password/.test(key))return 'Adresse e-mail ou mot de passe incorrect.';
  if(/email not confirmed/.test(key))return 'Confirmez votre adresse e-mail depuis le message reçu avant de vous connecter.';
  if(/user already registered|already registered/.test(key))return 'Cette adresse e-mail possède déjà un compte. Choisissez « Se connecter ».';
  if(/password should be at least|password.*characters/.test(key))return 'Le mot de passe doit contenir au moins 8 caractères.';
  if(/email.*invalid|invalid.*email/.test(key))return 'Cette adresse e-mail semble invalide.';
  if(/too many requests|rate limit/.test(key))return 'Trop de tentatives. Patientez quelques minutes avant de réessayer.';
  if(/failed to fetch|network|timeout|522|503/.test(key))return 'Le service de connexion est momentanément inaccessible. Réessayez dans quelques instants.';
  return raw||'Une erreur est survenue pendant la connexion.';
}
async function handleAuth(e){
  e.preventDefault();
  const form=e.currentTarget,mode=state.authMode==='signup'?'signup':'signin';
  const email=(form.querySelector('#auth-email')?.value||'').trim().toLowerCase();
  const password=form.querySelector('#auth-password')?.value||'';
  const name=(form.querySelector('#auth-name')?.value||'').trim();
  const submitter=form.querySelector('button[type="submit"]');
  if(!email){toast('Saisissez votre adresse e-mail.');form.querySelector('#auth-email')?.focus();return}
  const emailInput=form.querySelector('#auth-email');if(emailInput&&!emailInput.checkValidity()){toast('Vérifiez le format de votre adresse e-mail.');emailInput.focus();return}
  if(password.length<8){toast('Le mot de passe doit contenir au moins 8 caractères.');form.querySelector('#auth-password')?.focus();return}
  if(mode==='signup'&&!name){toast('Saisissez votre nom et prénom pour créer le compte.');form.querySelector('#auth-name')?.focus();return}
  if(submitter){submitter.disabled=true;submitter.textContent=mode==='signup'?'Création…':'Connexion…'}
  try{
    if(mode==='signup'){
      const {data,error}=await supabase.auth.signUp({email,password,options:{data:{full_name:name},emailRedirectTo:window.location.origin+window.location.pathname}});
      if(error)throw error;
      if(data.user&&!data.session&&Array.isArray(data.user.identities)&&data.user.identities.length===0)throw new Error('Cette adresse e-mail possède déjà un compte. Choisissez « Se connecter ».');
      if(data.session){state.user=data.user;await loadProfile();const pending=state.pendingAiApplicationJobId;state.pendingAiApplicationJobId='';if(pending)startAiApplication(pending);else{state.modal='';render()}toast('Compte créé. Bienvenue sur MIZAN.')}
      else {state.modal='';render();toast('Compte créé : confirmez votre adresse e-mail pour vous connecter.')}
    }else{
      const {data,error}=await supabase.auth.signInWithPassword({email,password});
      if(error)throw error;
      state.user=data.user;await Promise.all([loadProfile(),checkModerator(),loadSubscription(),loadMyApplications()]);const pending=state.pendingAiApplicationJobId;state.pendingAiApplicationJobId='';if(pending)startAiApplication(pending);else{state.modal='';render()}toast('Connexion réussie. Bienvenue !');
    }
  }catch(err){toast(authErrorMessage(err));if(submitter){submitter.disabled=false;submitter.textContent=mode==='signup'?'Créer mon compte':'Se connecter'}}
}
async function persistProfile(){
  if(!state.user)return;
  const {error}=await supabase.from('profiles').update({full_name:state.profile.name,city:state.profile.city,headline:state.profile.headline}).eq('id',state.user.id);
  if(error)toast('Profil non synchronisé : '+error.message);
  else toast('Profil synchronisé avec votre compte.');
}

function employerApplicationUrl(job){
  const raw=String(job?.applyUrl||job?.applicationUrl||job?.apply_url||job?.sourceUrl||job?.source_url||job?.url||'').trim();
  if(!raw)return '';
  try{
    const url=new URL(raw);
    if(url.protocol!=='https:')return '';
    const host=url.hostname.toLowerCase().replace(/^www\\./,'');
    const aggregators=['indeed.com','linkedin.com','glassdoor.com','jooble.org','jobrapido.com','talent.com','careerjet.com','monster.com','welcometothejungle.com','adzuna.com'];
    if(aggregators.some(domain=>host===domain||host.endsWith('.'+domain)))return '';
    return url.href;
  }catch{return ''}
}
function continueExternalApplication(jobId){
  const job=state.jobs.find(j=>String(j.id)===String(jobId))||state.liveSearchJobs.find(j=>String(j.id)===String(jobId));
  if(!job)return;
  const applyUrl=employerApplicationUrl(job);
  if(!applyUrl){toast('Aucun lien de candidature valide n’est disponible pour cette annonce.');return}
  trackApplication(job,'opened');
  window.open(applyUrl,'_blank','noopener,noreferrer');
  state.modal='';render();
  toast('Annonce originale ouverte. Termine ta candidature sur le site indiqué.');
}
async function submitApplication(jobId){
  const job=state.jobs.find(j=>String(j.id)===String(jobId))||state.liveSearchJobs.find(j=>String(j.id)===String(jobId));
  if(!job)return;
  if(!employerApplicationUrl(job)){toast('Aucun lien de candidature valide n’est disponible pour cette annonce. Elle doit être corrigée avant publication.');return}
  state.applyChoiceJobId=String(job.id);
  state.modal='apply-choice';
  render();
}
async function signOut(){
  const {error}=await supabase.auth.signOut();
  if(error){toast(error.message);return}
  state.user=null;state.modal='';render();toast('Vous êtes déconnecté.');
}

async function extractPdfText(file){
  if(!window.pdfjsLib)throw new Error('Le lecteur PDF n’est pas encore chargé. Réessayez dans quelques secondes.');
  const pdfjs=window.pdfjsLib;
  pdfjs.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  const pdf=await pdfjs.getDocument({data:await file.arrayBuffer()}).promise;
  const pages=[];
  for(let pageNo=1;pageNo<=Math.min(pdf.numPages,12);pageNo++){
    const page=await pdf.getPage(pageNo);
    const content=await page.getTextContent();
    pages.push(content.items.map(item=>item.str||'').join(' '));
  }
  return pages.join('\n').replace(/[ \t]+/g,' ').replace(/\n{3,}/g,'\n\n').trim().slice(0,4500);
}
async function uploadCV(e){
  const file=e.target.files?.[0];if(!file)return;
  if(!state.user){state.authMode='signin';state.modal='auth';render();toast('Connectez-vous pour importer votre CV.');return}
  if(file.type!=='application/pdf'||file.size>10*1024*1024){toast('Choisissez un PDF de 10 Mo maximum.');e.target.value='';return}
  const status=document.querySelector('#cv-upload-status');if(status)status.textContent='Lecture du CV…';
  try{state.cvPdfText=await extractPdfText(file);if(state.cvPdfText.length<40)throw new Error('Ce PDF ne contient pas de texte sélectionnable. Essayez un PDF non scanné ou remplissez les champs manuellement.')}
  catch(error){state.cvPdfText='';if(status)status.textContent='Extraction indisponible';toast(error.message||'Lecture du PDF impossible.');return}
  const safeName=file.name.replace(/[^a-zA-Z0-9._-]/g,'_');
  const path=state.user.id+'/'+Date.now()+'-'+safeName;
  const {error:uploadError}=await supabase.storage.from('candidate-cvs').upload(path,file,{contentType:'application/pdf',upsert:false});
  if(uploadError){toast('Import impossible : '+uploadError.message);if(status)status.textContent='Import impossible';return}
  const {error:profileError}=await supabase.from('profiles').update({cv_path:path,cv_filename:file.name,cv_updated_at:new Date().toISOString()}).eq('id',state.user.id);
  if(profileError){await supabase.storage.from('candidate-cvs').remove([path]);toast('CV importé mais profil non mis à jour : '+profileError.message);return}
  state.profile.cv_path=path;state.profile.cv_filename=file.name;state.cvMode='import';save();render();
  toast('CV importé. Cliquez sur « Analyser et améliorer mon CV » pour le retravailler.');
}
function initials(){const n=String(state.profile.name||'').trim();if(n&&n!=='Votre prénom')return n.split(/\s+/).slice(0,2).map(x=>x[0]).join('').toUpperCase();return String(state.user?.email||'M').slice(0,1).toUpperCase()}
function render(){
 let body=state.page==='jobs'?jobsPage():state.page==='services'?servicesPage():state.page==='saved'?savedPage():state.page==='applications'?applicationsPage():state.page==='cv'?cvPage():state.page==='business'?businessPage():state.page==='profile'?profilePage():state.page==='approach'?approachPage():state.page==='moderation'&&state.isModerator?moderationPage():state.page==='premium'?premiumPage():state.page==='find-work'?findWorkPage():state.page==='interview'?interviewPage():employerPage();
 const navHtml='<div class="sidebar-section"><div class="nav-caption">RECHERCHER</div>'+nav('jobs','Radar emploi','⌖')+nav('services','Services & indépendants',serviceIcon)+nav('saved','Mes favoris','♡')+'</div><div class="sidebar-section"><div class="nav-caption">MON ESPACE</div>'+nav('cv','Mon CV','▤')+nav('profile','Mon profil','◉')+'</div><div class="sidebar-section"><div class="nav-caption">OUTILS</div>'+nav('premium','CV IA & multi-postulation','✧')+'</div>'+(state.isModerator?'<div class="sidebar-section">'+nav('moderation','Modération','✓')+'</div>':'');
 const allSourceJobs=[...state.jobs,...(state.liveSearchJobs||[])];
 const hasJoaAttribution=allSourceJobs.some(j=>String(j.sourceId||'').startsWith('joa:'));
 const hasHeadcountAttribution=allSourceJobs.some(j=>String(j.sourceId||'').startsWith('headcount:'));
 app.innerHTML='<div class="shell"><header class="site-header"><div class="site-header-inner"><a class="site-brand" href="#" data-page="jobs"><img class="brand-mark-image" src="'+mizanMark+'" alt="" /><span class="site-brand-copy"><strong>MIZAN</strong><small>EMPLOI HALAL</small></span></a><nav class="header-nav" aria-label="Navigation principale">'+nav('jobs','Offres','⌕')+nav('services','Services',serviceIcon)+nav('saved','Favoris','♡')+nav('applications','Mes candidatures','▤')+nav('cv','Mon CV','▤')+'</nav><div class="header-actions"><button class="header-premium" data-page="premium"><span>✧</span><span class="header-premium-copy"><b>CV IA & multi-candidature</b><small>CV IA, multi-postulation et services</small></span></button><button class="header-publish" data-page="employer">＋ Publier un emploi</button>'+(state.user?'<button class="header-account" data-page="profile"><span class="header-avatar">'+initials()+'</span><span class="header-account-copy"><b>Mon compte</b><small>Connecté</small></span></button><button class="header-signout" data-action="signout" title="Se déconnecter">↗</button>':'<button class="header-login" data-action="auth">Connexion</button>')+'</div></div></header><main class="main"><div class="content">'+body+'</div></main>'+(hasJoaAttribution||hasHeadcountAttribution?'<footer class="source-attribution-footer" style="max-width:1180px;margin:0 auto;padding:20px 24px 32px;color:#7a817d;font-size:12px;border-top:1px solid rgba(120,130,125,.18);display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap"><span>MIZAN · Transparence des sources et des annonces</span><span style="display:flex;gap:14px;flex-wrap:wrap">'+(hasJoaAttribution?'<a href="https://jobopportunitiesapi.org" target="_blank" rel="noopener noreferrer" style="color:inherit;text-decoration:underline">Data: Job Opportunities API</a>':'')+(hasHeadcountAttribution?'<a href="https://headcountlabs.com/license/" target="_blank" rel="noopener noreferrer" style="color:inherit;text-decoration:underline">Headcount Labs · ODbL 1.0 · descriptions chez les employeurs</a>':'')+'</span></footer>':'')+'</div><div id="toast" class="toast" role="status"></div>'+modal();
 bind();
}
function scrollToSection(selector,focusSelector){const run=()=>{const target=document.querySelector(selector);if(!target)return;const top=window.scrollY+target.getBoundingClientRect().top-18;window.scrollTo({top:Math.max(0,top),behavior:'smooth'});if(focusSelector)window.setTimeout(()=>document.querySelector(focusSelector)?.focus({preventScroll:true}),500)};window.requestAnimationFrame(run)}
function updateRadarScene(){const scene=document.querySelector('[data-radar-scene]');if(scene)scene.style.transform='translate('+state.radarPanX+'px,'+state.radarPanY+'px) scale('+state.radarZoom+')';const label=document.querySelector('.radar-zoom-controls span');if(label)label.textContent=Math.round(state.radarZoom*100)+'%'}
function bindRecentTextSuggestions(){
 const fields=[...document.querySelectorAll('input:not([type]),input[type="text"]')].filter(x=>!x.disabled&&!x.readOnly);
 fields.forEach((field,index)=>{
  const key=String(field.id||field.name||field.dataset.cv||field.dataset.profile||field.placeholder||("champ-"+index)).trim().toLowerCase();
  const storageKey="mizan-writing-history:"+key;
  const listId="mizan-history-"+key.replace(/[^a-z0-9_-]/g,"-").slice(0,48);
  let values=[];try{values=JSON.parse(localStorage.getItem(storageKey)||"[]")}catch{}
  let list=document.getElementById(listId);
  if(!list){list=document.createElement("datalist");list.id=listId;document.body.appendChild(list)}
  list.innerHTML=values.map(value=>"<option value=\""+esc(value)+"\"></option>").join("");
  field.setAttribute("list",listId);
  field.setAttribute("autocomplete","on");
  field.addEventListener("change",()=>{
   const value=String(field.value||"").trim();if(value.length<2||value.length>180)return;
   let current=[];try{current=JSON.parse(localStorage.getItem(storageKey)||"[]")}catch{}
   current=[value,...current.filter(item=>item!==value)].slice(0,8);
   localStorage.setItem(storageKey,JSON.stringify(current));
   list.innerHTML=current.map(item=>"<option value=\""+esc(item)+"\"></option>").join("");
  });
 });
}
function bind(){
 bindRecentTextSuggestions();
 document.querySelectorAll('[data-service-edit]').forEach(x=>x.addEventListener('click',()=>{state.serviceEditingId=x.dataset.serviceEdit;state.modal='service-publish';render()}));
 document.querySelectorAll('[data-service-toggle]').forEach(x=>x.addEventListener('click',async()=>{if(!state.user)return;const current=x.dataset.serviceStatus;const next=current==='paused'?'published':'paused';const update={status:next};const {error}=await supabase.from('service_listings').update(update).eq('id',x.dataset.serviceToggle).eq('owner_id',state.user.id);if(error){toast('Modification impossible : '+error.message);return}await loadServiceListings();render();toast(next==='paused'?'Annonce mise en pause.':'Annonce remise en ligne.')}));
 document.querySelectorAll('[data-service-delete]').forEach(x=>x.addEventListener('click',async()=>{if(!state.user||!confirm('Supprimer définitivement cette annonce ?'))return;const {error}=await supabase.from('service_listings').delete().eq('id',x.dataset.serviceDelete).eq('owner_id',state.user.id);if(error){toast('Suppression impossible : '+error.message);return}await loadServiceListings();render();toast('Annonce supprimée.')}));
 const serviceForm=document.querySelector('#service-form');if(serviceForm)serviceForm.addEventListener('submit',e=>{e.preventDefault();submitServiceListing(serviceForm)});
 document.querySelectorAll('[data-page]').forEach(x=>x.addEventListener('click',e=>{e.preventDefault();state.page=x.dataset.page;state.modal='';render();window.requestAnimationFrame(()=>window.scrollTo({top:0,behavior:'smooth'}))}));
 document.querySelectorAll('[data-filter]').forEach(x=>x.addEventListener('click',()=>{state[x.dataset.filter]=!state[x.dataset.filter];render()}));
 document.querySelectorAll('[data-detail]').forEach(x=>x.addEventListener('click',e=>{if(x.matches('[data-job-card]')&&e.target.closest('button,a,input,select,textarea,[data-save],[data-ai-apply],[data-apply]'))return;state.detail=x.dataset.detail||x.dataset.jobCard;state.modal='';render()}));
 document.querySelectorAll('[data-job-card]').forEach(card=>card.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target===card){e.preventDefault();state.detail=card.dataset.jobCard;state.modal='';render()}}));
 document.querySelectorAll('[data-action="clear-detail"]').forEach(x=>x.addEventListener('click',()=>{state.detail='';render()}));
 document.querySelectorAll('[data-save]').forEach(x=>x.addEventListener('click',()=>toggleSavedJob(x.dataset.save)));
 document.querySelectorAll('[data-apply]').forEach(x=>x.addEventListener('click',()=>{submitApplication(x.dataset.apply)}));
 document.querySelectorAll('[data-ai-apply]').forEach(x=>x.addEventListener('click',()=>startAiApplication(x.dataset.aiApply)));
 document.querySelectorAll('[data-continue-apply]').forEach(x=>x.addEventListener('click',()=>continueExternalApplication(x.dataset.continueApply)));
 document.querySelectorAll('[data-cv-free]').forEach(x=>x.addEventListener('click',()=>startClassicCVApplication(x.dataset.cvFree)));
 document.querySelectorAll('[data-campaign-job]').forEach(x=>x.addEventListener('change',()=>{if(x.checked)state.campaignSelected.add(x.value);else state.campaignSelected.delete(x.value);localStorage.setItem('mizan-campaign-selected',JSON.stringify([...state.campaignSelected]));render();}));
 document.querySelectorAll('[data-copy-letter]').forEach(x=>x.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(x.dataset.copyLetter||'');toast('Lettre copiée.')}catch{toast('Copie indisponible sur ce navigateur.')}}));
 document.querySelectorAll('[data-campaign-cv]').forEach(x=>x.addEventListener('click',()=>{const item=state.campaignResult?.prepared?.[Number(x.dataset.campaignCv)];if(!item?.cv)return;state.cv={...item.cv};state.cvMode='tailor';state.cvCurrentVersionId=String(item.id);state.page='cv';render();toast('CV ciblé chargé. Ton CV de référence reste conservé.')}));
 document.querySelectorAll('[data-campaign-sent]').forEach(x=>x.addEventListener('click',()=>{const item=state.campaignResult?.prepared?.[Number(x.dataset.campaignSent)];if(!item)return;item.status='sent';updateTrackedApplication(item.id,'sent');localStorage.setItem('mizan-campaign-result',JSON.stringify(state.campaignResult));render();toast('Candidature marquée comme envoyée dans ton suivi.')}));
 document.querySelectorAll('[data-tracker-status]').forEach(x=>x.addEventListener('change',()=>{updateTrackedApplication(x.dataset.trackerStatus,x.value);render();toast('Statut de candidature mis à jour.')}));
 document.querySelectorAll('[data-open-tracker]').forEach(x=>x.addEventListener('click',()=>{const item=(state.trackedApplications||[]).find(v=>String(v.jobId)===String(x.dataset.openTracker));if(item?.url){window.open(item.url,'_blank','noopener,noreferrer')}}));
 document.querySelectorAll('[data-open-apply]').forEach(x=>x.addEventListener('click',()=>{const url=x.dataset.openApply||'';try{const parsed=new URL(url);if(parsed.protocol==='https:'){if(x.dataset.trackJob){const job=state.jobs.find(j=>String(j.id)===String(x.dataset.trackJob));if(job)trackApplication(job,'opened');else updateTrackedApplication(x.dataset.trackJob,'opened')}window.open(parsed.href,'_blank','noopener,noreferrer');if(x.dataset.trackJob&&state.page==='applications')render()}}catch{toast('Lien employeur invalide.')}}));
 document.querySelectorAll('[data-action]').forEach(x=>x.addEventListener('click',()=>act(x.dataset.action)));
 document.querySelectorAll('[data-business-detail]').forEach(x=>x.addEventListener('click',()=>{state.businessSelected=x.dataset.businessDetail;render();document.querySelector('#business-plan')?.scrollIntoView({behavior:'smooth',block:'start'})}));
 document.querySelectorAll('[data-business-save]').forEach(x=>x.addEventListener('click',()=>{const id=x.dataset.businessSave;if(state.businessSaved.has(id))state.businessSaved.delete(id);else state.businessSaved.add(id);localStorage.setItem('mizan-business-saved',JSON.stringify([...state.businessSaved]));render()}));
 document.querySelectorAll('[data-business-check]').forEach(x=>x.addEventListener('change',()=>{state.businessChecks[x.dataset.businessCheck]=x.checked;localStorage.setItem('mizan-business-checks',JSON.stringify(state.businessChecks));}));
 document.querySelectorAll('[data-business-calc]').forEach(x=>x.addEventListener('change',()=>{state.businessCalc[x.dataset.businessCalc]=x.value;localStorage.setItem('mizan-business-calc',JSON.stringify(state.businessCalc));}));


 document.querySelectorAll('[data-quick]').forEach(x=>x.addEventListener('click',()=>runQuickSearch(x.dataset.quick)));const locationInput=document.querySelector('#job-location');const locationBox=document.querySelector('#location-suggestions');if(locationInput){locationInput.addEventListener('input',()=>{clearTimeout(locationSearchTimer);const query=locationInput.value.trim();const seq=++locationSearchSeq;if(query.length<2){if(locationBox){locationBox.hidden=true;locationBox.innerHTML=''}return}locationSearchTimer=setTimeout(async()=>{try{const response=await fetch('https://photon.komoot.io/api/?q='+encodeURIComponent(query)+'&lang=fr&limit=8',{headers:{Accept:'application/json'}});if(!response.ok)throw new Error('Géolocalisation indisponible');const payload=await response.json();if(seq!==locationSearchSeq||!locationBox)return;const seen=new Set();const options=(payload.features||[]).map(feature=>{const p=feature.properties||{};if(p.countrycode&&String(p.countrycode).toUpperCase()!=='FR')return null;const city=String(p.city||p.name||p.locality||'').trim();const postcode=String(p.postcode||'').trim();const stateName=String(p.state||'').trim();const label=[city,postcode].filter(Boolean).join(' ');if(!city||seen.has(label.toLowerCase()))return null;seen.add(label.toLowerCase());const coords=feature.geometry?.coordinates||[];return {label,city,postcode,state:stateName,lon:Number(coords[0]),lat:Number(coords[1])}}).filter(Boolean).slice(0,6);locationBox.innerHTML=options.map((option,index)=>'<button type="button" data-location-option="'+index+'"><span>'+esc(option.label)+'</span><small>'+esc(option.state||'France')+'</small></button>').join('');locationBox.hidden=!options.length;locationBox.querySelectorAll('[data-location-option]').forEach((button,index)=>button.addEventListener('click',()=>{const option=options[index];locationInput.value=option.label;state.searchLocation=option.label;if(Number.isFinite(option.lat)&&Number.isFinite(option.lon)){state.homeCoords={lat:option.lat,lon:option.lon};try{const cache=JSON.parse(localStorage.getItem('mizan-geocode-cache')||'{}');cache[option.label.trim().toLowerCase()]={lat:option.lat,lon:option.lon};localStorage.setItem('mizan-geocode-cache',JSON.stringify(cache))}catch{}}locationBox.hidden=true;locationBox.innerHTML='';locationInput.focus()}))}catch(error){if(seq===locationSearchSeq&&locationBox){locationBox.hidden=true;locationBox.innerHTML='';console.warn('MIZAN location suggestions:',error.message)}}},260);});locationInput.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();if(locationBox&&!locationBox.hidden&&locationBox.querySelector('button'))locationBox.querySelector('button').click();else document.querySelector('[data-action="apply-search"]')?.click()}if(e.key==='Escape'&&locationBox){locationBox.hidden=true;locationBox.innerHTML=''}})}const radiusInput=document.querySelector('#search-radius');if(radiusInput)radiusInput.addEventListener('change',async()=>{state.radius=Number(radiusInput.value);await refreshRadarDistances();render()});
 document.querySelectorAll('[data-close]').forEach(x=>x.addEventListener('click',e=>{if(e.target===x){state.modal='';render()}}));
 const search=document.querySelector('#job-search');const romeBox=document.querySelector('#rome-suggestions');if(search)search.addEventListener('input',e=>{state.paidSearchActive=false;state.query=e.target.value;liveSearchSeq++;state.liveSearchJobs=[];state.liveSearchPage=1;state.liveSearchHasMore=false;clearTimeout(liveSearchTimer);clearTimeout(jobSearchTimer);updateLiveResults();const suggestions=romeSuggestionsForQuery(state.query);if(romeBox&&suggestions.length){romeBox.innerHTML=suggestions.map(item=>'<button type="button" data-rome="'+esc(item.n)+'"><span>'+esc(item.n)+'</span><small>'+esc(item.d)+'</small></button>').join('');romeBox.hidden=false;romeBox.querySelectorAll('[data-rome]').forEach(btn=>btn.addEventListener('click',async()=>{state.query=btn.dataset.rome;state.paidSearchActive=true;search.value=state.query;romeBox.hidden=true;await loadRemoteJobs(state.query);await refreshRadarDistances();updateLiveResults();document.querySelector('#opportunities')?.scrollIntoView({behavior:'smooth',block:'start'})}))}else if(romeBox){romeBox.hidden=true;romeBox.innerHTML=''}jobSearchTimer=setTimeout(async()=>{await loadRemoteJobs(state.query);await refreshRadarDistances();updateLiveResults()},650);state.liveSearchBusy=false;updateLiveStatus()});
 if(search)search.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();document.querySelector('[data-action="apply-search"]')?.click()}});
 document.querySelectorAll('[data-cv-mode]').forEach(x=>x.addEventListener('click',()=>{state.cvMode=x.dataset.cvMode;state.aiCoverLetter='';state.cvCurrentVersionId='';if(state.cvMode!=='tailor'){state.aiTargetJobId='';state.aiTargetJobTitle='';state.cv={...state.cvBase}}else if(!state.aiTargetJobId){state.aiTargetJobTitle='';state.cv={...state.cvBase}}render()}));
 document.querySelectorAll('[data-cv]').forEach(x=>x.addEventListener('change',()=>{state.cv[x.dataset.cv]=x.value;if(x.dataset.cv==='design'){const paper=document.querySelector('.cv-paper');if(paper)paper.className='cv-paper cv-paper-modern cv-theme-'+String(x.value||'minimal').replace(/[^a-z]/g,'')}if(state.cvCurrentVersionId){const v=state.cvVersions[state.cvCurrentVersionId];if(v){v.cvData={...state.cv};v.updatedAt=new Date().toISOString();persistCvVersion(v)}}else{state.cvBase={...state.cv};persistBaseCv()}save();toast(state.cvCurrentVersionId?'Version modifiée et enregistrée.':'CV de base enregistré.')}));
  document.querySelectorAll('[data-cv-edit][contenteditable="true"]').forEach(x=>x.addEventListener('input',()=>{state.cv[x.dataset.cvEdit]=x.innerText.trim();if(state.cvCurrentVersionId){const v=state.cvVersions[state.cvCurrentVersionId];if(v){v.cvData={...state.cv};v.updatedAt=new Date().toISOString();persistCvVersion(v)}}else{state.cvBase={...state.cv};persistBaseCv()}save()}));
 document.querySelectorAll('[data-cv-base]').forEach(x=>x.addEventListener('click',()=>{state.cvCurrentVersionId='';state.cv={...state.cvBase};state.aiCoverLetter='';render()}));
 document.querySelectorAll('[data-cv-version]').forEach(x=>x.addEventListener('click',()=>{const v=state.cvVersions[x.dataset.cvVersion];if(!v)return;state.cvCurrentVersionId=String(v.jobId);state.cv={...v.cvData};state.aiTargetJobId=String(v.jobId);state.aiTargetJobTitle=v.jobTitle||'';state.aiTargetCompany=v.companyName||'';state.aiCoverLetter=v.coverLetter||'';render()}));
 document.querySelectorAll('[data-profile]').forEach(x=>x.addEventListener('change',()=>{state.profile[x.dataset.profile]=x.value;save()}));
 const findRole=document.querySelector('#find-work-role');if(findRole)findRole.addEventListener('input',e=>state.findWorkQuery=e.target.value);const findCity=document.querySelector('#find-work-city');if(findCity)findCity.addEventListener('input',e=>state.findWorkCity=e.target.value);document.querySelectorAll('[data-find-job]').forEach(x=>x.addEventListener('change',()=>{if(x.checked){if(state.findWorkSelected.size>=5){x.checked=false;toast('Tu peux préparer 5 dossiers à la fois.');return}state.findWorkSelected.add(x.value)}else state.findWorkSelected.delete(x.value);render()}));document.querySelectorAll('[data-find-cv]').forEach(x=>x.addEventListener('click',()=>{const p=state.findWorkPrepared[Number(x.dataset.findCv)];if(!p)return;state.cv={...p.cv};state.cvCurrentVersionId=String(p.job.id);state.cvMode='tailor';state.aiTargetJobId=String(p.job.id);state.aiTargetJobTitle=p.job.title;state.aiCoverLetter=p.cv.coverLetter||'';state.page='cv';render()}));document.querySelectorAll('[data-find-open]').forEach(x=>x.addEventListener('click',()=>{const p=state.findWorkPrepared[Number(x.dataset.findOpen)];if(p){const url=employerApplicationUrl(p.job);if(url)window.open(url,'_blank','noopener,noreferrer')}}));
 const interviewRole=document.querySelector('#interview-role');if(interviewRole)interviewRole.addEventListener('input',e=>{state.interviewRole=e.target.value;localStorage.setItem('mizan-interview-role',e.target.value)});const interviewDesc=document.querySelector('#interview-description');if(interviewDesc)interviewDesc.addEventListener('input',e=>{state.interviewDescription=e.target.value;localStorage.setItem('mizan-interview-description',e.target.value)});const interviewForm=document.querySelector('#interview-answer-form');if(interviewForm)interviewForm.addEventListener('submit',submitInterviewAnswer);
 document.querySelectorAll('[data-action="interview-speak"]').forEach(x=>x.addEventListener('click',()=>speakInterviewText(state.interviewQuestion)));
 document.querySelectorAll('[data-action="interview-listen"]').forEach(x=>x.addEventListener('click',async()=>{
  const SpeechRecognition=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!SpeechRecognition){toast('La dictée vocale n’est pas prise en charge par ce navigateur.');return}
  if(!navigator.mediaDevices?.getUserMedia){toast('Le navigateur ne permet pas l’accès au micro. Utilise Chrome ou Edge en HTTPS.');return}
  stopInterviewListening();
  try{
   const permission=await navigator.mediaDevices.getUserMedia({audio:true});
   permission.getTracks().forEach(track=>track.stop());
   const recognition=new SpeechRecognition();state.interviewRecognition=recognition;recognition.lang='fr-FR';recognition.continuous=true;recognition.interimResults=true;state.interviewVoiceTranscript=document.querySelector('#interview-answer')?.value||'';state.interviewVoiceListening=true;
   recognition.onstart=()=>{x.textContent='🎙 Je t’écoute…';const note=document.querySelector('[data-interview-mic-status]');if(note)note.textContent='Micro activé — parle maintenant';toast('Micro activé. Je t’écoute.')};
   recognition.onresult=event=>{let finalText='',interim='';for(let i=0;i<event.results.length;i++){const part=event.results[i][0].transcript;if(event.results[i].isFinal)finalText+=part+' ';else interim+=part}state.interviewVoiceTranscript=[finalText.trim(),interim.trim()].filter(Boolean).join(' ').trim();const input=document.querySelector('#interview-answer');if(input){input.value=state.interviewVoiceTranscript;input.dispatchEvent(new Event('input',{bubbles:true}))}};
   recognition.onerror=event=>{state.interviewVoiceListening=false;const messages={'not-allowed':'Accès micro refusé. Clique sur le cadenas près de l’adresse du site, puis autorise le microphone.','service-not-allowed':'La dictée vocale est bloquée par le navigateur. Essaie Microsoft Edge ou la dictée Windows (Win + H).','network':'Le service de dictée de Chrome ne répond pas. Ce service dépend du navigateur et de sa connexion ; essaie Edge ou la dictée Windows (Win + H).','no-speech':'Aucune parole détectée. Vérifie le micro et parle après le signal.','audio-capture':'Aucun microphone détecté. Vérifie le micro sélectionné dans Windows.','aborted':'Écoute arrêtée. Tu peux relancer le micro.'};const message=messages[event.error]||('Erreur micro : '+event.error+'. Tu peux continuer au clavier.');const note=document.querySelector('[data-interview-mic-status]');if(note)note.textContent=message;toast(message)};
   recognition.onend=()=>{state.interviewVoiceListening=false;const button=document.querySelector('[data-action="interview-listen"]');if(button)button.textContent='🎙 Répondre au micro';const note=document.querySelector('[data-interview-mic-status]');if(note&&note.textContent==='Micro activé — parle maintenant')note.textContent='Micro en pause — tu peux envoyer ta réponse ou réessayer.'};
   recognition.start();
  }catch(error){state.interviewVoiceListening=false;toast(error?.name==='NotAllowedError'?'Accès au micro refusé. Clique sur le cadenas près de l’adresse du site pour l’autoriser.':'Impossible d’activer le micro. Vérifie qu’il n’est pas utilisé par une autre application.')}
 }));
 document.querySelectorAll('[data-action="interview-stop"]').forEach(x=>x.addEventListener('click',stopInterviewListening));
 const interviewAnswer=document.querySelector('#interview-answer');if(interviewAnswer)interviewAnswer.addEventListener('input',e=>state.interviewVoiceTranscript=e.target.value);

 const form=document.querySelector('#employer-form');if(form)form.addEventListener('submit',submitJob);document.querySelectorAll('[data-auth-mode]').forEach(x=>x.addEventListener('click',()=>{state.authMode=x.dataset.authMode==='signup'?'signup':'signin';render();document.querySelector('#auth-email')?.focus()}));const authForm=document.querySelector('#auth-form');if(authForm)authForm.addEventListener('submit',handleAuth);const passwordResetForm=document.querySelector('#password-reset-form');if(passwordResetForm)passwordResetForm.addEventListener('submit',handlePasswordReset);document.querySelectorAll('[data-review]').forEach(x=>x.addEventListener('click',()=>reviewJob(x.dataset.jobId,x.dataset.review)));const cvUpload=document.querySelector('#cv-upload');if(cvUpload)cvUpload.addEventListener('change',uploadCV);
 const aiTarget=document.querySelector('#ai-target-job');if(aiTarget)aiTarget.addEventListener('input',e=>{state.aiTargetJobTitle=e.target.value;const chosen=document.querySelector('#ai-target-offer');if(chosen&&state.aiTargetJobTitle!==chosen.selectedOptions[0]?.textContent?.split(' · ')[0]){state.aiTargetJobId='';chosen.value=''}});
 const aiOffer=document.querySelector('#ai-target-offer');if(aiOffer)aiOffer.addEventListener('change',()=>{const job=[...state.jobs,...state.liveSearchJobs].find(j=>String(j.id)===String(aiOffer.value));if(!job){state.aiTargetJobId='';return}state.aiTargetJobId=String(job.id);state.aiTargetJobTitle=job.title;state.aiTargetCompany=job.company||'';state.aiJobDescription=job.description||'';const companyInput=document.querySelector('#ai-target-company');if(companyInput)companyInput.value=job.company||'';const titleInput=document.querySelector('#ai-target-job');const descInput=document.querySelector('#ai-job-description');if(titleInput)titleInput.value=job.title;if(descInput)descInput.value=job.description||'';if(state.cvMode!=='tailor'){state.cvMode='tailor';toast('Offre sélectionnée : ton CV sera adapté à ce poste.')}render()});

 const aiDescription=document.querySelector('#ai-job-description');if(aiDescription)aiDescription.addEventListener('input',e=>state.aiJobDescription=e.target.value);
  const aiCompany=document.querySelector('#ai-target-company');if(aiCompany)aiCompany.addEventListener('input',e=>state.aiTargetCompany=e.target.value.trim());
 
const kitJob=document.querySelector('#premium-kit-job');if(kitJob)kitJob.addEventListener('change',()=>{state.premiumKitJobId=kitJob.value;state.premiumKit=null;render()}); const consent=document.querySelector('#campaign-consent');if(consent)consent.addEventListener('change',()=>{state.campaignConsent=consent.checked;render()});
 bindInfiniteJobsScroll();
}
async function loadMoreJobs(){if(state.loadingMoreJobs||!state.jobSearchHasMore)return;state.loadingMoreJobs=true;updateLiveResults();try{await loadRemoteJobs(state.query,true);await refreshRadarDistances()}catch(error){console.warn('MIZAN load more:',error);toast('Chargement des offres interrompu. Réessaie.')}finally{state.loadingMoreJobs=false;updateLiveResults()}}
let infiniteJobsScrollBound=false;
function bindInfiniteJobsScroll(){infiniteJobsScrollBound=true;}
function bindJobs(){document.querySelectorAll('[data-job-card]').forEach(card=>{const open=()=>{state.detail=card.dataset.jobCard;state.modal='';render()};card.addEventListener('click',event=>{if(event.target.closest('button,a,input,select,textarea,[data-save],[data-ai-apply],[data-apply]'))return;open()});card.addEventListener('keydown',event=>{if((event.key==='Enter'||event.key===' ')&&event.target===card){event.preventDefault();open()}})});document.querySelectorAll('[data-detail]').forEach(x=>x.addEventListener('click',()=>{state.detail=x.dataset.detail;state.modal='';render()}));document.querySelectorAll('[data-save]').forEach(x=>x.addEventListener('click',()=>toggleSavedJob(x.dataset.save)));document.querySelectorAll('[data-ai-apply]').forEach(x=>x.addEventListener('click',()=>startAiApplication(x.dataset.aiApply)));document.querySelectorAll('[data-apply]').forEach(x=>x.addEventListener('click',()=>submitApplication(x.dataset.apply)));document.querySelectorAll('[data-action="load-more-jobs"]').forEach(x=>x.addEventListener('click',loadMoreJobs));bindInfiniteJobsScroll();}
function generateBusinessIdeas(){
 const city=(document.querySelector('#business-city')?.value||'').trim().slice(0,80);
 const budget=document.querySelector('#business-budget')?.value||'under100';
 const time=document.querySelector('#business-time')?.value||'few';
 const interest=document.querySelector('#business-interest')?.value||'all';
 const skill=document.querySelector('#business-skill')?.value||'none';
 state.businessFilters={city:city||'Votre secteur',budget,time,interest,skill};
 const budgetRank={under100:0,'100to500':1,'500plus':2};
 const matches=BUSINESS_IDEAS.map(idea=>{
  let score=0;
  if((budgetRank[idea.budget]??2)<=(budgetRank[budget]??0))score+=3;
  if(idea.time===time)score+=2;
  else if(time==='full')score+=1;
  if(interest==='all'||idea.interest===interest)score+=3;
  if(skill==='none'||idea.skills.includes(skill))score+=2;
  return {id:idea.id,score};
 }).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));
 state.businessResults=matches.slice(0,3).map(x=>x.id);
 state.businessSelected=state.businessResults[0]||'';
 render();
 document.querySelector('#business-results')?.scrollIntoView({behavior:'smooth',block:'start'});
}
function calculateBusinessThreshold(){
 const fixed=Number(document.querySelector('#business-fixed')?.value);
 const price=Number(document.querySelector('#business-price')?.value);
 const variable=Number(document.querySelector('#business-variable')?.value);
 state.businessCalc={fixed:String(fixed),price:String(price),variable:String(variable)};
 localStorage.setItem('mizan-business-calc',JSON.stringify(state.businessCalc));
 if(!Number.isFinite(fixed)||!Number.isFinite(price)||!Number.isFinite(variable)||fixed<0||price<=0||variable<0){state.businessCalcResult={error:'Saisissez des montants valides et un prix supérieur à zéro.'};render();return}
 const margin=price-variable;
 if(margin<=0){state.businessCalcResult={error:'Le prix doit être supérieur au coût variable par vente. Sinon, chaque vente ne contribue pas à couvrir les frais fixes.'};render();return}
 const units=Math.ceil(fixed/margin);
 state.businessCalcResult={units,margin,revenue:units*price};
 render();
}
function generatePremiumKit(){
 const active=state.subscription&&["active","trialing"].includes(state.subscription.status);
 if(!state.user){state.authMode='signin';state.modal='auth';render();return}
 if(!active){toast('Un abonnement Premium actif est nécessaire.');return}
 const id=document.querySelector('#premium-kit-job')?.value||state.premiumKitJobId;
 const job=state.jobs.find(j=>String(j.id)===String(id));
 if(!job){toast('Choisissez une offre à préparer.');return}
 state.premiumKitJobId=String(job.id);
 const intro=String(state.cv.summary||state.cv.experience||'Mon parcours m’a permis de développer des compétences utiles pour ce poste.').replace(/\s+/g,' ').slice(0,420);
 const pitch='Bonjour, je m’appelle '+(state.cv.name&&state.cv.name!=='Votre prénom NOM'?state.cv.name:'[votre prénom]')+'. '+intro+' Je souhaite aujourd’hui mettre ces compétences au service du poste de '+job.title+' chez '+job.company+'. Je suis particulièrement motivé(e) par les missions proposées et prêt(e) à vous expliquer concrètement ce que je peux apporter à votre équipe.';
 state.premiumKit={jobId:String(job.id),pitch,questions:[
  'Pouvez-vous me décrire une journée type sur le poste de '+job.title+' ?',
  'Quelles sont les priorités et les objectifs attendus pendant les trois premiers mois ?',
  'Quels outils, méthodes et indicateurs sont utilisés au quotidien ?',
  'Quelles tâches représentent la plus grande partie du poste et avec quelles équipes vais-je travailler ?',
  'Pouvez-vous préciser les produits, services et activités de l’entreprise liés à mes missions ?',
  'Quelles sont les conditions pratiques du poste : horaires, lieu, télétravail, tenue ou équipements obligatoires ?'
 ],followup:'Objet : Suite à notre échange – '+job.title+'\n\nBonjour,\n\nJe vous remercie pour le temps accordé lors de notre échange au sujet du poste de '+job.title+' chez '+job.company+'. Notre discussion a renforcé mon intérêt pour cette opportunité. Je reste à votre disposition pour toute information complémentaire concernant mon parcours et ma candidature.\n\nBien cordialement,\n'+(state.cv.name&&state.cv.name!=='Votre prénom NOM'?state.cv.name:'[Votre prénom et nom]')};
 render();toast('Votre kit d’entretien est prêt. Personnalisez-le avant de l’utiliser.');
}
function act(a){if(a==='auth'){state.authMode='signin';state.modal='auth';render()}if(a==='forgot-password'){sendPasswordReset()}if(a==='service-publish'){state.serviceEditingId='';if(!state.user){state.authMode='signin';state.modal='auth';render();return}const active=premiumIsActive();if(!active){state.page='premium';render();toast('La publication est incluse dans Premium.');return}state.modal='service-publish';render()}if(a==='service-filter'){state.searchLocation=document.querySelector('#service-city-filter')?.value.trim()||'';state.serviceCategory=document.querySelector('#service-category-filter')?.value||'Tous les services';render()}if(a==='generate-ai-cv'){generateCvWithAI()}if(a==='find-work-search'){runFindWorkSearch()}if(a==='prepare-find-work'){prepareFindWorkApplications()}if(a==='start-interview'){startInterviewSession()}if(a==='interview-speak-report'&&state.interviewFinalReport){speakInterviewText('Bilan de votre entretien. '+state.interviewFinalReport.feedback+' Voici ce que vous pouvez dire pour ce poste. '+state.interviewFinalReport.advice)}if(a==='copy-ai-letter'){if(state.aiCoverLetter)navigator.clipboard?.writeText(state.aiCoverLetter).then(()=>toast('Lettre copiée.')).catch(()=>toast('Copie impossible sur ce navigateur.'))}if(a==='subscribe-premium'){subscribePremium()}if(a==='manage-premium'){managePremium()}if(a==='refresh-premium'){refreshSubscription()}if(a==='launch-premium-campaign'){launchPremiumCampaign()}if(a==='generate-premium-kit'){generatePremiumKit()}if(a==='refresh-applications'){loadMyApplications().then(()=>{render();toast('Votre suivi est actualisé.')})}if(a==='copy-premium-pitch'){if(state.premiumKit?.pitch)navigator.clipboard?.writeText(state.premiumKit.pitch).then(()=>toast('Présentation copiée.')).catch(()=>toast('Copie impossible.'))}if(a==='copy-premium-followup'){if(state.premiumKit?.followup)navigator.clipboard?.writeText(state.premiumKit.followup).then(()=>toast('Message copié.')).catch(()=>toast('Copie impossible.'))}if(a==='signout'){signOut()}if(a==='apply-search'){state.paidSearchActive=true;state.query=(document.querySelector('#job-search')?.value??state.query).trim();state.searchLocation=(document.querySelector('#job-location')?.value||state.profile.city||'Paris').trim();state.radius=Number(document.querySelector('#search-radius')?.value||state.radius);state.selectedRadarCity='';state.jobSearchOffset=0;render();scrollToSection('#opportunities');loadRemoteJobs(state.query).then(()=>refreshRadarDistances()).then(()=>{render();scrollToSection('#opportunities')}).catch(error=>{console.warn('MIZAN search:',error);render();scrollToSection('#opportunities')})}if(a==='explore'){scrollToSection('#opportunities','#job-search')}if(a==='load-more-jobs'){const moreButton=document.querySelector('[data-action="load-more-jobs"]');if(moreButton){moreButton.disabled=true;moreButton.textContent='Chargement…'}loadRemoteJobs(state.query,true).then(()=>refreshRadarDistances()).then(()=>{render();scrollToSection('.live-search-more')})}if(a==='close'){if(state.modal==='auth')state.pendingAiApplicationJobId='';state.modal='';render()}if(a==='map'){state.map=!state.map;render()}if(a==='reset'){state.excludedActivities=[];state.selectedRadarCity='';state.remote=state.entry=state.dress=false;state.contract='Tous les contrats';state.sector='Tous les secteurs';state.radius=20;state.query='';render()}if(a==='filters'){state.modal='filters';render()}if(a==='fit'){state.modal='fit';render()}if(a==='idea'){state.modal='idea';render()}if(a==='generate-business'){generateBusinessIdeas()}if(a==='calculate-business'){calculateBusinessThreshold()}if(a==='business-reset-checks'&&state.businessSelected){Object.keys(state.businessChecks).filter(k=>k.startsWith(state.businessSelected+':')).forEach(k=>delete state.businessChecks[k]);localStorage.setItem('mizan-business-checks',JSON.stringify(state.businessChecks));render()}if(a==='notifications')toast('Aucune notification pour le moment.');if(a==='import-jobicy')importJobicy();if(a==='import-yubhub-france')importYubHubFrance();if(a==='import-yubhub-search')importYubHubSearch();if(a==='import-csp')importCsp();if(a==='apply-filters'){state.excludedActivities=[...document.querySelectorAll('[data-activity-exclude]:checked')].map(x=>x.dataset.activityExclude);state.contract=document.querySelector('#modal-contract').value;state.radius=Number(document.querySelector('#modal-radius').value);state.sector=document.querySelector('#modal-sector').value;state.modal='';render()}if(a==='save-profile'){document.querySelectorAll('[data-profile]').forEach(x=>state.profile[x.dataset.profile]=x.value);state.mapLocation=state.profile.city||'Paris';save();persistProfile().then(async()=>{await refreshRadarDistances();render()});toast('Profil enregistré. Le radar sera centré sur '+state.mapLocation+'.')}if(a==='print-cv')window.print();if(a==='reset-cv'){if(!confirm('Effacer ce CV et recommencer ?'))return;state.cv={name:'',role:'',city:'',email:'',phone:'',summary:'',experience:'',education:'',skills:''};state.cvBase={...state.cv};state.cvGenerated=false;state.cvCurrentVersionId='';state.aiCoverLetter='';localStorage.removeItem('mizan-cv-generated');save();persistBaseCv();render()}}
async function submitJob(e){
  e.preventDefault();
  if(!state.user){state.authMode='signin';state.modal='auth';render();toast('Connecte-toi pour déposer une annonce.');return}
  const form=e.currentTarget,f=new FormData(form);
  const company=String(f.get('company')||'').trim(),title=String(f.get('title')||'').trim(),city=String(f.get('city')||'').trim();
  const activity=String(f.get('activity')||'Autre / à préciser');
  const companyActivity=String(f.get('company_activity')||'').trim();
  const products=String(f.get('products_services')||'').trim();
  const description=String(f.get('description')||'').trim();
  const missions=String(f.get('missions')||'').trim();
  const blockedText=[activity,companyActivity,products,description,missions,title].join(' ');
  if(isBlockedActivity(blockedText)){toast('Cette annonce semble relever d’une activité exclue par la charte MIZAN. Elle ne peut pas être déposée.');return}
  const submit=form.querySelector('button[type="submit"]');if(submit)submit.disabled=true;
  try{
    const {data:employer,error:employerError}=await supabase.from('employer_profiles').upsert({
      owner_id:state.user.id,company_name:company,sector:activity,description:companyActivity
    },{onConflict:'owner_id'}).select('id').single();
    if(employerError)throw employerError;
    const {error}=await supabase.from('jobs').insert({
      employer_id:employer.id,company_name:company,title,description,mission_details:missions,city,
      contract_type:String(f.get('contract')||'CDI'),salary_text:String(f.get('salary')||'À définir'),
      activity_sector:activity,company_activity:companyActivity,products_services:products,
      remote_possible:f.get('remote')==='on',entry_level:f.get('entry')==='on',
      dress_code_policy:String(f.get('conditions')||''),
      dress_code_status:String(f.get('conditions')||'').trim()?'to_confirm':'not_provided',
      status:'pending'
    });
    if(error)throw error;
    form.reset();toast('Annonce déposée. Elle est en attente de vérification MIZAN avant toute publication.');
  }catch(err){toast(err.message||'Impossible de déposer cette annonce.')}
  finally{if(submit)submit.disabled=false}
}
render();
initAuth();
