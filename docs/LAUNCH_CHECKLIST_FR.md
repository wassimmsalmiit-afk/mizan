# MIZAN — checklist avant ouverture publique

## Déploiement et données

- [x] Site publié sur GitHub Pages : https://wassimmsalmiit-afk.github.io/mizan/
- [x] Build et déploiement Pages réussis sur le dernier commit vérifié.
- [x] Smoke test navigateur : connexion/inscription, recherche « informatique », ouverture d’une carte entière, proposition CV IA dans le parcours de candidature et redirection gratuite vers une URL HTTPS externe.
- [x] Vérifier le chemin « Préparer avec le CV IA » : un candidat non connecté est renvoyé vers la connexion, sans demander son prénom.
- [x] Test serveur de la publication de services : insertion temporaire acceptée pour un compte Premium actif et refusée pour un compte sans abonnement ; aucune donnée de test conservée.
- [x] Réparer le cron `mizan-expire-source-jobs` qui échouait sur la protection de modération ; deux annonces réellement expirées ont été fermées et l’exécution suivante a réussi.
- [x] Désactiver l’expiration arbitraire à 60 jours des offres importées : seules les dates de fin fournies par la source déclenchent maintenant la fermeture automatique.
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
- [ ] Confirmer que l’unique entrée actuellement présente dans `private.mizan_moderators` correspond bien au compte administrateur attendu ; l’identité du compte connecté n’a pas pu être vérifiée par un test de session réel.
- [ ] Vérifier que la file de modération est accessible uniquement aux modérateurs.
- [ ] Tester qu’un recruteur non approuvé ne peut ni publier ni modifier le statut d’une annonce.
- [ ] Tester les politiques RLS et les accès croisés entre deux comptes candidats et deux recruteurs.
- [ ] Tester l’accès privé, le téléchargement et la suppression des CV.
- [ ] Contrôler les sauvegardes, journaux, limitation de débit et procédure d’incident.

> Contrôle complémentaire du 30 décembre 2026 : le garde-fou de charte a été élargi pour reconnaître aussi « bancaire(s) », les plateformes et activités de trading/crypto identifiables, ainsi que les jeux d’argent (casino, poker, paris). La migration `20261230010000_expand_mizan_finance_gambling_exclusions.sql` est appliquée et suivie dans GitHub (commit `90aa2ea`). Le backfill a mis en quarantaine 38 annonces déjà actives ou en attente ; un contrôle après migration ne retrouve plus d’annonce active/en attente correspondant à ces motifs précis. Les termes génériques de description ne sont pas utilisés seuls pour rejeter une offre afin d’éviter les faux positifs (ex. cours de musique dans une annonce de soutien scolaire ou mention bancaire dans une description administrative).

> Audit technique du 28 décembre 2026 : Supabase répond de nouveau et le smoke test de connectivité passe. Les migrations `20261228164008_service_listings_rls_and_charter`, `20261228164437_deduplicate_service_listing_policies` et `20261228164535_mizan_finance_music_exclusion_guard` sont appliquées et suivies dans GitHub. Les règles RLS des annonces de services ont été durcies et les politiques permissives en doublon retirées. Un contrôle serveur rejette désormais les offres relevant de la banque/finance, de PayPal et de la musique ; aucune offre active approuvée ne correspond encore à ces termes dans les champs de contrôle, et aucune annonce dont la date de fin source est dépassée ne reste active. L’unique entrée de modération est bien associée au compte utilisé pour le test d’abonnement Stripe ; ce compte est confirmé par e-mail et son rôle modérateur est présent en base. La connexion interactive réelle avec le navigateur de l’utilisateur reste à tester.

> État du catalogue au 30 décembre 2026 : 47 291 annonces actives avec charte approuvée ; toutes disposent d’une URL source HTTPS. Parmi elles, 35 331 ont un statut source « active » et 11 960 n’ont pas de statut de disponibilité connu. Ces dernières ne doivent donc pas être présentées comme individuellement vérifiées ou encore disponibles. Le snapshot public CSP/flux ouverts du dernier déploiement contient 23 814 offres filtrées : ce chiffre est distinct du total en base. Le contrôle des 24 tâches cron actives sur les dernières 24 heures n’a relevé aucune exécution en échec ; les tâches fréquentes ont bien tourné jusqu’au 30 décembre à 00:20 UTC. Les offres ne sont pas supprimées sur la seule base de leur ancienneté : la fermeture doit dépendre d’un signal de source, pas d’une expiration arbitraire de 30 jours.

> Le cron `mizan-expire-source-jobs` utilise désormais une fonction privée autorisée à faire évoluer le statut sans contourner l’interface de modération ; son exécution planifiée a été confirmée après correction. Le déclencheur `enforce_mizan_service_listing_charter` a aussi été testé : il autorise un compte Premium actif et refuse un compte sans abonnement, sans conserver les lignes de test. Le traitement séparé qui fermait les offres importées après 60 jours, même sans expiration confirmée par la source, a été désactivé. Les annonces de services payantes restent gérées par l’état de l’abonnement. Le compte Stripe accessible est uniquement en mode test : le produit et le prix sont actifs à 9,99 €/mois, une session de test a abouti et la synchronisation Supabase est active. Aucune activation de paiements réels n’a été effectuée. Les alertes Supabase restantes sont : protection contre les mots de passe compromis désactivée et extension `pg_net` dans le schéma `public`. Ne pas déplacer `pg_net` sans adapter d’abord les tâches d’import qui l’utilisent.


> Contrainte de coût vérifiée le 30 décembre 2026 : Supabase documente la protection contre les mots de passe compromis comme disponible uniquement sur le plan Pro. Comme la règle est de ne pas augmenter les frais, cette option reste désactivée sur le projet actuel ; ne pas passer à Pro pour ce seul réglage. Le formulaire MIZAN impose déjà un minimum de 8 caractères, mais cela ne remplace pas la vérification des mots de passe compromis.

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

## Coûts d’exploitation — règle demandée le 30 décembre 2026

- [x] Ne souscrire à aucun nouveau service payant et ne déclencher aucun achat ou paiement réel sans accord explicite.
- [x] Conserver les tests Stripe en mode test uniquement ; ne pas activer les paiements réels.
- [ ] Auditer les dépendances externes de CV IA : l’appel actuel à l’API OpenAI est payant à l’usage et ne peut pas être qualifié de gratuit. Ne pas lancer de génération tant qu’un budget nul ou un fournisseur réellement gratuit n’est pas garanti.
- [ ] Évaluer une solution sans frais côté éditeur pour le CV classique (génération locale par modèle de document, sans API IA) et garder l’IA comme option uniquement si son coût est maîtrisé.

## Paiements et fonctionnalités payantes

- [x] Vérifier dans le compte Stripe de test MIZAN le produit Premium et le prix récurrent actif : 9,99 € / mois.
- [x] Vérifier une session Checkout de test payée et la synchronisation de l’abonnement actif entre Stripe et Supabase.
- [x] Vérifier la configuration active par défaut du portail client : historique des factures, mise à jour du moyen de paiement et résiliation en fin de période.
- [x] Ajouter `checkout.session.async_payment_succeeded` au webhook de test et déployer le traitement correspondant (version 14).
- [x] Déployer le webhook mis à jour et activer les événements Checkout, cycle d’abonnement, factures et alertes de risque en mode test.
- [x] Créer la configuration du portail client de test : historique des factures, mise à jour du moyen de paiement et annulation à la fin de la période.
- [x] Ajouter l’idempotence aux tentatives de création de Checkout et le bouton de gestion de l’abonnement.
- [x] Déployer `customer-portal-session` avec authentification obligatoire.
- [x] Ajouter l'accès au portail de facturation même pour les abonnements échus ou résiliés.
- [x] Vérifier le fonctionnement des secrets Stripe sans en exposer les valeurs : Checkout de test créé et payé, abonnement synchronisé en base et événements webhook livrés sans échec observé.
- [x] Parcours Checkout de test payé, synchronisation webhook confirmée, endpoint webhook activé et aucun événement en échec dans le compte test.
- [x] Configuration par défaut du portail client active : historique des factures, mise à jour du moyen de paiement et résiliation en fin de période.
- [ ] Tester la création d’une session de portail depuis une vraie session utilisateur, une échéance impayée, un remboursement et un litige.
- [x] Appliquer et vérifier en base les migrations du schéma/RLS des annonces de services, la déduplication des politiques et le filtre serveur finance/PayPal/musique.
- [ ] Confirmer le prix, les fonctionnalités incluses et les conditions d’abonnement avant d’activer les paiements.
- [ ] Vérifier la présence de `OPENAI_API_KEY` et tester une génération CV IA réelle avec un compte Premium authentifié. Le secret n’est pas lisible par les outils d’audit ; aucune invocation de `generate-cv` n’apparaît dans les journaux Edge consultés, donc la clé et la génération ne sont pas encore validées. Le code utilise `gpt-6.2-sol` et `store: false`.
- [x] Resynchroniser le fichier source GitHub `supabase/functions/generate-cv/index.ts` avec la fonction Supabase déployée (version 15) ; comparaison exacte des contenus effectuée après commit `fe8da501862419d51c446a14c78b13928e26de4b`.
- [ ] Définir et appliquer des limites d’usage IA par compte pour protéger le coût de l’abonnement Premium.
- [ ] Tester les limites de coût.
- [ ] Garder la candidature classique gratuite.
- [ ] Ne jamais présenter les idées Business Radar comme des opportunités rentables garanties.

## Décision de lancement

Le site peut être consulté publiquement en version bêta technique. Dernier déploiement vérifié : commit `35e748d966d113f9444910ce83a23731928f5930` ; build et publication GitHub Pages réussis. Le snapshot public CSP/flux ouverts reconstruit au déploiement contient 23 814 offres filtrées. Le compte Stripe actuellement accessible est uniquement un compte de test (`livemode=false`) : aucun paiement réel n’est prêt. Ne pas ouvrir les paiements ni annoncer une certification halal tant que les contrôles ci-dessus ne sont pas terminés.
