# Sources d'offres et filtre MIZAN

## Décision produit

MIZAN ne doit pas aspirer les pages d'Indeed, LinkedIn, HelloWork ou d'autres jobboards. Une annonce ne doit être intégrée que si sa source autorise explicitement la réutilisation et la rediffusion, ou si l'employeur l'a déposée directement.

## Sources identifiées

### Recherche élargie YubHub

- Une seconde fonction serveur interroge la recherche publique YubHub sur 15 termes professionnels (assistant, technicien, commercial, logistique, comptabilité, développement, marketing, alternance, stage, maintenance, gestion, ingénierie, vente, support et management), jusqu'à 100 résultats par requête.
- Les résultats sont dédoublonnés par identifiant source et importés en conservant l'URL de candidature de l'employeur. L'API Search est publique, sans clé, et limitée à 30 requêtes par minute par IP.
- Attribution obligatoire : « Data by YubHub » avec lien vers https://yubhub.co. Les descriptions originales ne sont pas recopiées dans la fiche MIZAN lorsque la licence ne les couvre pas.
- Les requêtes de recherche peuvent se recouper ; le dédoublonnage réduit les doublons, mais le volume réel dépend des résultats fournis et de la fraîcheur de la base.

### Choisir le service public — flux RSS officiel complémentaire

- Flux RSS « Toutes les offres » : https://place-ep-recrute.talent-soft.com/handlers/offerRss.ashx?LCID=1036
- Le jeu de données associé est publié par la DGAFP sous Licence Ouverte / Open Licence 2.0. Les offres sont actualisées chaque semaine ; la page publique affiche plus de 50 000 offres dans son catalogue global, mais le flux RSS ne doit pas être supposé contenir l'intégralité du catalogue.
- L'import conserve le lien original, l'identifiant RSS, la date et l'attribution « DGAFP / Choisir le service public ». Les descriptions du flux sont utilisées pour l'analyse de charte et la fiche MIZAN.
- Les annonces dont l'employeur ou la description est insuffisamment identifié restent en attente. Les mots-clés clairement exclus sont bloqués.


## 1. YubHub — deuxième source, importeur déployé à tester

- API développeur : https://yubhub.co/api/
- API de recherche : `https://api.yubhub.co/search` ; paramètres documentés : `q`, `country`, `city`, `arrangement`, `level`, `category`, `page`, `perPage`.
- Les lectures sont publiques sans clé et le CORS est ouvert ; la recherche est limitée à 30 requêtes par minute et les flux sont mis en cache pendant une heure.
- La page des flux propose une source France (environ 1 000 annonces actives au moment de la vérification) et indique 100 annonces récentes par flux pays.
- Licence annoncée : CC BY 4.0, réutilisation commerciale autorisée avec crédit visible « Data by YubHub » et lien vers https://yubhub.co.
- Les annonces renvoient vers la page de candidature de l'employeur ; les offres fermées sont retirées et les annonces non revues sur le site employeur depuis 60 jours expirent du flux.
- Intégration : la fonction serveur `import-yubhub-france` importe le flux France de 100 annonces maximum, sans recopier les descriptions originales des employeurs. Les fiches MIZAN conservent le lien de candidature employeur et affichent l'attribution « Data by YubHub ».
- Automatisation : les offres sans signal détecté dans les champs fournis sont prévalidées et publiées automatiquement ; les mots-clés d'activités explicitement exclues sont bloqués ; les signaux ambigus ou les informations insuffisantes restent en attente. Le flux YubHub ne transmet pas le descriptif complet de l'employeur : l'absence de signal dans ses métadonnées n'est donc pas une garantie sur toutes les missions.
- Contrôle restant : surveiller la qualité des premières importations et ajuster les règles à partir des faux positifs/faux négatifs signalés.

Documentation :
- https://yubhub.co/developers/api-reference/
- https://yubhub.co/free-job-feeds

## 2. Adzuna — évalué, non activé pour l'instant

Adzuna propose une API avec identifiants développeur et un accès gratuit d'évaluation. Toutefois, ses conditions indiquent qu'une organisation commerciale peut l'utiliser pour valider la couverture et la qualité pendant 14 jours, puis doit obtenir une licence écrite pour un service ou produit générant des revenus ou des prospects. MIZAN ne doit donc pas dépendre de ce flux pour une exploitation commerciale continue sans accord écrit préalable. Les annonces Adzuna exigent également une attribution visuelle et un lien vers Adzuna.

- Conditions : https://developer.adzuna.com/docs/terms_of_service
- Documentation de recherche : https://developer.adzuna.com/docs/search

## 0. Jobicy — premier flux technique activable

- API publique : https://jobicy.com/api/jobs
- Accès public sans clé, avec filtre géographique `geo=france`, jusqu'à 100 annonces par page.
- Le flux porte sur des emplois à distance accessibles en France, pas sur l'ensemble du marché français.
- Les annonces publiques sont récentes (fenêtre de sept jours, délai de publication de trois heures) ; Jobicy fournit aussi des identifiants stables, des dates et des URLs canoniques.
- Les règles d'utilisation permettent l'intégration dans des sites et applications, sous réserve d'attribuer clairement Jobicy et de conserver l'URL retournée. Les synchronisations automatiques ne doivent pas être plus fréquentes qu'une fois par heure.
- Intégration MIZAN : la fonction serveur `import-jobicy` importe jusqu'à 100 offres à la demande depuis l'espace de modération.
- Automatisation : les offres sans signal détecté dans les informations transmises sont prévalidées et publiées ; les mots-clés d'activités explicitement exclues sont bloqués ; les signaux ambigus ou les informations insuffisantes restent en attente.

### 1. France Travail — source prioritaire pour l'emploi général

- API officielle : https://francetravail.io/produits-partages/catalogue/offres-emploi
- Elle expose les offres actives et les détails utiles (intitulé, lieu, entreprise, contrat).
- L'accès est soumis à une demande et à une licence. Les entreprises et associations peuvent demander l'accès sous conditions ; les particuliers ne sont pas éligibles.
- Tant que MIZAN n'a pas obtenu l'accord et les identifiants, aucune intégration ne doit prétendre utiliser cette API.
- Les identifiants OAuth doivent rester dans des secrets serveur, jamais dans le navigateur ou le dépôt Git.

### 2. Choisir le Service Public — source ouverte complémentaire

- Jeu de données : https://www.data.gouv.fr/datasets/les-offres-diffusees-sur-choisir-le-service-public
- Licence affichée : Licence Ouverte / Open Licence 2.0.
- Contenu : offres d'employeurs publics et offres transmises par des partenaires.
- Fréquence annoncée : hebdomadaire.
- Limites observées au 21 décembre 2026 : le dernier CSV listé est daté du 22 novembre 2026 et pèse environ 145 Mo. Le fichier Parquet dérivé référencé par les métadonnées data.gouv.fr a une date d'analyse d'août 2026 ; il ne doit donc pas être traité comme un flux frais sans vérification.
- Cette source ne couvre que le périmètre du service public : elle ne remplace pas un catalogue généraliste.
- Attribution et lien vers l'annonce d'origine à conserver.

### 3. APEC — partenariat à demander

- L'APEC propose un export XML standardisé pour les sites partenaires, sous convention.
- Demande de partenariat : https://corporate.apec.fr/devenir-partenaire
- Ne pas extraire les annonces du site APEC sans accord.

### 4. Employeurs MIZAN

Les employeurs peuvent déposer leurs propres annonces dans MIZAN. Elles restent privées et en attente de vérification jusqu'à la validation de l'employeur et de l'annonce.

### Indeed — accès externe, pas de scraping

- Les conditions officielles d'Indeed interdisent l'accès automatisé par bots, scrapers ou spiders sans autorisation écrite expresse, ainsi que l'extraction et la revente de contenu.
- MIZAN ne copie donc pas les annonces Indeed et ne contourne ni compte, ni CAPTCHA, ni restriction technique.
- Pour ne pas priver les candidats de ce catalogue, le radar propose un lien de recherche Indeed construit avec leur métier recherché et leur ville. Le candidat consulte l'annonce et postule directement sur Indeed ou chez l'employeur.
- Une intégration plus poussée ne sera envisagée qu'avec un accord écrit / partenariat Indeed.

Référence officielle : https://www.indeed.com/legal (section D.21 « Site Rules »).

## Pipeline de conformité

1. **Collecte autorisée** : API officielle, export partenaire sous licence, jeu de données ouvert ou dépôt direct employeur.
2. **Normalisation** : conserver l'identifiant source, l'URL d'origine, la date de mise à jour, l'employeur, le lieu, le texte complet, les missions et les informations sur l'activité.
3. **Détection automatique** : analyser l'intitulé, l'employeur, le secteur et le descriptif disponible. Les termes clairement incompatibles déclenchent un blocage ; les signaux ambigus ou les informations insuffisantes déclenchent une mise en attente.
4. **Prévalidation automatique** : une offre sans signal exclu ni ambiguïté dans les champs réellement fournis par la source peut être publiée automatiquement après contrôles techniques. La décision est tracée comme prévalidation automatique, jamais comme certification religieuse.
5. **Vérification candidat** : rappeler de lire les missions complètes, de vérifier l'activité réelle, les produits et services, et de poser ses questions à l'employeur. Les flux qui ne fournissent pas la description complète doivent l'indiquer clairement.
6. **Retrait et correction** : permettre de signaler une offre, corriger les règles de mots-clés et retirer rapidement une annonce signalée.
7. **Fraîcheur et retrait** : synchroniser selon la fréquence autorisée par la source, dédoublonner avec `source_type + source_id`, désactiver les annonces expirées ou retirées et garder la provenance visible.

## Champs minimums par annonce importée

- `source_type`, `source_name`, `source_id`, `source_url`, `source_updated_at`
- `company_activity`, `products_services`, `mission_details`
- décision de prévalidation enregistrée avec `charter_reviewed_at` et `charter_review_note`
- les offres ambiguës conservent `charter_status = pending_review` et `status = pending`

## Garde-fous

- Ne jamais transformer une prévalidation automatique par mots-clés en certification halal.
- Ne jamais publier un cas contenant un signal ambigu ou des informations insuffisantes.
- Ne jamais demander ni stocker la religion d'un candidat.
- Ne jamais laisser un filtre personnel réactiver une activité interdite par la charte.
- Conserver le lien source et l'attribution exigée par la licence.
