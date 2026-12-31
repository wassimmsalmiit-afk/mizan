import { CreateMLCEngine } from "@mlc-ai/web-llm";

const MODEL_ID = "Qwen2.5-1.5B-Instruct-q4f16_1-MLC";
const FALLBACK_MODEL_ID = "Qwen2.5-0.5B-Instruct-q4f16_1-MLC";
let enginePromise = null;

export async function generateCvLocally({ mode, cv, targetJob, jobDescription, sourceText, onProgress }) {
  if (!("gpu" in navigator)) {
    throw new Error("Ce navigateur ne prend pas en charge WebGPU. Essayez la dernière version de Chrome ou Edge sur un ordinateur compatible.");
  }
  if (!enginePromise) {
    const progressCallback = (progress) => {
      const text = progress?.text || "Chargement du modèle IA sur votre appareil…";
      onProgress?.(text);
    };
    enginePromise = CreateMLCEngine(MODEL_ID, {
      initProgressCallback: progressCallback,
    }).catch(async (primaryError) => {
      onProgress?.("Le modèle principal ne démarre pas. Essai d’un modèle plus léger…");
      try {
        return await CreateMLCEngine(FALLBACK_MODEL_ID, { initProgressCallback: progressCallback });
      } catch (fallbackError) {
        enginePromise = null;
        throw new Error("Impossible de démarrer l’IA sur cet appareil. Vérifiez la compatibilité WebGPU et la mémoire disponible. " + (fallbackError?.message || primaryError?.message || ""));
      }
    });
  }
  onProgress?.("Préparation du modèle IA local…");
  const engine = await enginePromise;
  onProgress?.("Analyse de votre parcours et rédaction…");

  const safeCv = Object.fromEntries(
    ["name","role","city","email","phone","summary","experience","education","skills","languages","tools","achievements","interests","design","designNotes"]
      .map((key) => [key, String(cv?.[key] || "").slice(0, 1400)])
  );
  const task = mode === "import"
    ? "Améliore et structure le CV importé. Corrige la langue et clarifie les formulations sans ajouter de faits."
    : mode === "tailor"
      ? "Adapte le CV au poste ciblé. Réorganise et reformule les faits existants pour faire ressortir les compétences pertinentes."
      : "Crée un CV professionnel et clair à partir des informations fournies. Si des informations manquent, laisse le champ vide ou indique une formulation neutre, sans rien inventer.";

  const prompt = [
    "Tu es un conseiller professionnel spécialisé dans les CV français.",
    task,
    "RÈGLES ABSOLUES : n'invente jamais d'employeur, de diplôme, de date, de durée, de compétence, de résultat chiffré, de certification ou de niveau de langue. Garde les coordonnées exactes. Tu peux expliciter une tâche qui est clairement contenue dans les notes, mais tu ne peux pas ajouter une mission, un outil, une responsabilité ou un résultat qui n'y figure pas.",
    "IMPORTANT : les informations saisies par le candidat sont souvent des notes brutes, des mots-clés, des listes séparées par des virgules ou des phrases très courtes. Tu ne dois JAMAIS les recopier telles quelles dans le CV. Tu dois les comprendre, les organiser et les RÉÉCRIRE intégralement en français professionnel, sous forme de vraies phrases fluides, naturelles et valorisantes, comme le ferait un conseiller CV qui rédige le CV à la place du candidat. Corrige les fautes, supprime les répétitions, ajoute les verbes d'action adaptés et relie les idées entre elles. Le résultat doit être prêt à envoyer à un recruteur, pas ressembler à un formulaire rempli.",
    "Exemple de transformation attendue : notes « technicien informatique, installation PC, problèmes imprimante, aide utilisateurs, Windows » deviennent une phrase telle que « Assistance quotidienne aux utilisateurs dans la résolution de leurs incidents informatiques. Installation et préparation des postes de travail, accompagnement à la prise en main des équipements et traitement des problèmes liés aux imprimantes et à l’environnement Windows. » Cet exemple illustre la qualité de rédaction attendue ; n'ajoute ces tâches que si elles sont bien présentes dans les notes du candidat.",
    "Pour les expériences, transforme chaque liste de tâches en 2 à 4 phrases professionnelles cohérentes, à la première personne implicite ou avec des verbes d'action. Pour le profil, rédige un paragraphe personnalisé de 3 à 5 phrases qui relie le métier recherché, les expériences et les compétences réellement fournies. Pour les compétences, organise les éléments en groupes lisibles plutôt que de recopier une suite de mots. N'allonge pas artificiellement : chaque phrase doit apporter une information fidèle.",
    "Réponds uniquement avec un objet JSON valide contenant exactement les clés : name, role, city, email, phone, summary, experience, education, skills, languages, tools, achievements, interests, design, designNotes, coverLetter. Toutes les valeurs doivent être des chaînes.",
    "La lettre de motivation doit être courte, personnalisée et honnête. Si aucune offre n'est fournie, renvoie une chaîne vide pour coverLetter. Ne rends pas le CV inutilement vide : rédige un vrai paragraphe de profil à partir du métier recherché et des informations disponibles, avec un objectif professionnel neutre si le parcours est peu détaillé. Reformule les missions déjà décrites en phrases professionnelles et développe les compétences réellement mentionnées. N’invente jamais dates, employeurs, diplômes, expériences, résultats, langues, outils ni qualités personnelles non fournies. Si une rubrique manque de faits, laisse-la vide plutôt que de fabriquer du contenu.",
    "Préférence de design demandée par le candidat : " + String(safeCv.design || "minimal").slice(0, 100),
    "Instructions visuelles complémentaires : " + String(safeCv.designNotes || "").slice(0, 500),
    "Mode : " + mode,
    "Poste visé : " + String(targetJob || safeCv.role || "Non précisé").slice(0, 300),
    "Description de l'offre : " + String(jobDescription || "").slice(0, 2600),
    "Informations du candidat (source de vérité) : " + JSON.stringify(safeCv),
    "Texte extrait du CV importé : " + String(sourceText || "").slice(0, 5200),
  ].join("\n\n");

  const result = await engine.chat.completions.create({
    messages: [
      { role: "system", content: "Tu produis des documents de candidature exacts, sobres et conformes aux faits. N'ajoute aucune information absente de la source." },
      { role: "user", content: prompt },
    ],
    temperature: 0.25,
    max_tokens: 2600,
    response_format: { type: "json_object" },
  });
  const raw = result?.choices?.[0]?.message?.content || "";
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    const start = raw.indexOf("{");
    const end = raw.lastIndexOf("}");
    if (start < 0 || end <= start) throw new Error("L'IA locale n'a pas renvoyé un CV exploitable. Relancez la génération.");
    parsed = JSON.parse(raw.slice(start, end + 1));
  }
  const output = {};
  for (const key of ["name","role","city","email","phone","summary","experience","education","skills","languages","tools","achievements","interests","design","designNotes","coverLetter"]) {
    output[key] = typeof parsed[key] === "string" ? parsed[key].trim() : (key === "coverLetter" ? "" : safeCv[key] || "");
  }
  // Contact details must remain exactly those supplied by the candidate.
  output.name = safeCv.name;
  output.email = safeCv.email;
  output.phone = safeCv.phone;
  output.city = safeCv.city;
  if (mode !== "tailor" && !targetJob) output.coverLetter = "";
  return output;
}


function fallbackInterviewTurn({phase,role,history=[],sessionSeed=0}) {
 const answers=history.filter(x=>x.type==="answer"),count=answers.length;
 if(phase==="summary"){const average=answers.length?Math.round(answers.reduce((n,x)=>n+(Number(x.score)||0),0)/answers.length*10)/10:0;const roleName=String(role||"ce métier");const lastAnswers=answers.slice(-2).map(x=>String(x.text||"").slice(0,180)).join(" ");return {feedback:"Tu as terminé ton entraînement pour le poste de "+roleName+". Note moyenne indicative : "+average+"/5. Pour progresser, structure chaque réponse en contexte, action personnelle et résultat. Remplace les généralités par des exemples réels.",score:average,strengths:[],improvements:["Illustrer chaque compétence par une situation réelle.","Expliquer précisément tes actions et le résultat.","Relier ta motivation aux missions de "+roleName+"."],nextQuestion:"Pour ce poste de "+roleName+", tu peux préparer cette présentation, à adapter à ton vrai parcours : « Je souhaite rejoindre votre équipe comme "+roleName+" parce que les missions correspondent à mon projet professionnel. Je peux apporter mon sérieux, mon envie d’apprendre et les compétences que j’ai développées dans "+(lastAnswers||"mes expériences et ma formation")+". Face à une difficulté, je prends le temps de comprendre la situation, je cherche une solution et je communique avec l’équipe. J’aimerais en savoir davantage sur vos priorités pour ce poste et sur les qualités attendues au quotidien. » Ne prétends pas avoir une expérience ou une compétence que tu n'as pas.",finished:true,fallback:true};}
 if(phase==="opening"){const openings=["Présentez-moi votre parcours et dites-moi ce qui vous donne envie d'occuper ce poste de "+role+".","Qu'avez-vous compris des missions principales du poste de "+role+" et lesquelles vous motivent le plus ?","Parmi vos expériences ou apprentissages, lesquels vous préparent le mieux au métier de "+role+" ?","Pourquoi avez-vous choisi de postuler comme "+role+" plutôt que dans un autre métier ?","Qu'attendez-vous de votre prochain poste et qu'aimeriez-vous apporter en tant que "+role+" ?"];return {feedback:"",score:0,strengths:[],improvements:[],nextQuestion:openings[Math.abs(Number(sessionSeed)||0)%openings.length],finished:false,fallback:true};}
 const last=String(answers.at(-1)?.text||"").trim(),words=last.split(/\s+/).filter(Boolean).length;
 const score=words>=55?4:words>=25?3:words>=10?2:1;
 const feedback=words<10?"Ta réponse est trop courte pour être évaluée précisément. Développe avec un exemple concret, le contexte et ce que tu as fait.":words<25?"Tu as donné un début de réponse. Ajoute un exemple précis et explique clairement ton rôle et le résultat.":"Ta réponse contient des éléments utiles. Pour la rendre plus convaincante, structure-la en situation, actions personnelles et résultat obtenu, sans ajouter d'éléments qui ne correspondent pas à ton expérience.";
 const next=["Décrivez une situation où vous avez dû résoudre un problème concret dans ce métier.","Comment vous y prendriez-vous si vous deviez gérer plusieurs priorités en même temps ?","Quelle compétence technique ou professionnelle souhaitez-vous encore développer pour ce poste ?","Racontez une situation où vous avez dû communiquer avec une personne difficile.","Comment vérifieriez-vous que le travail demandé est correctement réalisé ?","Que feriez-vous durant vos premières semaines pour prendre vos marques ?","Parlez-moi d'un imprévu et de ce que vous en avez appris.","Qu'est-ce qui vous différencie des autres candidats pour ce poste ?"];
 const finished=count>=6;
 return {feedback,score,strengths:words>=25?["Réponse suffisamment développée pour être travaillée."]:[],improvements:words<25?["Développer la réponse.","Donner un exemple concret.","Expliquer les actions réalisées et leur résultat."]:["Préciser le contexte et le résultat.","Éviter les généralités."],nextQuestion:finished?"":next[(count-1+Math.abs(Number(sessionSeed)||0))%next.length],finished,fallback:true};
}

export async function generateInterviewTurn({ phase = "answer", role, jobDescription = "", cv = {}, history = [], sessionSeed = 0, avoidQuestions = [], onProgress }) {
 const safeHistory=Array.isArray(history)?history:[];
 const fallback=()=>fallbackInterviewTurn({phase,role,history:safeHistory,sessionSeed});
 if(!("gpu" in navigator)){onProgress?.("Mode entretien compatible activé.");return fallback();}
 onProgress?.("Vérification de la compatibilité graphique…");
 let adapter=null;
 try{adapter=await Promise.race([navigator.gpu.requestAdapter(),new Promise(resolve=>setTimeout(()=>resolve(null),7000))]);}catch{}
 if(!adapter){onProgress?.("Mode entretien compatible activé : aucun adaptateur WebGPU disponible.");return fallback();}
 try{
  if(!enginePromise){
   const progressCallback=p=>onProgress?.(p?.text||"Téléchargement du modèle IA sur cet appareil…");
   enginePromise=CreateMLCEngine(MODEL_ID,{initProgressCallback:progressCallback}).catch(async primaryError=>{
    onProgress?.("Essai du modèle plus léger…");
    try{return await CreateMLCEngine(FALLBACK_MODEL_ID,{initProgressCallback:progressCallback})}
    catch(fallbackError){enginePromise=null;throw new Error(fallbackError?.message||primaryError?.message||"Le modèle IA ne démarre pas.")}
   });
  }
  onProgress?.("Chargement du recruteur IA sur cet appareil…");
  const engine=await Promise.race([enginePromise,new Promise((_,reject)=>setTimeout(()=>reject(new Error("Le chargement du modèle prend trop de temps.")),45000))]);
  onProgress?.("Le recruteur analyse votre réponse…");
  const context={sessionVariation:Number(sessionSeed)||0,avoidRepeatingQuestions:(Array.isArray(avoidQuestions)?avoidQuestions:[]).slice(-20).map(x=>String(x).slice(0,240)),role:String(role||"").slice(0,180),jobDescription:String(jobDescription||"").slice(0,2200),candidateProfile:Object.fromEntries(["summary","experience","education","skills","tools"].map(k=>[k,String(cv?.[k]||"").slice(0,1200)])),conversation:safeHistory.slice(-18).map(x=>({type:String(x.type||""),text:String(x.text||"").slice(0,1800)}))};
  const prompt=["Tu es un recruteur expérimenté et un coach d'entretien professionnel francophone. Tu réalises une simulation réaliste pour le poste indiqué.","Pose une seule question à la fois, concrète, variée et adaptée au métier. Si une annonce est fournie, base-toi sur ses missions.","N'invente jamais de compétence, d'expérience, de diplôme ni d'outil. Évalue uniquement la pertinence, la précision, la structure et les exemples de la réponse.","En phase opening, commence par une question d'ouverture. En phase answer, évalue la dernière réponse avec une note entière de 0 à 5, un retour précis, jusqu'à 3 points forts et 3 améliorations, puis une seule question différente. Après six réponses, finished=true et nextQuestion vide. En phase summary, rédige un bilan global personnalisé puis place dans nextQuestion un exemple de réponse orale à adapter au poste, en te fondant sur les réponses du candidat. N'invente aucun fait d'expérience. Varie la formulation et le type de questions à chaque session ; évite celles listées dans avoidRepeatingQuestions. Utilise sessionVariation pour renouveler la sélection.","N'écris pas une réponse idéale à la place du candidat. Ne donne jamais de probabilité d'embauche.","Réponds uniquement en JSON valide avec feedback, score, strengths, improvements, nextQuestion, finished.","Contexte : "+JSON.stringify(context),"Phase : "+phase].join("\n\n");
  const response=await engine.chat.completions.create({messages:[{role:"system",content:"Tu conduis un entretien d'embauche réaliste. Réponds uniquement en JSON."},{role:"user",content:prompt}],temperature:0.35,max_tokens:900,response_format:{type:"json_object"}});
  const raw=response?.choices?.[0]?.message?.content||"";let parsed;
  try{parsed=JSON.parse(raw)}catch{const a=raw.indexOf("{"),b=raw.lastIndexOf("}");if(a<0||b<=a)throw new Error("Réponse IA inexploitable.");parsed=JSON.parse(raw.slice(a,b+1))}
  return {feedback:typeof parsed.feedback==="string"?parsed.feedback:"",score:Math.max(0,Math.min(5,Number(parsed.score)||0)),strengths:Array.isArray(parsed.strengths)?parsed.strengths.filter(x=>typeof x==="string").slice(0,4):[],improvements:Array.isArray(parsed.improvements)?parsed.improvements.filter(x=>typeof x==="string").slice(0,4):[],nextQuestion:typeof parsed.nextQuestion==="string"?parsed.nextQuestion:"",finished:Boolean(parsed.finished),fallback:false};
 }catch(error){console.warn("MIZAN interview AI fallback:",error);enginePromise=null;onProgress?.("Le modèle IA n'est pas disponible : passage au mode entretien immédiat.");return fallback();}
}
