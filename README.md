# MIZAN — Emploi, projets et opportunités

**Inspiré par des valeurs musulmanes. Ouvert à toutes et tous.**

MIZAN rassemble Job Radar, CV Studio, Business Radar et un espace recruteur. Le produit est pensé autour de l'intégrité, du respect, de la transparence et de l'entraide, sans demander la religion des candidats ni discriminer les personnes qui postulent.

## Démarrer en local

Prérequis : Node.js 20 ou supérieur.

```bash
npm install
npm run dev
```

Scripts : `npm run dev`, `npm run build`, `npm run preview`.

## Fonctionnalités actuelles du prototype

- **Job Radar** : recherche, filtres, rayon, carte illustrative, détails, favoris et candidatures simulées.
- **Repères d'activité** : secteur déclaré de l'entreprise pour aider chacun à examiner le type d'activité.
- **Transparence vestimentaire** : informations publiées par l'employeur sur la tenue et les équipements, notamment utiles aux personnes portant le hijab.
- **MIZAN Fit** : approche explicable fondée sur des critères factuels, pas un score religieux ni un classement des personnes.
- **CV Studio** : édition avec aperçu et impression / export PDF.
- **Business Radar** : pistes exploratoires et plan de test à petite échelle.
- **Espace recruteur** : création locale d'annonces de démonstration et engagement de publication objective.
- **Notre approche** : présentation des valeurs musulmanes, ouverture à tous et FAQ sur l'inclusion.

## Prévisualisation

URL GitHub Pages prévue : https://wassimmsalmiit-afk.github.io/mizan/

Le dépôt comprend un workflow de build et un workflow de publication Pages. Pour activer la publication, ouvrir **Settings → Pages** sur GitHub et choisir **GitHub Actions** comme source. Le connecteur GitHub ne peut pas activer ce paramètre d'administration à ta place. Les exécutions et leurs résultats sont visibles dans l'onglet Actions.

## Base de données — préparation Supabase

Le schéma initial se trouve dans `supabase/migrations/202612210001_initial_schema.sql`. Il définit :
- profils candidats ;
- profils employeurs avec validation de l'employeur ;
- offres et statut de modération ;
- candidatures ;
- favoris ;
- signalements ;
- politiques Row Level Security pour limiter l'accès aux données.

Le schéma ne contient aucun champ religion / croyance. Les offres publiées ne sont visibles publiquement que lorsqu'elles sont activées par la modération. Les employeurs doivent être approuvés avant de publier.

Pour préparer la configuration locale, copier `.env.example` vers `.env.local` puis renseigner l'URL et la clé publique anon d'un projet Supabase. Ne jamais placer une clé service-role dans le navigateur. Le backend n'est pas encore connecté à un projet Supabase réel : aucune authentification ni donnée partagée n'est active dans la prévisualisation.

## Important : limites et honnêteté produit

Les annonces, entreprises, distances et cartes du prototype sont fictives. Les favoris, profils, CV et annonces de démonstration sont conservés dans le stockage local du navigateur. Les candidatures ne sont pas envoyées.

MIZAN ne délivre pas de certification halal. La plateforme expose des informations factuelles sur les secteurs, missions et conditions afin que chaque personne puisse faire ses propres vérifications. Les indications de tenue ne garantissent pas qu'un poste accepte le hijab : elles doivent être renseignées par l'employeur et confirmées directement.

Les annonces doivent être ouvertes aux candidats sans distinction de religion. Les critères de sélection doivent porter sur les compétences et les exigences objectives du poste. Les règles vestimentaires doivent être revues juridiquement avant lancement commercial.

## Principes produit

Voir [docs/PRODUCT_PRINCIPLES.md](docs/PRODUCT_PRINCIPLES.md).
