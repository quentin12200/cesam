---
name: cesam-chantier
description: Commandes exactes pour mener un chantier CESAM de bout en bout (branche, contrôles, test à ajouter à la CI, commit, fusion, envoi, résumé). À utiliser au début et à la fin de chaque chantier, en complément des règles d'AGENTS.md.
---

# Mener un chantier CESAM

Les règles sont dans `AGENTS.md` (branche cible demandée, arrêts obligatoires, interdits). Cette fiche donne le *comment*.

## 1. Branche

```bash
git fetch origin <cible>
git checkout -B <cible> origin/<cible>
git checkout -b <nom-court>-<cible>
```

Pas de branche `labo/xxx` ni `lab/xxx` : Git refuse une branche `labo/…` à côté de `labo`. Écrire plutôt `menu-journee-labo`.

## 2. Repérer les tests qui lisent le code source

Beaucoup de tests CESAM lisent les fichiers et vérifient des morceaux de code par expression régulière. Avant de réorganiser une page ou un composant :

```bash
grep -rln "app/page.tsx" tests lib   # remplacer par le fichier touché
```

Puis lancer ces tests **avant** de modifier, pour noter ceux qui échouent déjà (la référence). Au 30 novembre 2026 sur `labo`, ces tests échouaient déjà, sans lien avec un chantier en cours :
- `tests/echo-field-session-ui.test.mjs` : « les précisions et suites terrain sont enregistrées avec le batch » ;
- `tests/gestation-list-display.test.mjs` : trois tests sur le badge « Gestante » ;
- `tests/weaning-dry-off.test.mjs` : « l'accueil affiche clairement l'âge du veau et l'état reproductif… » ;
- `tests/quick-search-ui.test.mjs` : lit encore `app/layout.tsx` et demande un serveur sur le port 3107.

Un chantier ne doit pas ajouter d'échec par rapport à la référence. Ne pas corriger les anciens échecs sans qu'on le demande.

## 3. Contrôles

```bash
npx prisma generate                          # avant tsc, sinon fausses erreurs sur @prisma/client
npx tsc --noEmit
ESLINT_USE_FLAT_CONFIG=false npx eslint <fichiers touchés>
node --test tests/<fichier>.test.mjs
node --test --experimental-strip-types lib/<fichier>.test.ts
git diff --check
```

- Lancer `tsc` seulement une fois `prisma generate` terminé, pas en même temps.
- `eslint` sans `ESLINT_USE_FLAT_CONFIG=false` ne trouve pas la configuration du dépôt.
- Pour un changement visible, vérifier aussi à l'écran avec la skill `cesam-apercu`.

## 4. Nouveau test

Écrire `tests/<sujet>.test.mjs` dans le style du dépôt (`node:test`, lecture des sources), puis l'ajouter à `.github/workflows/verify-pr.yml` à côté des tests voisins :

```yaml
      - run: node --test tests/<sujet>.test.mjs
```

Un test doit viser ce qui compte pour l'utilisateur (texte affiché, comportement), pas des noms de variables.

## 5. Commit, fusion, envoi

Seulement si tout passe, sans migration Prisma, sans changement destructif ni conflit :

```bash
git add <fichiers>
git commit   # titre en français « LAB : … », corps en puces, lignes d'attribution demandées par la session
git checkout <cible> && git fetch origin <cible> && git merge --ff-only origin/<cible>
git merge --no-edit <nom-court>-<cible>
git push -u origin <cible>   # en cas d'erreur réseau : réessayer jusqu'à 4 fois, 2 s, 4 s, 8 s, 16 s
```

## 6. Résumé final (court)

Branche cible · ce qui a été fait · tests lancés (et échecs déjà présents avant) · hash du commit · confirmation de l'envoi.
