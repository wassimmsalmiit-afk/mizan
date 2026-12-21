import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const appOrigin=new URL(Deno.env.get("APP_URL")||"https://wassimmsalmiit-afk.github.io/mizan/").origin;
const cors={"Access-Control-Allow-Origin":appOrigin,"Access-Control-Allow-Headers":"authorization, apikey, x-client-info, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json"};
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:cors});
function employerApplyUrl(raw:string,sourceName:string){
 try{
  const url=new URL(String(raw||""));
  if(url.protocol!=="https:")return "";
  const host=url.hostname.toLowerCase();
  const blocked=["jobicy.com","indeed.com","linkedin.com","glassdoor.com","jooble.org","jobrapido.com","talent.com","careerjet.com","monster.com","welcometothejungle.com","adzuna.com"];
  if(blocked.some(domain=>host===domain||host.endsWith("."+domain)))return "";
  if(sourceName==="Jobicy")return "";
  return url.href;
 }catch{return ""}
}
function publishable(){const raw=Deno.env.get("SUPABASE_PUBLISHABLE_KEYS");if(raw){try{return JSON.parse(raw).default}catch{}}return Deno.env.get("SUPABASE_ANON_KEY")||"";}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return json({error:"Méthode non autorisée."},405);
 const auth=req.headers.get("Authorization")||"",token=auth.replace(/^Bearer\s+/i,"");
 if(!token)return json({error:"Connexion requise."},401);
 const supabase=createClient(Deno.env.get("SUPABASE_URL")!,publishable(),{global:{headers:{Authorization:auth}},auth:{persistSession:false,autoRefreshToken:false}});
 const {data:{user},error:authError}=await supabase.auth.getUser(token);
 if(authError||!user)return json({error:"Session invalide."},401);
 const {data:sub}=await supabase.from("subscriptions").select("status,current_period_end").eq("user_id",user.id).maybeSingle();
 if(!sub||!["active","trialing"].includes(sub.status)||(sub.current_period_end&&new Date(sub.current_period_end).getTime()<Date.now()))return json({error:"La campagne automatique est réservée aux abonnés Premium actifs."},403);
 const openai=Deno.env.get("OPENAI_API_KEY");
 if(!openai)return json({error:"Le service IA n'est pas encore configuré."},503);
 let body:any;try{body=await req.json()}catch{return json({error:"Requête invalide."},400)}
 const ids=Array.isArray(body.jobIds)?[...new Set(body.jobIds.map((x:any)=>String(x)))].slice(0,8):[];
 if(!ids.length)return json({error:"Sélectionnez au moins une offre."},400);
 if(body.consent!==true)return json({error:"Le consentement à l’envoi des candidatures est requis."},400);
 const cv=body.cv||{};
 const cvText=["Nom : "+String(cv.name||"").slice(0,120),"Profil : "+String(cv.role||"").slice(0,180),"Présentation : "+String(cv.summary||"").slice(0,1500),"Expériences : "+String(cv.experience||"").slice(0,3500),"Formation : "+String(cv.education||"").slice(0,1800),"Compétences : "+String(cv.skills||"").slice(0,1200)].join("\n");
 const {data:jobs,error:jobsError}=await supabase.from("jobs").select("id,title,description,source_url,source_name,company_name,city,employer_id").in("id",ids).eq("status","active").eq("charter_status","approved");
 if(jobsError)return json({error:"Impossible de charger les offres sélectionnées."},400);
 const {data:profile}=await supabase.from("profiles").select("cv_path").eq("id",user.id).maybeSingle();
 const sent:any[]=[],prepared:any[]=[],failed:any[]=[];
 for(const job of jobs||[]){
  const prompt="Rédige une lettre de motivation courte, spécifique et crédible en français pour ce poste. N'invente aucune expérience, compétence, formation ou réalisation. N'affirme que ce qui ressort du CV. Si les informations sont insuffisantes, formule sobrement et ne prétends pas à une expérience inexistante. Retourne uniquement la lettre.\n\nCV candidat :\n"+cvText+"\n\nPoste : "+job.title+" chez "+job.company_name+" à "+job.city+"\nAnnonce : "+String(job.description||"").slice(0,3500);
  const response=await fetch("https://api.openai.com/v1/responses",{method:"POST",headers:{Authorization:"Bearer "+openai,"Content-Type":"application/json"},body:JSON.stringify({model:Deno.env.get("OPENAI_MODEL")||"gpt-6.3-astra",store:false,max_output_tokens:700,input:prompt})});
  const result=await response.json();
  if(!response.ok){failed.push({id:job.id,reason:"Génération IA indisponible"});continue;}
  const letter=(result.output||[]).flatMap((item:any)=>item.type==="message"?(item.content||[]).filter((c:any)=>c.type==="output_text").map((c:any)=>c.text):[]).join("\n").trim();
  if(!letter){failed.push({id:job.id,reason:"Lettre non générée"});continue;}
  if(job.employer_id){
   const {error}=await supabase.from("applications").insert({job_id:job.id,candidate_id:user.id,cv_path:profile?.cv_path||null,cover_letter:letter});
   if(error){failed.push({id:job.id,reason:error.code==="23505"?"Candidature déjà déposée":"Dépôt impossible"});continue;}
   sent.push({id:job.id,title:job.title,company:job.company_name});
   continue;
  }
  const applyUrl=employerApplyUrl(job.source_url||"",job.source_name||"");
  if(!applyUrl){failed.push({id:job.id,reason:"Aucun formulaire de candidature direct de l’employeur n’est disponible pour cette annonce."});continue;}
  prepared.push({id:job.id,title:job.title,company:job.company_name,applyUrl,coverLetter:letter});
 }
 return json({sent,prepared,failed});
});
