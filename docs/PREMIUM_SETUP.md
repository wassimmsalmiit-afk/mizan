# Activation du créateur IA et de MIZAN Premium

## Créateur de CV IA

La fonction Supabase `generate-cv` est déployée. Elle adapte le résumé, l'expérience et les compétences au poste ciblé, puis prépare une lettre de motivation. Elle doit rester fidèle au parcours fourni et ne doit jamais inventer un diplôme ou une expérience.

Secret requis dans Supabase > Edge Functions > Secrets :
- `OPENAI_API_KEY` : clé API du projet OpenAI.
- Optionnel : `OPENAI_MODEL` (par défaut `gpt-6.3-astra`).
- `APP_URL` : `https://wassimmsalmiit-afk.github.io/mizan/`.

Les appels utilisent l'API Responses avec `store:false`. Le navigateur ne reçoit jamais la clé API. La génération n'est pas encore utilisable tant que le secret OpenAI n'a pas été ajouté.

## Abonnement Premium

Le tarif prévu est de 9,99 € par mois. La base Supabase contient une table `subscriptions` en lecture personnelle uniquement. Seul le webhook Stripe peut mettre à jour l'état d'un abonnement.

Créer dans Stripe un produit « MIZAN Premium » avec un prix récurrent de 9,99 EUR / mois, puis ajouter dans Supabase > Edge Functions > Secrets :
- `STRIPE_SECRET_KEY` : clé secrète Stripe.
- `STRIPE_PRICE_ID` : identifiant du prix récurrent créé.
- `STRIPE_WEBHOOK_SECRET` : secret de signature du webhook Stripe.
- `APP_URL` : `https://wassimmsalmiit-afk.github.io/mizan/`.

Configurer dans Stripe un webhook pointant vers :
`https://hdaptjzsraxanmdzxfyy.supabase.co/functions/v1/stripe-webhook`

Événements à écouter :
- `customer.subscription.created`
- `customer.subscription.updated`
- `customer.subscription.deleted`

Ne jamais publier les clés dans GitHub ou dans le navigateur.

## Candidatures Premium

La fonction `premium-apply` vérifie côté serveur que l'abonnement est actif avant de lancer une campagne (maximum 8 offres). Pour les offres déposées directement sur MIZAN, elle génère une lettre ciblée puis enregistre la candidature dans la base.

Les offres provenant de sites partenaires sont renvoyées comme liens externes : MIZAN ne tente pas de se connecter à la place du candidat, de contourner un CAPTCHA ou d'envoyer un formulaire tiers sans intégration autorisée. Le candidat doit finaliser sa candidature sur le site de l'employeur.

## Carte

La carte utilise Leaflet et les tuiles OpenStreetMap, avec attribution visible. Les marqueurs sont placés au niveau de la commune indiquée dans l'annonce, pas à une adresse précise si celle-ci n'est pas fournie. La recherche de lieux utilise Photon / données OpenStreetMap et mémorise les résultats de géocodage dans le navigateur.
