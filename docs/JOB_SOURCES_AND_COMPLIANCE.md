# Sources d'offres et filtre MIZAN

## Décision produit

MIZAN ne doit pas aspirer les pages d'Indeed, LinkedIn, HelloWork ou d'autres jobboards. Une annonce ne doit être intégrée que si sa source autorise explicitement la réutilisation et la rediffusion, ou si l'employeur l'a déposée directement.

## Sources identifiées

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

## Pipeline de conformité

1. **Collecte autorisée** : API officielle, export partenaire sous licence, jeu de données ouvert ou dépôt direct employeur.
2. **Normalisation** : conserver l'identifiant source, l'URL d'origine, la date de mise à jour, l'employeur, le lieu, le texte complet, les missions et les informations sur l'activité.
3. **Détection automatique prudente** : les mots-clés peuvent repérer des cas évidents à examiner, mais ne constituent jamais une décision religieuse. Un mot isolé dans une annonce ne suffit pas à conclure.
4. **Mise en attente** : toutes les annonces importées arrivent en `pending_review`. Les cas ambigus ne sont jamais publiés automatiquement.
5. **Examen humain** : vérifier l'activité réelle de l'entreprise, les produits et services, les missions précises et les responsabilités du poste. Les cas religieux complexes doivent pouvoir être soumis à un comité compétent et qualifié.
6. **Publication** : seules les offres explicitement approuvées selon la charte interne MIZAN peuvent devenir actives. Le badge doit dire « Vérifiée selon la charte MIZAN », jamais « certifiée halal ».
7. **Fraîcheur et retrait** : synchroniser selon la fréquence autorisée par la source, dédoublonner avec `source_type + source_id`, désactiver les annonces expirées ou retirées et garder la provenance visible.

## Champs minimums par annonce importée

- `source_type`, `source_name`, `source_id`, `source_url`, `source_updated_at`
- `company_activity`, `products_services`, `mission_details`
- `charter_status = pending_review` au moment de l'import
- `status = pending` au moment de l'import

## Garde-fous

- Ne jamais transformer un score de mots-clés en certification halal.
- Ne jamais auto-approuver une annonce importée.
- Ne jamais demander ni stocker la religion d'un candidat.
- Ne jamais laisser un filtre personnel réactiver une activité interdite par la charte.
- Conserver le lien source et l'attribution exigée par la licence.
