import "jsr:@supabase/functions-js/edge-runtime.d.ts";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS"};
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json","Cache-Control":"no-store"}});
const val=(x:any)=>String(x??"").trim();
const norm=(x:any)=>String(x??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
const blocked=/(paypal|\b(bank|banking|banque|credit|loan|lending|riba|finance|financial|fintech|investment|insurance|crypto|payment processor|payments)\b|\b(music|musique|musical|musician|dj|singer|songwriter|record label|sound engineer|music producer)\b|\b(alcohol|beer|wine|brewery|distillery|alcool|biere|vin|brasserie)\b|\b(tobacco|cigarette|vape|nicotine|tabac)\b|\b(casino|gambling|betting|pari sportif|jeux d'argent)\b|\b(weapon|firearm|ammunition|armement|armes|defense contractor)\b|\b(pork|porc|charcuterie)\b|\b(porn|pornography|adult content|contenu adulte)\b|\b(carrefour|auchan|lidl|aldi|leclerc|intermarche|monoprix|franprix|super u|netto|cora)\b)/i;
function mapJob(j:any){
 const id=val(j.id),title=val(j.title),company=val(j.company?.name||j.company_name||j.company);
 const locations=Array.isArray(j.locations)?j.locations:[];
 const loc=locations.find((x:any)=>/^(fr|france)$/i.test(val(x.country)))||locations[0]||{};
 const city=[val(loc.city),val(loc.region),val(loc.country)].filter(Boolean).join(", ")||"France · localisation à confirmer";
 const apply=val(j.apply_url||j.listing_url||j.url);
 if(!id||!title||!company||!apply)return null;
 try{const u=new URL(apply);if(u.protocol!=="https:")return null;}catch{return null;}
 const industry=val(j.occupation?.category||j.occupation?.subcategory||j.company?.industries?.[0]||"Secteur à vérifier");
 const description=val(j.description||j.summary||"");
 if(blocked.test(norm([title,company,industry,j.company?.industries?.join(" "),description].join(" "))))return null;
 const employment=norm(j.employment_type||j.contract_type||"");
 const contract=/apprent|altern/.test(employment+" "+norm(title))?"Alternance":/intern|internship|stage/.test(employment+" "+norm(title))?"Stage":/part.?time/.test(employment)?"Temps partiel":/temporary|fixed.?term|cdd/.test(employment)?"CDD":/full.?time|permanent|cdi/.test(employment)?"CDI":employment||"Contrat à préciser";
 const comp=j.compensation||{};
 const amount=[comp.min,comp.max].filter((x:any)=>x!==null&&x!==undefined).map((x:any)=>Number(x).toLocaleString("fr-FR")).join("–");
 const salary=amount?[amount,val(comp.currency),val(comp.period)].filter(Boolean).join(" "):"Salaire non communiqué";
 return {id:"jobo:"+id,title,company,location:city,city,applyUrl:apply,source_url:apply,sourceName:"Jobo",contractLabel:contract,employmentType:contract,salary_range:salary,industry,description,sourceUpdatedAt:val(j.updated_at||j.date_posted||j.created_at),experience_level:val(j.experience_level),charterStatus:"unverified"};
}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return json({error:"Méthode non autorisée."},405);
 try{
  const commercialEnabled=Deno.env.get("JOBO_COMMERCIAL_ENABLED")==="true";
  if(!commercialEnabled)return json({configured:true,commercialEnabled:false,error:"Affichage commercial Jobo suspendu jusqu'à confirmation du premier rechargement du portefeuille ou d'un abonnement Jobo."},403);
  const apiKey=Deno.env.get("JOBO_API_KEY");
  if(!apiKey)return json({configured:false,error:"JOBO_API_KEY absent des secrets Supabase."},503);
  const body=await req.json().catch(()=>({}));
  const query=val(body.query).slice(0,120);
  const page=Math.max(1,Math.min(100,Number(body.page)||1));
  const pageSize=Math.max(5,Math.min(25,Number(body.pageSize)||20));
  const url=new URL("https://connect.jobo.world/api/jobs");
  if(query.length>=2)url.searchParams.set("q",query);
  url.searchParams.set("location",val(body.location)||"France");
  url.searchParams.set("page",String(page));
  url.searchParams.set("page_size",String(pageSize));
  const response=await fetch(url,{headers:{"X-Api-Key":apiKey,Accept:"application/json"},signal:AbortSignal.timeout(25000)});
  if(!response.ok){
   const detail=(await response.text()).slice(0,400);
   return json({source:"Jobo",error:response.status===402?"Crédits Jobo insuffisants.":response.status===429?"Limite Jobo atteinte.":"Recherche Jobo indisponible.",status:response.status,detail},response.status===402?402:502);
  }
  const payload=await response.json();
  const raw=Array.isArray(payload.jobs)?payload.jobs:Array.isArray(payload.data?.jobs)?payload.data.jobs:[];
  const jobs=raw.map(mapJob).filter(Boolean);
  const total=Number(payload.total||payload.pagination?.total||0);
  const totalPages=Number(payload.total_pages||payload.totalPages||payload.pagination?.total_pages||payload.pagination?.totalPages||0);
  return json({source:"Jobo",configured:true,query,page,total,totalPages,jobs,hasMore:totalPages?page<totalPages:raw.length===pageSize,notice:"Offres partenaires non certifiées halal par MIZAN. Vérification des missions et de l'employeur nécessaire.",creditsDeducted:response.headers.get("x-credits-deducted")||null,creditsBalance:response.headers.get("x-credits-balance")||null});
 }catch(e){return json({source:"Jobo",error:e instanceof Error?e.message:"Erreur Jobo inconnue."},502);}
});
