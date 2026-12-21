# Configurer Supabase pour MIZAN

Le dépôt contient les migrations SQL, mais aucun projet Supabase réel n'est encore relié.

## 1. Créer le projet

1. Créer un projet Supabase dans ton espace.
2. Choisir une région européenne si les exigences de résidence des données et la disponibilité le permettent.
3. Dans **SQL Editor**, exécuter les migrations dans l'ordre :
   - `migrations/202612210001_initial_schema.sql`
   - `migrations/202612210002_private_cv_storage.sql`

## 2. Configurer le front-end

1. Copier `.env.example` vers `.env.local`.
2. Dans **Project Settings → API**, récupérer l'URL du projet et la clé publique `anon`.
3. Renseigner `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY`.
4. Redémarrer `npm run dev`.

Ne jamais mettre la clé `service_role` dans le navigateur, dans GitHub ou dans un fichier `.env` commité.

## 3. Modération et accès

- Les comptes employeurs sont créés en attente de validation.
- Une annonce ne devient publique qu'après validation côté modération.
- Le statut de validation employeur et le statut de publication des offres sont protégés par des triggers SQL.
- Les CV sont stockés dans un bucket privé et limités aux PDF.
- Les candidats voient leurs propres candidatures ; les recruteurs voient celles liées à leurs annonces.
- Les signalements doivent être traités par une personne autorisée.

## 4. Ce qui reste à développer

Le schéma SQL et le client Supabase optionnel sont des fondations. Il faut encore connecter l'écran de connexion, les profils, les annonces, les candidatures, le stockage CV et le tableau de bord recruteur aux tables Supabase, puis tester les politiques RLS avec plusieurs comptes de test avant toute ouverture publique.
