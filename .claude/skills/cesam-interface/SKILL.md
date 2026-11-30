---
name: cesam-interface
description: Ton, vocabulaire et briques visuelles de l'interface CESAM pour Samuel et Céline. À utiliser dès qu'on écrit ou modifie un écran, un texte affiché, un message ou une carte de l'app, pour rester utile au quotidien sans être angoissant.
---

# Interface CESAM

CESAM sert à un GAEC de vaches allaitantes (Blonde d'Aquitaine), surtout sur téléphone, souvent dehors, d'une main. L'app doit aider à faire, pas inquiéter.

## Ton

- Tutoiement, phrases courtes, verbes d'action : « Boucler », « Voir la liste », « Démarrer une pesée ».
- Calme : pas de « URGENT », pas de rouge d'alarme pour une tâche ordinaire. Le rouge est réservé à un vrai danger (base bloquée, erreur qui fait perdre une saisie).
- Rassurer quand il n'y a rien : « Rien qui presse aujourd'hui. Bonne journée ! », « Le reste peut attendre. »
- Dire ce qu'il faut faire, pas seulement ce qui ne va pas : « Vaches vides depuis longtemps · à revoir au prochain point reproduction » plutôt que « Vaches vides en retard ».
- Typographie française : espace insécable avant `! ? : ;` (`&nbsp;` en JSX), guillemets « », apostrophe typographique ’ dans les textes visibles.
- Dates et heures en `fr-FR` avec `timeZone: "Europe/Paris"`.

## Vocabulaire du métier

| Terme | Sens dans l'app |
|---|---|
| nutrav | numéro de travail (4 chiffres) ; `nunati` = numéro national |
| chaleur | vache observée en chaleur, à saillir ou inséminer dans les 48 h |
| saillie / IA | monte naturelle par un taureau / insémination artificielle |
| écho | échographie de gestation, 35 à 45 jours après la saillie |
| vêlage | naissance ; « terme » = date de vêlage prévue |
| génisse | jeune femelle qui n'a pas encore vêlé ; « primipare » = premier vêlage |
| bouclage | pose des boucles d'identification d'un veau |
| sevrage / tarissement | séparer le veau de sa mère / arrêter la lactation |
| capteur vélage | capteur posé sur la vache quelques jours avant le terme |

## Thème « Sapin et lin »

- Défini une seule fois dans `app/globals.css` (bloc `@theme`) : les classes `green-*` donnent le vert sapin de la marque, `gray-*` et `slate-*` des gris chauds, le fond de page est lin (`--background`).
- Accent **ocre** (`bg-ocre-500 text-ocre-900`, survol `bg-ocre-400`) réservé aux actions « Noter » (menu, lignes du tableau, micro). L'ocre ne s'emploie qu'en fond : en texte ou en icône sur blanc, le contraste est insuffisant.
- Pour la marque, utiliser les classes `green-*` (jamais un code hexadécimal en dur) : un changement de thème se fait alors dans `globals.css` seulement.
- Les couleurs d'état ne changent pas avec le thème : `emerald` gestante, `amber` à surveiller, `rose` vide, `sky` repos, `blue` santé, `red` vrai danger.
- Barre du navigateur : `viewport.themeColor` dans `app/layout.tsx` et `theme_color` dans `public/manifest.json`, à garder identiques à `green-900`.

## Organisation

- Menu principal (`components/TopNav.tsx`) : Ma journée, Troupeau, **Noter** (au centre), Santé, Plus. Sur téléphone il est fixé en bas ; `CesamShell` garde la place avec un `padding-bottom` sur `<main>`. Un nouvel élément fixé en bas doit se placer au-dessus (`bottom-20` ou plus).
- Une nouvelle page s'ajoute dans « Plus » (`PLUS_GROUPS`), dans le bon thème. Une nouvelle saisie rapide s'ajoute dans « Noter » (`NOTER_ACTIONS`).
- Accueil « Ma journée » (`app/page.tsx`) : Aujourd'hui (échéance immédiate) → Cette semaine (à prévoir) → À suivre, sans urgence (replié) → Le troupeau en bref. Mettre chaque nouvelle carte dans le bon horizon et mettre à jour `nbAujourdhui` / `nbSemaine`.

## Briques à réutiliser

- `JourneeSection` et `JourneeCarte` (`app/components/JourneeBlocs.tsx`) : section avec message rassurant si vide ; carte avec icône, titre, nombre, détail et un seul geste. Tons : `attention` (ambre), `doux` (bleu ciel), `info` (vert).
- `ACTION_VISUALS` (`components/action-visuals.tsx`) : couleurs et icônes de chaleur, saillie/IA, événement, traitement, vêlage.
- `useActionRapide()` (`app/components/AccueilQuickActions.tsx`) : choisir des animaux puis ouvrir le bon formulaire.
- Les panneaux et fenêtres qui partent d'un élément de l'en-tête passent par `createPortal(…, document.body)`, sinon ils restent sous le contenu de la page.

## Accessibilité et confort

- Cibles tactiles d'au moins 44 px (`min-h-11`), marges de 16 px sur téléphone, aucun défilement horizontal.
- Fenêtres : `role="dialog"`, `aria-modal`, titre relié, fermeture par Échap et par un bouton « Fermer ».
- Toute animation se coupe sous `@media (prefers-reduced-motion: reduce)`.
- `print:hidden` sur la navigation et les éléments flottants.
