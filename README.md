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

- **Job Radar** : recherche et filtres sur les annonces actives de Supabase ; seules les offres approuvées par la charte MIZAN sont affichées. Le radar reste vide tant qu'aucune annonce n'a été validée.
- **Repères d'activité** : secteur déclaré de l'entreprise pour aider chacun à examiner le type d'activité.
- **Transparence vestimentaire** : informations publiées par l'employeur sur la tenue et les équipements, notamment utiles aux personnes portant le hijab.
- **MIZAN Fit** : approche explicable fondée sur des critères factuels, pas un score religieux ni un classement des personnes.
- **CV Studio** : édition avec aperçu, export PDF et import privé d'un CV PDF (10 Mo maximum) pour les comptes connectés.
- **Business Radar** : pistes exploratoires et plan de test à petite échelle.
- **Espace recruteur** : dépôt d'annonces dans la file privée de modération ; les offres ne sont jamais visibles avant validation de la charte.
- **Modération MIZAN** : tableau de bord privé pour les comptes explicitement autorisés, avec validation/refus et note de revue.
- **Notre approche** : présentation des valeurs musulmanes, ouverture à tous et FAQ sur l'inclusion.

## Prévisualisation

URL GitHub Pages prévue : https://wassimmsalmiit-afk.github.io/mizan/

Le dépôt comprend un workflow de build et un workflow de publication Pages. Pour activer la publication, ouvrir **Settings → Pages** sur GitHub et choisir **GitHub Actions** comme source. Le connecteur GitHub ne peut pas activer ce paramètre d'administration à ta place. Les exécutions et leurs résultats sont visibles dans l'onglet Actions.

## Base de données — préparation Supabase

Les migrations se trouvent dans `supabase/migrations/`. La migration `202612210004_halal_charter_and_source_provenance.sql` ajoute la provenance des annonces et une barrière en base : une offre ne peut pas devenir active sans validation MIZAN. Il définit :
- profils candidats ;
- profils employeurs avec validation de l'employeur ;
- offres et statut de modération ;
- candidatures ;
- favoris ;
- signalements ;
- politiques Row Level Security pour limiter l'accès aux données.

Le schéma ne contient aucun champ religion / croyance. Les offres publiées ne sont visibles publiquement que lorsqu'elles sont activées par la modération. Les employeurs doivent être approuvés avant de publier.

Pour préparer la configuration locale, copier `.env.example` vers `.env.local` puis renseigner l'URL et la clé publique anon d'un projet Supabase. Ne jamais placer une clé service-role dans le navigateur. Le client Supabase est relié au projet MIZAN. L'interface comprend l'inscription/connexion e-mail, la lecture du profil, les favoris synchronisés, la lecture des offres actives et l'envoi de candidatures pour les offres MIZAN. La configuration des URL de redirection e-mail et les tests de bout en bout restent à finaliser avant ouverture publique.

## Important : limites et honnêteté produit

Aucune annonce réelle n'est encore intégrée. Le radar ne doit afficher que des annonces réelles passées par la revue MIZAN. Le contenu éditorial du CV Studio est encore local ; le fichier PDF est stocké dans un bucket privé Supabase. Le dépôt d'annonces écrit en base avec le statut `pending` ; le tableau de bord de modération et la validation employeur restent à construire.

MIZAN ne délivre pas de certification halal. La plateforme expose des informations factuelles sur les secteurs, missions et conditions afin que chaque personne puisse faire ses propres vérifications. Les indications de tenue ne garantissent pas qu'un poste accepte le hijab : elles doivent être renseignées par l'employeur et confirmées directement.

Les annonces doivent être ouvertes aux candidats sans distinction de religion. Les critères de sélection doivent porter sur les compétences et les exigences objectives du poste. Les règles vestimentaires doivent être revues juridiquement avant lancement commercial.

## Principes produit

Voir [docs/PRODUCT_PRINCIPLES.md](docs/PRODUCT_PRINCIPLES.md).
