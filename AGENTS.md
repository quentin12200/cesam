<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

## Branches cibles : `labo`, `beta`, `principal`

| Branche | Rôle | Base de données |
|---|---|---|
| `labo` | essais et idées | `cesam-lab` (copie, aucune donnée réelle touchée) |
| `beta` | pré-production : affiner et corriger | `cesam-beta` (copie de la vraie) |
| `principal` | production | vraie base `cesam` |

Avant de commencer un chantier, demander dans quelle branche faire le travail : `labo`, `beta` ou `principal`. Ne pas choisir à la place de l’utilisateur : sans réponse, ne pas commencer. Seule exception : la demande nomme déjà la branche.

Parcours normal : une idée part sur `labo`, une correction ou une fonction prête part sur `beta`, et la mise en production se fait par une PR `beta` → `principal` une fois la bêta validée. Si l’utilisateur choisit `principal` directement, rappeler une fois ce parcours, puis suivre son choix.

## Workflow des chantiers CESAM

Pour chaque chantier demandé :

1. Demander la branche cible (`labo`, `beta` ou `principal`), puis créer une branche dédiée à partir de cette branche cible à jour.
2. Rester strictement dans le périmètre demandé.
3. Lancer uniquement les tests ciblés nécessaires, TypeScript, le lint ciblé et `git diff --check`.
4. Si tous les contrôles réussissent et qu’il n’y a ni migration Prisma, ni changement destructif, ni conflit :
   - committer automatiquement ;
   - fusionner dans la branche cible choisie ;
   - pousser la branche cible sur GitHub ;
   - ne pas demander de validation intermédiaire.
5. Retourner seulement un résumé court indiquant :
   - la branche cible ;
   - ce qui a été fait ;
   - les tests exécutés ;
   - le hash du commit ;
   - la confirmation du push.

S’arrêter et demander confirmation uniquement si :

- la branche cible n’est pas connue ;
- une migration Prisma est nécessaire ;
- une donnée existante risque d’être supprimée ou transformée ;
- les tests échouent ;
- un conflit de fusion existe ;
- la solution nécessite de sortir nettement du périmètre demandé.

Ne jamais exécuter `prisma migrate reset`.
Ne jamais charger les données d’exemple (`/api/seed`, `prisma/seed.ts`) ailleurs que sur `labo` : elles effacent le troupeau.
Ne pas contourner le garde-fou `lib/database-guard.ts` : une préversion ne doit jamais ouvrir la base de production.
Ne jamais modifier une ancienne migration déjà déployée.
Ne pas toucher aux autres chantiers ou worktrees.
