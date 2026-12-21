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

Le filtre est personnel et fondé sur les critères que la personne choisit. MIZAN ne certifie pas qu'un poste est halal et ne déduit jamais la religion d'un candidat. Le secteur de l'entreprise ne suffit pas : il faut afficher l'activité réelle, les missions, les produits/services concernés et, si possible, la part d'activité concernée. Les informations inconnues sont affichées « À vérifier », jamais comme une garantie.

Les employeurs ne peuvent pas utiliser les préférences d'activité pour discriminer les candidats. Les préférences sont privées et servent uniquement à personnaliser les résultats visibles par le candidat.

## Sources envisagées

- Indeed : vérifier les programmes partenaires/API et les conditions applicables en France avant toute intégration.
- AlloVoisins : demander un partenariat ou utiliser un mode de redirection/annonce autorisé ; ne pas supposer qu'un flux public de republication existe.
- Entreprises, associations, collectivités, agences d'intérim et recruteurs locaux : dépôt direct d'offres.
- Particuliers et professionnels de proximité : missions et services publiés directement sur MIZAN, avec vérification et modération adaptées.

## État actuel

La version actuelle reste une démonstration avec des annonces fictives. Le filtre de préférences d'activité est un prototype local ; les offres réelles et les connecteurs de sources ne sont pas encore activés.
