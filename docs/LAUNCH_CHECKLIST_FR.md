# MIZAN — checklist avant ouverture publique

## Produit et données
- [ ] Configurer l'URL de redirection e-mail Supabase : `https://wassimmsalmiit-afk.github.io/mizan/` et tester confirmation, connexion et réinitialisation du mot de passe.
- [ ] Obtenir une autorisation API France Travail au nom d'une structure éligible avant toute synchronisation d'offres.
- [ ] Ajouter les identifiants France Travail uniquement dans des secrets côté serveur, jamais dans le navigateur.
- [ ] Construire une file de modération accessible uniquement aux modérateurs MIZAN, avec preuve, date et motif de chaque décision.
- [ ] Construire le parcours de vérification des employeurs et le tableau de bord de suivi des annonces déposées.
- [ ] Remplacer toutes les annonces de démonstration par des offres réelles publiées avec autorisation.
- [ ] Distinguer visuellement les informations déclarées par l'employeur, vérifiées par MIZAN et non renseignées.
- [ ] Définir une procédure de validation des employeurs et de modération des annonces.
- [ ] Tester recherche, filtres, favoris, candidatures, documents et notifications sur plusieurs comptes.
- [ ] Définir une politique de conservation et suppression des CV et candidatures.

## Inclusion et conformité
- [ ] Faire relire les formulaires, filtres et règles de modération par un juriste en droit du travail français.
- [ ] Ne demander aucune information sur la religion ou les convictions.
- [ ] Ne permettre aucun filtrage ou recrutement sur la base de la religion.
- [ ] Faire vérifier les champs et textes relatifs aux politiques vestimentaires et au hijab.
- [ ] Prévoir un canal de signalement et une procédure de réponse humaine.
- [ ] Rédiger les CGU, mentions légales et politique de confidentialité.
- [ ] Documenter les bases légales, durées de conservation, droits des personnes et sous-traitants RGPD.
- [ ] Vérifier les cookies, traceurs, analytics et consentements requis.

## Sécurité
- [ ] Activer et tester toutes les politiques Row Level Security.
- [ ] Vérifier les accès aux CV privés avec comptes candidat et recruteur distincts.
- [ ] Ne jamais exposer de clé service-role dans le front-end.
- [ ] Configurer sauvegardes, journalisation, limitation de débit et procédure de réponse aux incidents.
- [ ] Tester les cas de tentative d'accès à une candidature ou un CV d'un autre utilisateur.

## Business
- [ ] Vérifier les droits de diffusion des offres et les contrats avec les sources.
- [ ] Valider les prix et le modèle économique par entretiens utilisateurs et tests réels.
- [ ] Garder l'accès aux candidatures classiques gratuit au lancement.
- [ ] Ne pas présenter les idées Business Radar comme des opportunités rentables vérifiées.
- [ ] Faire valider les éventuels labels et promesses « halal » par une méthode indépendante et transparente avant toute utilisation.
