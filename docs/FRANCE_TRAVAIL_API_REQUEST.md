# Demande d'accès API Offres d'emploi — MIZAN

## Résumé du projet

MIZAN est une plateforme française de recherche d'emploi et d'accompagnement à l'entrepreneuriat, inspirée de valeurs musulmanes et ouverte à toutes et tous. Le Job Radar permet de rechercher des offres par métier, ville, contrat et critères pratiques.

MIZAN souhaite utiliser l'API Offres d'emploi de France Travail dans le cadre strict de sa licence et de ses conditions de réutilisation, afin de présenter les offres pertinentes et de rediriger les candidats vers le canal de candidature autorisé.

## Usage envisagé

- Recherche par mots-clés, commune/département et type de contrat.
- Présentation des informations autorisées par la licence, avec attribution et URL source.
- Conservation de l'identifiant externe, de la source, de l'URL et des dates de mise à jour.
- Déduplication par source et identifiant.
- Synchronisation régulière et retrait des offres expirées, supprimées ou modifiées.
- Aucune revente des données ni utilisation à des fins publicitaires.
- Aucun contournement des limites techniques ou conditions d'accès.

## Particularité MIZAN

MIZAN applique une charte interne d'éligibilité des annonces. L'import depuis France Travail ne vaut pas validation halal. Les offres importées restent privées et en attente de revue humaine portant sur l'activité réelle de l'entreprise, les produits/services et les missions. Seules les annonces approuvées par la modération MIZAN peuvent apparaître dans le Job Radar.

MIZAN ne demande pas la religion des candidats et ne filtre jamais les personnes selon leurs convictions. Les informations sont utilisées uniquement pour aider chacun à examiner les caractéristiques factuelles d'un emploi.

## Protection des données

Les recherches sont limitées aux critères saisis par l'utilisateur. MIZAN ne demande pas à France Travail de données personnelles sur les demandeurs d'emploi. Les CV et candidatures MIZAN sont stockés séparément dans un espace privé et ne sont pas transmis à France Travail par cette intégration.

Les identifiants API seront conservés côté serveur dans des secrets, jamais dans le navigateur. Les accès seront limités, journalisés et révocables.

## Texte de présentation à adapter dans le formulaire France Travail

> Nous développons MIZAN, une plateforme française d'accès aux offres d'emploi. Nous souhaitons intégrer l'API Offres d'emploi afin de permettre une recherche par métier, localisation et contrat, avec conservation de la provenance des annonces et redirection vers les modalités de candidature autorisées. Les annonces importées ne sont pas automatiquement publiées : elles passent par une revue interne avant affichage. Nous nous engageons à respecter la licence de réutilisation, les obligations d'attribution, les règles de mise à jour et de retrait, les limites d'appel et les conditions de sécurité. Les données de l'API ne seront ni revendues ni utilisées à des fins publicitaires.

## À confirmer avant envoi

- La structure juridique qui porte MIZAN et son éligibilité à l'accès API.
- Le responsable légal et le contact technique.
- La version de la licence et les règles exactes de restitution.
- Les champs autorisés à être affichés et les obligations d'attribution.
- Les conditions de conservation, de mise à jour et de rediffusion.
