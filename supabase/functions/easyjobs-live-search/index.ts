import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status=200) => new Response(JSON.stringify(body), {
  status, headers: {...cors, "Content-Type":"application/json", "Cache-Control":"no-store"}
});
const requests = new Map<string, number[]>();
const norm = (v: unknown) => String(v ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const str = (v: unknown) => typeof v === "string" || typeof v === "number" ? String(v).trim() : "";
function queryTerms(q: string) {
  const n = norm(q);
  if (/\b(alternance|apprentissage|apprenti)\b/.test(n)) {
    const rest = q.replace(/\b(alternance|apprentissage|apprenti)\b/ig," ").trim();
    return {terms:[rest || "alternance"], workStudy:true};
  }
  if (/\b(btp|batiment|construction|travaux publics|chantier|macon|plombier|electricien|couvreur)\b/.test(n)) return {terms:["maçon","électricien bâtiment","plombier","couvreur","conducteur de travaux","chef de chantier","manœuvre BTP"],workStudy:false};
  if (/\b(jardin|jardinier|jardinerie|horticulture|paysagiste|espaces verts|pepiniere|elagage)\b/.test(n)) return {terms:["jardinier","paysagiste","horticulteur","pépiniériste","vendeur jardinerie","ouvrier espaces verts","élagueur"],workStudy:false};
  if (/\b(informatique|informaticien|developpeur|developer|it|cyber|reseau|systeme|support|data)\b/.test(n)) return {terms:["technicien support informatique","développeur","administrateur systèmes réseaux","cybersécurité","data analyst","technicien informatique"],workStudy:false};
  return {terms:[q],workStudy:false};
}
function contract(job:any) {
  const raw=norm([job.contract_type,job.contract_label,job.employment_type].join(" "));
  if (job.is_work_study===true || /\b(alternance|apprentissage|apprenti)\b/.test(raw)) return "Alternance";
  if (/\bstage\b/.test(raw)) return "Stage";
  if (/\bcdi\b|indetermine/.test(raw)) return "CDI";
  if (/\bcdd\b|determine/.test(raw)) return "CDD";
  if (/interim|temporaire/.test(raw)) return "Intérim";
  if (/freelance/.test(raw)) return "Freelance";
  return "Autre";
}
function mapJob(job:any) {
  const url=str(job.job_url);
  let u:URL;
  try { u=new URL(url); } catch { return null; }
  if (u.protocol!=="https:" || !(u.hostname==="easyjobs.fr" || u.hostname==="www.easyjobs.fr")) return null;
  const title=str(job.title);
  const company=str(job.subsidiary || job.company_name || job.company || job.employer_name) || "Employeur non communiqué";
  if (!title) return null;
  const id=str(job.id || job.reference || url);
  const place=[str(job.location),str(job.postcode),str(job.region)].filter(Boolean).join(" · ") || "France · lieu à préciser";
  const validThrough=str(job.valid_through || job.validThrough);
  if (validThrough && !Number.isNaN(Date.parse(validThrough)) && Date.parse(validThrough)<Date.now()) return null;
  const description=str(job.position || job.description || job.profile || job.snippet).slice(0,5000);
  const type=contract(job);
  const salary=str(job.salary || job.salary_text || job.salary_min && job.salary_max && (str(job.salary_min)+" - "+str(job.salary_max)));
  const remote=/remote|teletravail|hybrid|hybride/i.test(str(job.remote_work_mode)+" "+str(job.work_arrangement));
  const activity=str(job.activity_sector || job.sector || job.industry || job.category);
  return {
    id:"easyjobs-live:"+id, company, initials:company.slice(0,1).toUpperCase(), title,
    city:place, distance:null, contract:type, contractLabel:str(job.contract_label || job.contract_type) || type,
    salary:salary || "Salaire non communiqué", remote,
    entry:/debutant accepte|sans experience|junior/i.test(str(job.experience)+" "+description.slice(0,300)),
    activity:activity || "Secteur à vérifier", dress:"Non renseignée",
    description:description || "Consultez la fiche EasyJobs pour lire la description complète.",
    missionDetails:str(job.profile), tasks:[], charterStatus:"unverified",
    sourceUrl:url, sourceName:"EasyJobs", sourceId:"easyjobs:"+id,
    sourceUpdatedAt:str(job.updated_at || job.date || job.published_at) || null,
    postedAt:str(job.date || job.updated_at || job.published_at) || null,
    applicationDeadline:validThrough || null, color:"mint", liveSearch:true, externalOnly:true
  };
}
Deno.serve(async (req:Request) => {
  if(req.method==="OPTIONS") return new Response("ok",{headers:cors});
  if(req.method!=="POST") return json({error:"Méthode non autorisée."},405);
  const ip=req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
  const now=Date.now(), recent=(requests.get(ip)||[]).filter(t=>now-t<60000);
  if(recent.length>=6) return json({error:"Trop de recherches. Réessayez dans une minute."},429);
  recent.push(now); requests.set(ip,recent);
  try {
    const body=await req.json();
    const query=str(body.query).slice(0,120);
    if(query.length<2) return json({jobs:[],hasMore:false,total:0});
    const page=Math.max(1,Math.min(20,Number(body.page)||1));
    const location=str(body.location).slice(0,100) || "France";
    const {terms,workStudy}=queryTerms(query);
    const results=await Promise.all(terms.map(async term=>{
      const url=new URL("https://api.easyjobs.fr/public/v1/jobs/search");
      url.searchParams.set("query",term);
      url.searchParams.set("location",location);
      url.searchParams.set("published_within_days","30");
      url.searchParams.set("page",String(page));
      url.searchParams.set("limit","50");
      if(workStudy) url.searchParams.set("work_study","true");
      try {
        const response=await fetch(url,{headers:{Accept:"application/json"},signal:AbortSignal.timeout(9000),cache:"no-store"});
        if(!response.ok) return {error:response.status,rows:[],pagination:null};
        const payload=await response.json();
        return {error:0,rows:Array.isArray(payload.data)?payload.data:[],pagination:payload.pagination||null};
      } catch { return {error:1,rows:[],pagination:null}; }
    }));
    if(results.every(r=>r.error)) return json({error:"La source EasyJobs est momentanément indisponible.",jobs:[]},502);
    const seen=new Set<string>(), jobs:any[]=[];
    for(const result of results) for(const raw of result.rows) {
      const job=mapJob(raw);
      if(!job || seen.has(job.sourceUrl)) continue;
      seen.add(job.sourceUrl); jobs.push(job);
    }
    const total=results.reduce((sum,r)=>sum+Number(r.pagination?.total||r.pagination?.total_count||0),0);
    const hasMore=results.some(r=>Boolean(r.pagination?.has_next||r.pagination?.hasNext||Number(r.pagination?.current_page||page)<Number(r.pagination?.last_page||0)||Number(r.pagination?.total||r.pagination?.total_count||0)>page*50));
    return json({jobs, total:total||jobs.length, page, hasMore, source:"EasyJobs", attribution:"EasyJobs · API publique", unverified:true});
  } catch {
    return json({error:"Erreur pendant la recherche EasyJobs."},500);
  }
});