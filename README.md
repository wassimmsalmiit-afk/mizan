# MIZAN — Emploi halal

**Inspiré par des valeurs musulmanes. Ouvert à toutes et tous.**

MIZAN aide à rechercher des emplois, stages, alternances et missions avec une provenance lisible, des critères transparents et une charte de vigilance. La plateforme ne demande pas la religion des candidats et ne certifie pas religieusement les employeurs.

## Site public

https://wassimmsalmiit-afk.github.io/mizan/

Le site est publié sur GitHub Pages. Le workflow **Deploy MIZAN · GitHub Pages** reconstruit et publie le site à chaque mise à jour de `main`, avec une actualisation planifiée des données.

## État des données (25 décembre 2026)

Le dernier déploiement a construit un catalogue de **24 423 annonces candidates** provenant de Choisir le service public et de sources ouvertes complémentaires. Le flux principal disponible porte une date de snapshot du **22 novembre 2026** ; les annonces doivent donc être revérifiées sur leur fiche d’origine avant toute candidature.

Les flux HLM par familles de métiers ont ajouté des annonces issues des catégories maintenance, proximité, fonctions support, assistanat, maîtrise d’ouvrage, social et accueil. Les offres importées depuis des sources externes restent marquées **non vérifiées** tant qu’elles n’ont pas fait l’objet d’une revue appropriée. Le volume du catalogue n’est pas un nombre d’offres certifiées halal ni une garantie de disponibilité en temps réel.

Les annonces publiques importées sont filtrées automatiquement contre plusieurs secteurs explicitement exclus par la charte MIZAN. Ce filtrage est une aide au tri : il ne remplace pas l’examen de l’activité réelle de l’employeur, des produits et services, des missions et des conditions du poste.

## Fonctionnalités

- **Radar emploi** : recherche, filtres, pagination et panneau de détail ; offres MIZAN approuvées séparées des annonces partenaires à vérifier.
- **Sources et attribution** : conservation du lien vers l’annonce d’origine et indication de la provenance.
- **Favoris et profil** : sauvegarde locale pour les visiteurs et synchronisation pour les comptes connectés.
- **CV Studio** : création, amélioration, versions adaptées et export PDF ; les fonctions IA nécessitent une configuration serveur valide.
- **Espace recruteur** : dépôt d’annonces en attente de validation.
- **Modération** : accès réservé aux comptes autorisés dans la table privée des modérateurs.
- **Services & indépendants** : espace prévu pour les annonces de services locaux.

## Développement local

Prérequis : Node.js 20 ou supérieur.

```bash
npm install
npm run dev
npm run build
npm run preview
```

Le projet utilise Vite et Supabase JS. Le fichier `.env.example` décrit les variables de configuration ; ne jamais placer de clé secrète ou service-role dans le navigateur ou dans Git.

## Supabase et sécurité

Le projet Supabase MIZAN est actif. Les migrations sont dans `supabase/migrations/`. Les règles de base prévoient :
- RLS sur les données personnelles et les candidatures ;
- accès public limité aux annonces actives et approuvées ;
- dépôt recruteur en attente de validation ;
- barrière SQL empêchant l'activation d'une annonce sans décision de modération ;
- CV stockés dans un espace privé.

Les tests complets d'inscription, de confirmation e-mail, de connexion, de réinitialisation, de dépôt recruteur, de modération et d'accès aux CV doivent être effectués avant une ouverture commerciale. L'accès SQL de contrôle était indisponible par timeout lors de la dernière vérification du 25 décembre 2026 : ne pas considérer l'audit base de données comme validé.

## Conditions avant lancement commercial

Le déploiement technique ne vaut pas validation juridique ni recette fonctionnelle. Avant d'ouvrir les inscriptions et les services payants :
- tester les parcours réels sur ordinateur et mobile avec plusieurs comptes ;
- vérifier les URLs de redirection e-mail Supabase ;
- confirmer les droits et conditions de réutilisation de chaque source ;
- rédiger et publier les mentions légales, CGU et politique de confidentialité ;
- définir les durées de conservation, la suppression des comptes et des CV, les sous-traitants et les procédures RGPD ;
- faire relire les règles de modération, les mentions « halal » et les champs vestimentaires par un professionnel compétent ;
- vérifier la configuration Stripe en mode test puis réel avant tout encaissement.

## Positionnement et transparence

MIZAN ne délivre pas de certification halal. Une annonce préfiltrée automatiquement n'est pas une garantie religieuse. Les annonces externes dont les informations n'ont pas été vérifiées doivent rester explicitement présentées comme telles. Les candidats doivent pouvoir examiner les missions et les conditions auprès de l'employeur.

La plateforme doit rester ouverte à tous les candidats, sans collecte ni inférence de religion. Les décisions de recrutement doivent reposer sur les compétences et exigences objectives du poste.

## Principes produit

Voir [docs/PRODUCT_PRINCIPLES.md](docs/PRODUCT_PRINCIPLES.md).
