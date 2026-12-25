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

- [ ] Tester inscription, e-mail de confirmation, connexion, déconnexion et réinitialisation du mot de passe.
- [ ] Vérifier les URL de redirection et le domaine autorisé dans Supabase Auth.
- [ ] Confirmer que le premier compte modérateur est inscrit dans `private.mizan_moderators`.
- [ ] Vérifier que la file de modération est accessible uniquement aux modérateurs.
- [ ] Tester qu’un recruteur non approuvé ne peut ni publier ni modifier le statut d’une annonce.
- [ ] Tester les politiques RLS et les accès croisés entre deux comptes candidats et deux recruteurs.
- [ ] Tester l’accès privé, le téléchargement et la suppression des CV.
- [ ] Contrôler les sauvegardes, journaux, limitation de débit et procédure d’incident.

> La vérification SQL du 25 décembre 2026 a expiré par timeout. Les points de sécurité de la base ne sont donc pas marqués comme validés.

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

- [ ] Tester Stripe en mode test, les webhooks, l’annulation et les remboursements.
- [ ] Confirmer le prix, les fonctionnalités incluses et les conditions d’abonnement avant d’activer les paiements.
- [ ] Garder la candidature classique gratuite.
- [ ] Ne jamais présenter les idées Business Radar comme des opportunités rentables garanties.

## Décision de lancement

Le site peut être consulté publiquement en version bêta technique. Ne pas ouvrir les paiements ni annoncer une certification halal tant que les contrôles ci-dessus ne sont pas terminés.
