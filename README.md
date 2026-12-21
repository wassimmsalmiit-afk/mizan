# MIZAN

**Les opportunités à votre portée.**

MIZAN est un projet de plateforme dédiée à la découverte d'opportunités professionnelles et entrepreneuriales. Le premier incrément est un prototype front-end du Job Radar.

## Démarrer en local

Prérequis : Node.js 18 ou supérieur.

```bash
npm install
npm run dev
```

Ouvrir l'URL locale indiquée par Vite.

## Scripts

- `npm run dev` : serveur de développement
- `npm run build` : compilation de production
- `npm run preview` : aperçu de la compilation

## Inclus dans cette première version

- Interface responsive desktop et mobile
- Job Radar avec offres de démonstration
- Recherche par métier, entreprise, ville ou mot-clé
- Filtres rapides : télétravail, politique vestimentaire renseignée, débutant accepté
- Favoris conservés pendant la session
- Navigation de démonstration vers CV Studio, Business Radar et le profil
- Fenêtre de filtres

## Important — prototype

Les offres, entreprises, chiffres et éléments cartographiques affichés sont fictifs. Ils servent uniquement à tester l'interface. Aucune candidature, géolocalisation, création de compte, génération de CV, source d'offres ou transaction n'est connectée.

Les indications relatives aux politiques vestimentaires ne constituent ni une certification ni un avis juridique. Elles devront être renseignées par les employeurs, datées et vérifiées.

## Feuille de route

1. **Fondations** : choix de la stack serveur, base PostgreSQL, authentification et profils candidat/employeur.
2. **Offres** : publication employeur, modération, import de sources autorisées et géolocalisation.
3. **Candidatures** : suivi des candidatures et CV Studio.
4. **Business Radar** : idées locales documentées et outils de validation de marché.
5. **Monétisation** : offre Premium et outils recruteurs, après validation du modèle économique et des obligations légales.

## Direction produit

Construire un service inclusif, utile et fiable. Les filtres doivent présenter des informations factuelles sur les postes et les politiques des employeurs, sans collecter la religion des candidats ni prétendre décider à leur place de la conformité religieuse d'un emploi.
