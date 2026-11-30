---
name: cesam-apercu
description: Voir l'app CESAM en vrai, connecté, avec des animaux inventés, sans aucune vraie base. À utiliser pour vérifier un changement d'interface (accueil, menu, une page), prendre des captures téléphone et ordinateur, ou simuler la préversion LAB. Ne touche jamais Turso.
---

# Aperçu local de CESAM

Pour voir une page connectée, l'app a besoin d'une base et d'une session Google. Cette skill remplace les deux par des éléments jetables :

- une base SQLite créée à partir de `prisma/schema.prisma` (`prisma db push`), remplie d'animaux inventés ;
- un cookie de session signé avec un secret local, qui ne vaut rien ailleurs.

**Pourquoi pas `prisma migrate` ni `/api/seed` :** l'historique des migrations ne reconstruit pas une base vide, et le seed efface le troupeau. Ne jamais les utiliser pour un aperçu.

## Étapes

Choisir un dossier jetable hors du dépôt (en session cloud, le dossier scratchpad), noté `$APERCU` :

1. Dépendances : `npm ci` si `node_modules` manque.
2. Base jetable :
   ```bash
   node .claude/skills/cesam-apercu/scripts/preparer-base.cjs "$APERCU"
   ```
3. Serveur, en tâche de fond (il refuse de démarrer si un fichier `.env` est présent) :
   ```bash
   node .claude/skills/cesam-apercu/scripts/lancer.cjs "$APERCU" 3124
   ```
4. Captures téléphone (390 px) et ordinateur (1280 px), une fois `http://127.0.0.1:3124/login` prêt :
   ```bash
   node .claude/skills/cesam-apercu/scripts/captures.cjs "$APERCU/captures" 3124 / /troupeau
   ```
   Les chemins des images s'affichent ; les regarder avec Read. Le script échoue si la page lève une erreur JavaScript.
5. Arrêter le serveur à la fin.

## Simuler la préversion LAB

`lancer.cjs "$APERCU" 3125 --lab` ajoute `VERCEL_ENV=preview` et `VERCEL_GIT_COMMIT_REF=labo` : le bandeau bleu LAB et le message de bienvenue de Céline apparaissent. Dans ce mode, le garde-fou `lib/database-guard.ts` bloque la base : seules les pages sans données (comme `/login`) s'affichent bien. C'est voulu, ne pas contourner le garde-fou.

## À savoir

- Les captures pleine page montrent la barre de menu du bas au milieu de l'image : c'est un effet de la capture, elle est bien fixée en bas à l'écran.
- Le rond « N » en bas à gauche est l'indicateur de Next en mode développement, absent en production.
- Pour tester un parcours (bouton « Noter », panneau « Plus »), écrire un petit script Playwright sur le modèle de `captures.cjs` : même cookie, mêmes `addInitScript`.
- Les données inventées couvrent chaque bloc de « Ma journée » : chaleurs, vêlages proches, santé, veau à boucler, échos, capteurs, génisses, vache vide, note terrain. Adapter `preparer-base.cjs` si une nouvelle carte a besoin d'un cas.
