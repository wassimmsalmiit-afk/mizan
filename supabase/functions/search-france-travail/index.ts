import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS"};
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
const clean=(v:unknown)=>String(v??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
const value=(v:any)=>String(v??"").trim();
function mapOffer(o:any){
 const id=value(o.id||o.identifiant);
 const title=value(o.intitule);
 const company=value(o.entreprise?.nom||o.entreprise?.nomEntreprise||"Employeur non communiqué");
 const loc=o.lieuTravail||{};
 const city=value(loc.libelle||[loc.commune,loc.codePostal].filter(Boolean).join(" "));
 const apply=value(o.origineOffre?.urlOrigine||o.urlOrigine||o.url|| (id?"https://candidat.francetravail.fr/offres/recherche/detail/"+encodeURIComponent(id):""));
 if(!id||!title||!apply)return null;
 try{const u=new URL(apply);if(u.protocol!=="https:")return null;}catch{return null;}
 const contract=value(o.typeContratLibelle||o.typeContrat||o.natureContrat||"Contrat à vérifier");
 const salary=value(o.salaire?.libelle||o.salaire?.commentaire||"Salaire non communiqué");
 const sector=value(o.secteurActiviteLibelle||o.romeLibelle||o.domaineProfessionnel||"Secteur à vérifier");
 const description=value(o.description||"");
 const created=value(o.dateCreation||o.dateActualisation);
 return {id,title,company,location:city||"France · localisation à confirmer",city:city||"France · localisation à confirmer",applyUrl:apply,contractLabel:contract,employmentType:contract,salary_range:salary,industry:sector,description,sourceName:"France Travail",sourceUpdatedAt:created,experience_level:value(o.experienceExigeLibelle||""),charterStatus:"unverified"};
}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return json({error:"Méthode non autorisée."},405);
 try{
  const clientId=Deno.env.get("FRANCE_TRAVAIL_CLIENT_ID");
  const clientSecret=Deno.env.get("FRANCE_TRAVAIL_CLIENT_SECRET");
  if(!clientId||!clientSecret)return json({error:"Configuration France Travail manquante : ajoutez FRANCE_TRAVAIL_CLIENT_ID et FRANCE_TRAVAIL_CLIENT_SECRET après validation de l'accès API."},503);
  const body=await req.json().catch(()=>({}));
  const query=value(body.query).slice(0,100);
  if(query.length<2)return json({jobs:[],total:0,page:1,hasMore:false});
  const page=Math.max(1,Math.min(8,Number(body.page)||1));
  const start=page===8?1000:(page-1)*150;
  const end=start+149;
  const tokenBody=new URLSearchParams({grant_type:"client_credentials",client_id:clientId,client_secret:clientSecret,scope:"api_offresdemploiv2"});
  const tokenResponse=await fetch("https://entreprise.francetravail.fr/connexion/oauth2/access_token?realm=%2Fpartenaire",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded","Accept":"application/json"},body:tokenBody,signal:AbortSignal.timeout(15000)});
  if(!tokenResponse.ok)return json({error:"Authentification France Travail refusée.",status:tokenResponse.status},502);
  const token=await tokenResponse.json();
  if(!token.access_token)return json({error:"France Travail n'a pas fourni de jeton d'accès."},502);
  const url=new URL("https://api.francetravail.io/partenaire/offresdemploi/v2/offres/search");
  url.searchParams.set("motsCles",query);
  const location=value(body.location).trim();
  if(/^\d{5}$/.test(location))url.searchParams.set("commune",location);
  const response=await fetch(url,{headers:{Authorization:"Bearer "+token.access_token,Accept:"application/json",range:start+"-"+end},signal:AbortSignal.timeout(20000)});
  if(response.status!==200&&response.status!==206)return json({error:"Recherche France Travail indisponible.",status:response.status},502);
  const payload=await response.json();
  const raw=Array.isArray(payload.resultats)?payload.resultats:[];
  const jobs=raw.map(mapOffer).filter(Boolean);
  const contentRange=response.headers.get("content-range")||"";
  const totalMatch=contentRange.match(/\/(\d+)$/);
  const total=totalMatch?Number(totalMatch[1]):Number(payload.filtresPossibles?.total||raw.length);
  const blocked=jobs.filter((j:any)=>/paypal|banque|banking|musique|music|alcool|tabac|casino|porn|porc|armement/i.test(clean(j.title+" "+j.company+" "+j.industry)));
  const safe=jobs.filter((j:any)=>!blocked.includes(j));
  return json({source:"France Travail",query,page,total,jobs:safe,received:raw.length,filtered:blocked.length,hasMore:start+raw.length<Math.min(total,1150),notice:"Offres externes non certifiées halal par MIZAN. Vérification des missions et de l'employeur nécessaire."});
 }catch(error){return json({error:error instanceof Error?error.message:"Erreur France Travail inattendue."},500);}
});
