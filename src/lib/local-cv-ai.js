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
