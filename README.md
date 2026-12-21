# MIZAN — Emploi, projets et opportunités

MIZAN rassemble trois espaces complémentaires : **Job Radar**, **CV Studio** et **Business Radar**, avec un espace recruteur de démonstration.

## Lancer le projet

Prérequis : Node.js 20 ou supérieur.

```bash
npm install
npm run dev
```

Scripts disponibles : `npm run dev`, `npm run build`, `npm run preview`.

## Fonctionnalités du prototype

### Job Radar
- Recherche par métier, entreprise ou ville.
- Filtres rapides : télétravail, débutant accepté et informations de tenue renseignées.
- Rayon de recherche, carte illustrative et aperçu détaillé des offres.
- Favoris et simulations de candidature.
- **MIZAN Fit** : approche de comparaison explicable fondée sur des critères factuels (conditions, trajet, informations manquantes). Aucun profil religieux ou donnée sensible n'est demandé.

### CV Studio
- Formulaire de CV avec aperçu en direct.
- Export via la fonction d'impression du navigateur (choisir « Enregistrer au format PDF »).

### Business Radar
- Pistes d'activités à explorer.
- Méthode de test en petites étapes, avant tout investissement.
- Idées illustratives, non fondées sur une étude de marché temps réel.

### Espace recruteur
- Formulaire pour créer une annonce locale de démonstration, visible dans Job Radar.

## Prévisualisation

Un workflow GitHub Actions construit et publie automatiquement le site sur GitHub Pages à chaque mise à jour de `main`. URL prévue : https://wassimmsalmiit-afk.github.io/mizan/

## Limites importantes

Ceci est un prototype front-end. Les données de démonstration sont fictives et les modifications sont enregistrées dans le stockage local du navigateur. Il n'y a pas encore de comptes sécurisés, base de données partagée, candidatures réelles, géolocalisation réelle, API d'offres, paiements ou génération de CV par IA. Ne saisissez pas de données personnelles réelles.

Les annonces, employeurs, cartes et signaux business sont fictifs. Les indications de tenue et d'équipements ne sont ni une certification ni un avis juridique. Les informations devront être fournies par les employeurs, datées et vérifiables.

## Prochaines étapes techniques

1. Base de données PostgreSQL et authentification (rôles candidat / recruteur).
2. Profils et candidatures persistants, avec gestion des documents et consentements.
3. Publication, modération et sources d'offres autorisées.
4. Géolocalisation et calcul de trajet avec choix de confidentialité.
5. CV Studio avancé et accompagnement candidature.
6. Business Radar avec sources de données fiables et tests terrain.
7. Abonnements et outils recruteurs après validation du modèle économique.

## Principes produit

MIZAN doit rester utile, transparent et inclusif. Les filtres décrivent des caractéristiques du poste et des politiques d'employeur publiées. Ils ne doivent pas collecter la religion des candidats ni automatiser une décision discriminatoire.
