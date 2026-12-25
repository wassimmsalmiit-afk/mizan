# MIZAN — checklist avant ouverture publique

## Déploiement et données

- [x] Site publié sur GitHub Pages : https://wassimmsalmiit-afk.github.io/mizan/
- [x] Build et déploiement Pages réussis sur le dernier commit vérifié.
- [x] Catalogue public construit à partir de Choisir le service public et de sources ouvertes complémentaires.
- [x] Flux RSS HLM élargis par familles de métiers : maintenance, proximité, support, assistanat, maîtrise d’ouvrage, social et accueil.
- [x] Les annonces externes non revues restent marquées « à vérifier » et ne sont pas présentées comme certifiées halal.
- [ ] Rafraîchir le snapshot principal CSP : le dernier fichier disponible au déploiement porte la date du 22 novembre 2026.
- [ ] Vérifier manuellement la disponibilité d’un échantillon d’annonces et leurs liens de candidature.
- [ ] Vérifier les filtres de contrat, ville, rayon, mots-clés et la pagination sur ordinateur et mobile.
- [ ] Tester le site en navigation privée et sur plusieurs navigateurs.

## Comptes, base et modération

- [x] Implémenter les parcours d’inscription, de connexion et de réinitialisation du mot de passe dans l’interface.
- [ ] Tester réellement inscription, e-mail de confirmation, connexion, déconnexion et réinitialisation du mot de passe sur Supabase.
- [x] Déployer le formulaire de récupération et de mise à jour du mot de passe.
- [ ] Vérifier les URL de redirection et le domaine autorisé dans Supabase Auth.
- [ ] Inscrire le compte administrateur initial dans `private.mizan_moderators` : aucune insertion initiale n’apparaît dans les migrations du dépôt ; l’UUID Supabase du compte doit être identifié avant toute attribution.
- [ ] Vérifier que la file de modération est accessible uniquement aux modérateurs.
- [ ] Tester qu’un recruteur non approuvé ne peut ni publier ni modifier le statut d’une annonce.
- [ ] Tester les politiques RLS et les accès croisés entre deux comptes candidats et deux recruteurs.
- [ ] Tester l’accès privé, le téléchargement et la suppression des CV.
- [ ] Contrôler les sauvegardes, journaux, limitation de débit et procédure d’incident.

> La base Supabase est déclarée ACTIVE_HEALTHY, mais les appels SQL et l’application de migration ont expiré par timeout le 26 décembre. Les journaux montrent aussi une erreur HTTP 522 sur le renouvellement de session Auth le 25 décembre. La migration `20261226100000_service_listings_rls_and_charter.sql` est versionnée dans GitHub, mais son application en production reste à confirmer. Les droits RLS et l’inscription du modérateur ne sont pas audités.

## Conformité, transparence et données personnelles

- [ ] Rédiger les mentions légales avec l’identité juridique et les coordonnées de l’éditeur.
- [ ] Rédiger et publier les CGU et la politique de confidentialité.
- [ ] Définir les bases légales, durées de conservation, droits des personnes, sous-traitants et procédure de suppression.
- [ ] Vérifier les cookies, traceurs, analytics et consentements requis.
- [ ] Vérifier les droits de diffusion et les conditions de réutilisation de chaque source.
- [ ] Faire relire les règles de modération et les formulations « halal » par un juriste compétent.
- [ ] Ne demander aucune information sur la religion ou les convictions.
- [ ] Ne permettre aucun filtrage de candidats selon la religion.
- [ ] Faire relire les champs relatifs aux politiques vestimentaires et au hijab.
- [ ] Prévoir un canal de signalement et une procédure de réponse humaine.

## Paiements et fonctionnalités payantes

- [x] Vérifier dans le compte Stripe de test MIZAN le produit Premium et le prix récurrent actif : 9,99 € / mois.
- [x] Déployer le webhook mis à jour et activer les événements Checkout, cycle d’abonnement, factures et alertes de risque en mode test.
- [x] Créer la configuration du portail client de test : historique des factures, mise à jour du moyen de paiement et annulation à la fin de la période.
- [x] Ajouter l’idempotence aux tentatives de création de Checkout et le bouton de gestion de l’abonnement.
- [x] Déployer `customer-portal-session` avec authentification obligatoire.
- [x] Ajouter l'accès au portail de facturation même pour les abonnements échus ou résiliés.
- [ ] Vérifier les secrets Supabase `STRIPE_SECRET_KEY`, `STRIPE_PRICE_ID` et `STRIPE_WEBHOOK_SECRET` : leur présence et leur valeur ne sont pas accessibles via les outils disponibles.
- [ ] Tester un vrai parcours Checkout de test, la synchronisation du webhook, le portail client, une échéance impayée, un remboursement et un litige.
- [ ] Appliquer et vérifier en base la migration du schéma/RLS des annonces de services.
- [ ] Confirmer le prix, les fonctionnalités incluses et les conditions d’abonnement avant d’activer les paiements.
- [ ] Tester la génération CV IA avec une clé `OPENAI_API_KEY` valide et vérifier les limites de coût.
- [ ] Garder la candidature classique gratuite.
- [ ] Ne jamais présenter les idées Business Radar comme des opportunités rentables garanties.

## Décision de lancement

Le site peut être consulté publiquement en version bêta technique. Le compte Stripe actuellement accessible est uniquement un compte de test (`livemode=false`) : aucun paiement réel n’est prêt. Ne pas ouvrir les paiements ni annoncer une certification halal tant que les contrôles ci-dessus ne sont pas terminés.
