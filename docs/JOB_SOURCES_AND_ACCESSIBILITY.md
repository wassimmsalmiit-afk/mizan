# MIZAN — sources d'offres et accessibilité

## Objectif

Job Radar doit devenir un point d'entrée simple vers l'emploi et les petits services : CDI, CDD, intérim, alternance, stages, missions ponctuelles, aide à domicile, bricolage, jardinage, livraison, garde, cours et services de proximité.

## Règles d'intégration des sources

MIZAN ne doit pas aspirer ni republier massivement des annonces Indeed, AlloVoisins ou d'autres plateformes sans autorisation. Chaque source doit être intégrée par un moyen autorisé :
- API officielle ou flux partenaire, lorsque disponible et avec les droits nécessaires ;
- accord commercial ou technique avec la plateforme ;
- annonces fournies directement par les entreprises et particuliers ;
- sources publiques dont la licence autorise explicitement la réutilisation.

Si une source n'autorise que la redirection, MIZAN affiche une fiche courte et un lien vers l'annonce originale. On conserve la provenance, l'URL source, la date de collecte et la date de dernière vérification. Les annonces expirées, supprimées ou trop anciennes sont retirées du radar. Déduplication par source + identifiant externe + URL canonique.

Ne pas contourner les protections techniques, les connexions, les CAPTCHA, les limites d'accès ou les conditions d'utilisation. Ne pas copier les descriptions, photos, coordonnées ou profils sans base légale et autorisation adaptées.

## Parcours ultra-simple

- Une barre de recherche : « Quel travail ou service cherchez-vous ? »
- Suggestions compréhensibles : « Sans expérience », « Près de moi », « Temps partiel », « Missions ponctuelles », « Télétravail ».
- Les informations essentielles avant le clic : rémunération, lieu, horaires, type de contrat, expérience demandée et source.
- Une fiche courte avec « Ce que vous ferez », « Ce qu'il faut savoir », « Comment postuler ».
- Explication des mots compliqués en langage courant.
- Candidature guidée étape par étape ; CV facultatif quand l'employeur n'en a pas besoin.
- Pas de promesse d'embauche ni de faux nombre d'annonces.

## Repères d'activité / halal

La charte halal est une règle de base de MIZAN, pas un simple filtre facultatif : les activités clairement incompatibles sont exclues pour tous les utilisateurs. Les annonces dont l'activité, les produits/services ou les missions sont ambigus restent en attente d'une revue humaine. Le secteur seul ne suffit pas ; il faut examiner l'activité réelle, les missions et les produits/services concernés. Les informations inconnues sont affichées « À vérifier » et ne doivent pas être publiées comme des offres admissibles.

Les employeurs ne peuvent pas utiliser les préférences d'activité pour discriminer les candidats. Les préférences sont privées et servent uniquement à personnaliser les résultats visibles par le candidat.

## Source prioritaire étudiée : France Travail

France Travail met à disposition une API officielle de recherche d'offres, mais son accès est restreint et soumis à une demande préalable. L'organisme examine le projet et les usages avant d'accorder l'accès. Les entreprises et associations peuvent demander l'accès sous conditions ; un particulier seul n'est pas éligible selon la fiche officielle.

- Fiche API officielle : https://www.data.gouv.fr/dataservices/api-recherche-doffres-demploi
- Catalogue développeurs : https://francetravail.io/produits-partages/catalogue/offres-emploi
- Documentation technique : https://francetravail.io/produits-partages/catalogue/offres-emploi/documentation

La licence de réutilisation et les règles de restitution doivent être lues et respectées avant la mise en production. Les offres importées restent `pending_review` dans MIZAN : l'import d'une source officielle ne prouve pas qu'une offre respecte la charte halal MIZAN.

## Sources envisagées

- Indeed : vérifier les programmes partenaires/API et les conditions applicables en France avant toute intégration.
- AlloVoisins : demander un partenariat ou utiliser un mode de redirection/annonce autorisé ; ne pas supposer qu'un flux public de republication existe.
- Entreprises, associations, collectivités, agences d'intérim et recruteurs locaux : dépôt direct d'offres.
- Particuliers et professionnels de proximité : missions et services publiés directement sur MIZAN, avec vérification et modération adaptées.

## État actuel

Le frontend est relié au projet Supabase : authentification e-mail, profil, favoris, lecture des offres actives et candidatures MIZAN sont câblés. Le radar reste volontairement vide tant qu'aucune offre n'a été importée et validée. Les accès API externes et la modération humaine restent à mettre en place avant l'ouverture publique.
