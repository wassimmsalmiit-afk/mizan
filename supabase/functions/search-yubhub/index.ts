const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { ...corsHeaders, "Content-Type": "application/json" },
});
const hits = new Map<string, number[]>();
function clean(v: unknown) {
  return String(v ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}
function value(v: any): string {
  if (Array.isArray(v)) return v.map(value).filter(Boolean).join(" · ");
  if (v == null || typeof v === "object") return "";
  return String(v).trim();
}
function getList(p: any): any[] {
  if (Array.isArray(p?.jobs)) return p.jobs;
  if (Array.isArray(p?.data?.jobs)) return p.data.jobs;
  if (Array.isArray(p?.results)) return p.results;
  if (Array.isArray(p?.data)) return p.data;
  if (Array.isArray(p?.items)) return p.items;
  return [];
}
function flags(job: any): string[] {
  const company = clean([
    job.hiringOrganization?.name || job.companyName || job.company,
    job.industry, job.occupationalCategory, job.category,
    ...(Array.isArray(job.jobIndustry) ? job.jobIndustry : []),
  ].filter(Boolean).join(" "));
  const duties = clean([job.title, job.jobTitle, job.description, job.jobDescription, job.jobExcerpt, job.skills].filter(Boolean).join(" "));
  const out: string[] = [];
  if (!company.trim()) out.push("Entreprise ou secteur non renseigné");
  const block = /\b(bank|banking|banque|riba)\b|interest[ -]based|interest[ -]bearing|conventional banking|conventional finance|pret[s]? a interet[s]?|credit[s]? a interet[s]?|consumer lending|mortgage lending|loan provider|\blender\b/;
  const bankNames = /\b(barclays|hsbc|jpmorgan|deutsche bank|santander|bnpparibas|bnp paribas|societe generale|credit agricole|natwest|lloyds|citigroup|bank of america|wells fargo)\b/;
  if (block.test(company) || bankNames.test(company) || block.test(duties)) out.push("Activité bancaire ou crédit à intérêts");
  const excluded: Array<[string, RegExp]> = [
    ["alcool", /\b(alcohol|beer|wine|spirits|brewery|distillery|winery|alcool|biere|vin|spiritueux)\b/],
    ["tabac / nicotine", /\b(tobacco|cigarette|vape|vaping|nicotine|tabac)\b/],
    ["jeux d'argent", /\b(casino|gambling|betting|sportsbook|wager|lottery|pari[s]? sportifs|jeux d'argent)\b/],
    ["armement", /\b(weapon|firearm|ammunition|arms manufacturer|military weapons|armement|armes|munitions)\b/],
    ["porc", /\b(pork|bacon|ham|pork products|porc|charcuterie)\b/],
    ["contenu adulte", /\b(porn|pornography|adult content|escort service|pornographie|contenu adulte)\b/],
  ];
  for (const [label, re] of excluded) if (re.test(company) || re.test(duties)) out.push("Activité exclue : " + label);
  const review = /\b(finance|financial|fintech|credit|assurance|insurance|defen[cs]e)\b/;
  if (review.test(company) || review.test(duties)) out.push("Secteur sensible à examiner");
  if (!job.industry && !job.occupationalCategory && !(Array.isArray(job.jobIndustry) && job.jobIndustry.length)) out.push("Secteur d'activité absent des métadonnées");
  return out;
}
function city(job: any): string {
  const loc = Array.isArray(job.jobLocation) ? job.jobLocation[0] : job.jobLocation;
  const a = loc?.address || {};
  const parts = [value(a.addressLocality), value(a.addressRegion)].filter(Boolean);
  if (parts.length) return [...new Set(parts)].join(", ").slice(0, 150);
  if (job.jobLocationType === "TELECOMMUTE") return "Télétravail · France";
  return value(a.addressCountry) || "France · localisation à confirmer";
}
function mapJob(job: any) {
  const id = value(job.identifier?.value || job.identifier || job["x-job-id"] || job.id || job.jobId);
  const title = value(job.title || job.jobTitle);
  const company = value(job.hiringOrganization?.name || job.companyName || job.company);
  const url = value(job["x-apply-url"] || job.url);
  if (!id || !title || !company || !url) return null;
  try { const u = new URL(url); if (u.protocol !== "https:") return null; } catch { return null; }
  const industry = value(job.industry || job.occupationalCategory || (Array.isArray(job.jobIndustry) ? job.jobIndustry.join(" · ") : ""));
  const contractLabel = value(job["x-job-type"] || job.employmentType);
  const experience = clean(job["x-experience-level"]);
  const date = job.datePosted && !Number.isNaN(Date.parse(job.datePosted)) ? new Date(job.datePosted).toISOString() : null;
  return {
    id: "yubhub-live:" + id.slice(0, 150),
    company, initials: company.slice(0, 1).toUpperCase(), title, city: city(job),
    distance: null, contract: /stage|intern|apprenticeship/.test(clean(contractLabel)) ? "Stage" : /cdd|fixed.?term|temporary/.test(clean(contractLabel)) ? "CDD" : /part.?time/.test(clean(contractLabel)) ? "Temps partiel" : "Autre",
    contractLabel: contractLabel || "Contrat à vérifier",
    salary: value(job["x-salary-range"]) || "Salaire non communiqué",
    remote: job.jobLocationType === "TELECOMMUTE" || /remote|hybrid/.test(clean(job["x-work-arrangement"])),
    entry: /entry|junior|graduate|intern/.test(experience), activity: industry,
    dress: "Non renseignée",
    description: "Annonce externe : consultez la fiche complète chez l’employeur pour vérifier les missions et les conditions.",
    tasks: [], charterStatus: "screened", sourceUrl: url, sourceName: "YubHub",
    sourceUpdatedAt: date, liveSearch: true,
  };
}
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Méthode non autorisée." }, 405);
  const ip = req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
  const now = Date.now(), recent = (hits.get(ip) || []).filter(t => now - t < 60000);
  if (recent.length >= 8) return json({ error: "Trop de recherches. Réessayez dans une minute." }, 429);
  recent.push(now); hits.set(ip, recent);
  try {
    const body = await req.json();
    const query = String(body?.query || "").trim().slice(0, 80);
    if (query.length < 2) return json({ jobs: [], total: 0, message: "Saisissez au moins 2 caractères." });
    const normalized = clean(query);
    let terms = [query];
    if (/informatique|informaticien|\\bit\\b|systeme|reseau|cybersecurite/.test(normalized)) {
      terms = [query, "technicien informatique", "développeur informatique"];
    } else if (/developpeur|developer|software|ingenieur logiciel/.test(normalized)) {
      terms = [query, "développeur informatique", "ingénieur logiciel"];
    } else if (/data|donnees|analyste/.test(normalized)) {
      terms = [query, "data analyst", "data engineer"];
    } else if (/administratif|assistant|gestionnaire/.test(normalized)) {
      terms = [query, "assistant administratif", "gestionnaire administratif"];
    } else if (/logistique|preparateur|transport/.test(normalized)) {
      terms = [query, "technicien logistique", "préparateur de commandes"];
    }
    terms = [...new Set(terms)].slice(0, 3);
    const page = Math.max(1, Math.min(20, Number(body?.page) || 1));
    const responses = await Promise.all(terms.map(async (term) => {
      const url = new URL("https://api.yubhub.co/search");
      url.searchParams.set("q", term);
      url.searchParams.set("country", "France");
      url.searchParams.set("perPage", "100");
      url.searchParams.set("page", String(page));
      url.searchParams.set("sort", "newest");
      const response = await fetch(url, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(15000) });
      if (!response.ok) return { term, jobs: [], total: 0, error: response.status };
      const payload = await response.json();
      return { term, jobs: getList(payload), total: Number(payload?.total || payload?.totalCount || payload?.pagination?.total || getList(payload).length), error: 0 };
    }));
    if (responses.every(x => x.error)) return json({ error: "La source YubHub est momentanément indisponible." }, 502);
    const source = responses.flatMap(x => x.jobs);
    const sourceTotal = responses.reduce((sum, x) => sum + x.total, 0);
    const cleanJobs: any[] = [], held = { flagged: 0, incomplete: 0 };
    const seen = new Set<string>();
    for (const item of source) {
      const row = mapJob(item);
      if (!row || seen.has(row.id)) { held.incomplete++; continue; }
      seen.add(row.id);
      const review = flags(item);
      if (review.length) {
        if (review.some(x => x.startsWith("Activité exclue :") || x === "Activité bancaire ou crédit à intérêts")) held.flagged++;
        else held.incomplete++;
        continue;
      }
      cleanJobs.push(row);
    }
    return json({
      query, jobs: cleanJobs, received: source.length,
      total: sourceTotal,
      page, perPage: 100, searches: terms, held,
      source: "YubHub", attribution: "Data by YubHub (https://yubhub.co)",
      notice: "Préfiltrage automatique sur les métadonnées disponibles. Vérifiez l'activité réelle et le descriptif complet chez l'employeur avant de candidater. Ce résultat n'est pas une certification halal."
    });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Erreur inattendue." }, 500);
  }
});
