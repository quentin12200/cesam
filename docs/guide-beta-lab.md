# Guide : mettre en place `beta` et `labo`

## Vue d'ensemble

| | Production | Bêta (pré-production) | Lab (essais) |
|---|---|---|---|
| Branche GitHub | `principal` | `beta` | `labo` (et toutes les autres PR) |
| Adresse | adresse actuelle | `cesam-git-beta-quentin12200s-projects.vercel.app` | `cesam-git-labo-quentin12200s-projects.vercel.app` |
| Base Turso | `cesam` (la vraie) | `cesam-beta` : copie de la vraie | `cesam-lab` : copie, libre de tout casser |
| Projet Firebase | projet actuel | `cesam-test` | `cesam-test` |
| Bandeau en haut de l'écran | aucun | jaune « BÊTA » | bleu « LAB » |
| Sert à | travailler pour de vrai | affiner et corriger avant la mise en production | tester des idées |

Vérifie les deux adresses dans Vercel → *Deployments* → filtre par branche, une fois les branches créées.

La branche d'essais s'appelle `labo` et non `lab` : Git refuse `lab` tant que la branche `lab/mon-travail-accueil` (PR #406) existe.

**Garde-fou dans le code** (`lib/database-guard.ts`) : une préversion Vercel refuse d'ouvrir la base de production. La branche `beta` n'accepte que `cesam-beta`, toutes les autres préversions n'acceptent que `cesam-lab`. Si la configuration est fausse, l'app s'affiche mais rien ne se charge, et les journaux Vercel affichent `[CESAM] Base bloquée : …` avec la raison.

Ordre conseillé : 1. Turso → 2. Firebase → 3. Vercel → 4. Vérification.

---

## 1. Turso : créer les deux bases (depuis le web)

Le bouton GitHub « Turso - créer les copies beta et labo » fait tout depuis le site, sans terminal :
- il copie la vraie base `cesam` vers `cesam-beta` et `cesam-lab` ;
- il vide les abonnements aux notifications dans les deux copies ;
- il affiche les adresses à mettre dans Vercel.

Il ne supprime aucune base et n'exécute jamais de SQL sur `cesam`. Si une copie existe déjà, il ne la recrée pas.

1. **Jeton Turso** : sur app.turso.tech, menu de ton compte → *Settings* → *API Tokens* (ou *Platform API Tokens*) → crée un jeton `github-copies` et copie-le. Ce jeton donne tous les droits sur ton compte Turso : il ne sert qu'une fois.
2. **Secret GitHub** : sur github.com/quentin12200/cesam → *Settings* → *Secrets and variables* → *Actions* → *New repository secret*. Nom : `TURSO_API_TOKEN`. Valeur : le jeton.
3. **Lancer** : onglet *Actions* → « Turso - créer les copies beta et labo » → *Run workflow* → écris `COPIER` → *Run workflow*.
4. **Lire le résultat** : ouvre l'exécution. Le résumé affiche les deux lignes `DATABASE_URL pour Vercel : libsql://…`, et pour chaque copie le nombre d'animaux et `0 FcmToken, 0 PushSubscription`.
5. **Tout de suite après** :
   - supprime le secret `TURSO_API_TOKEN` dans GitHub (même page qu'à l'étape 2) ;
   - supprime le jeton `github-copies` dans Turso.

   Tant que le secret existe, toute personne ou tout agent qui peut modifier les workflows du dépôt peut s'en servir.
6. **Jetons pour Vercel** : sur app.turso.tech, ouvre la base `cesam-beta` et crée un jeton d'accès (*Create Token*, lecture et écriture). Garde-le pour l'étape 3. Fais pareil pour `cesam-lab`.

Les noms doivent être exactement `cesam-beta` et `cesam-lab` : le garde-fou les vérifie.

**Rafraîchir la bêta plus tard** : supprime `cesam-beta` dans Turso, puis relance le bouton (avec un nouveau jeton et le secret, supprimés ensuite). Recrée le jeton d'accès et mets-le à jour dans Vercel.

**Avec un terminal** (alternative) : `turso db create cesam-beta --from-db cesam`, puis `turso db shell cesam-beta 'DELETE FROM "FcmToken"; DELETE FROM "PushSubscription";'`. Même chose pour `cesam-lab`.

**Pourquoi des copies et pas une base vide :** l'historique des migrations ne permet pas de reconstruire une base vide (la table `PushSubscription` a été créée en dehors des migrations). Une copie évite ce problème.

---

## 2. Firebase : un projet de test commun à `beta` et `labo`

Tout se passe sur console.firebase.google.com. Le vrai projet n'est pas touché.

1. **Créer le projet** : *Ajouter un projet* → nom `cesam-test` → Google Analytics inutile.
2. **Connexion Google** : *Authentication* → *Commencer* → *Méthode de connexion* → *Google* → *Activer* → choisir l'adresse d'assistance → *Enregistrer*.
3. **Domaines autorisés** : *Authentication* → onglet *Paramètres* → *Domaines autorisés* → *Ajouter un domaine*, deux fois :
   - `cesam-git-beta-quentin12200s-projects.vercel.app`
   - `cesam-git-labo-quentin12200s-projects.vercel.app`
4. **Stockage des ordonnances** : *Storage* → *Commencer*.
   - Firebase demande l'offre Blaze (paiement à l'usage). À ce volume, c'est quasi gratuit ; mets une alerte de budget de quelques euros.
   - Copie les règles de sécurité depuis le vrai projet (*Storage* → *Règles*), car elles ne sont pas dans le dépôt.
5. **Configuration web** : *Paramètres du projet* (roue dentée) → *Général* → *Vos applications* → icône Web `</>` → nom `cesam-test-web` → *Enregistrer l'application*. Note les 6 valeurs affichées : `apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, `appId`.
6. **Clé serveur** : *Paramètres du projet* → *Comptes de service* → *Générer une nouvelle clé privée*. Le fichier téléchargé contient `project_id`, `client_email` et `private_key`. Ne le partage pas par message.
7. **Donner l'accès à Céline** : *Paramètres du projet* → *Utilisateurs et autorisations* → *Ajouter un membre* → son adresse Google → rôle *Propriétaire*. Uniquement sur `cesam-test`, jamais sur le vrai projet.

---

## 3. Vercel : brancher `beta` et `labo` sur leurs bases

Projet `cesam` sur vercel.com → *Settings*.

### 3.1 Protéger les valeurs de production (à faire en premier)

*Environment Variables* : ouvre chaque variable existante (*Edit*) et vérifie la case **Preview**. Si elle est cochée, décoche-la pour ne garder que *Production*. Sinon, les préversions utilisent les vraies clés.

**Ne décoche jamais Production, et ne transforme pas une variable de production en variable de test** : pour `beta` et `labo`, ajoute de nouvelles variables (*Add New*, étape 3.2). En production, `DATABASE_URL` vaut `libsql://cesam-quentin12200.aws-eu-west-1.turso.io` et `TURSO_AUTH_TOKEN` est le jeton de la base `cesam`. Sans `DATABASE_URL` en production, l'app ouvre quand même `cesam` (journal Vercel : `DATABASE_URL absente en production`).

### 3.2 Ajouter les valeurs de test

*Add New* → coche uniquement **Preview** et laisse le champ de branche vide (= toutes les préversions, donc `labo` et les PR) :

| Variable | Valeur |
|---|---|
| `DATABASE_URL` | adresse de `cesam-lab` (étape 1.5) |
| `TURSO_AUTH_TOKEN` | jeton de `cesam-lab` |
| `CESAM_SESSION_SECRET` | une nouvelle phrase aléatoire longue (40 caractères ou plus), différente de la production |
| `NEXT_PUBLIC_FIREBASE_API_KEY` | `apiKey` (étape 2.5) |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | `authDomain` |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | `projectId` (obligatoire, sinon la connexion est refusée) |
| `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` | `storageBucket` |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | `messagingSenderId` |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | `appId` |
| `FIREBASE_PROJECT_ID` | `project_id` (étape 2.6) |
| `FIREBASE_CLIENT_EMAIL` | `client_email` |
| `FIREBASE_PRIVATE_KEY` | `private_key` (tout le bloc, avec `-----BEGIN` et `-----END`) |
| `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` | une nouvelle paire : `npx web-push generate-vapid-keys` dans un terminal |
| `SEED_SECRET` | facultatif : un mot de passe pour charger le troupeau d'exemple en lab (section 5) |
| `OPENAI_API_KEY` | facultatif : une clé séparée avec un plafond mensuel ; sans elle, le scan d'ordonnances ne marche pas en test |

Ne mets **pas** `GMAIL_APP_PASSWORD` (pas d'e-mails réels depuis les tests) ni `CRON_SECRET` (les tâches planifiées ne tournent qu'en production).

Puis, **pour la branche `beta` seulement**, deux variables de plus : *Add New* → coche **Preview** → dans le champ de branche, choisis `beta` :

| Variable | Valeur |
|---|---|
| `DATABASE_URL` | adresse de `cesam-beta` |
| `TURSO_AUTH_TOKEN` | jeton de `cesam-beta` |

Ces deux valeurs remplacent celles du lab sur la branche `beta` ; tout le reste est partagé.

### 3.3 Laisser Céline ouvrir les préversions

*Deployment Protection* → *Vercel Authentication* : désactive-la pour les préversions. Sinon, il faut un compte dans ton équipe Vercel pour ouvrir `beta` et `labo`. La connexion Google de CESAM reste obligatoire, comme en production.

Laisse aussi activée l'option d'exposition des variables système Vercel (activée par défaut) : le garde-fou s'appuie sur `VERCEL_ENV`.

### 3.4 Redéployer

Les variables ne s'appliquent qu'au prochain déploiement. *Deployments* → dernier déploiement de `beta` → *⋯* → *Redeploy*. Pareil pour `labo`.

---

## 4. Vérification

1. Ouvre l'adresse bêta : un bandeau jaune « BÊTA » apparaît en haut.
2. Connecte-toi avec Google : le troupeau copié s'affiche.
3. *Paramètres* → *Les Coulisses* → *Version déployée* : « Environnement : preview ».
4. Même chose sur l'adresse lab, avec le bandeau bleu « LAB ».

Si la connexion échoue avec `auth/unauthorized-domain` : l'adresse n'est pas dans les domaines autorisés (étape 2.3) ou elle est mal recopiée.

Si l'app s'ouvre mais que rien ne se charge : Vercel → *Deployments* → le déploiement → *Logs*, cherche `[CESAM] Base bloquée`. Le message indique la variable à corriger. En production, le même message apparaît si `DATABASE_URL` pointe vers une copie (`cesam-beta`, `cesam-lab`) : les saisies n'y sont jamais enregistrées.

L'adresse Google utilisée doit faire partie de la liste `AUTHORIZED_EMAILS` de `lib/cesam-auth.ts`.

---

## 5. Facultatif : troupeau d'exemple dans le lab

Connecté au lab, ouvre `https://cesam-git-labo-quentin12200s-projects.vercel.app/api/seed?secret=<SEED_SECRET>`. Ça **efface** le troupeau de `cesam-lab` et le remplace par un instantané de 166 animaux (mai 2026).

- C'est refusé en production et en bêta (garde-fou).
- La route a été testée sur une base vide au schéma actuel, pas sur une copie remplie. Si elle échoue sur la copie, le lab reste utilisable tel quel.
- Le script `npm run db:seed` ne compile plus actuellement (erreurs de typage déjà présentes). Utilise la route.

---

## 6. Règles de travail

- **Une idée à essayer** → branche partie de `labo` → PR vers `labo`.
- **Une correction ou une fonction prête** → PR vers `beta`. Céline vérifie sur l'adresse bêta.
- **Mise en production** → une PR `beta` → `principal`, une fois la bêta validée.
- Après chaque mise en production, remettre `labo` à jour avec `principal`.
- Les contrôles GitHub (tests, construction) tournent sur les PR vers `principal`, `beta` et `labo`.
