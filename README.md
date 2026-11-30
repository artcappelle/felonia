# Félonia 1901

Jeu de grande stratégie diplomatique dans l'Europe de 1901. Sept grandes puissances, 71 provinces, 34 villes clés : négociez, signez des pactes… et trahissez.

**Jouer :** https://artcappelle.github.io/felonia/

Le jeu tourne entièrement dans le navigateur, sur ordinateur comme sur téléphone (installable comme une application). La partie est enregistrée automatiquement.

## Le jeu

- **Carte réelle de 1900** : frontières de l'époque (Autriche-Hongrie, Empire ottoman, Pologne russe, Alsace-Lorraine allemande, Suède-Norvège…), découpées en provinces de jeu.
- **Ordres simultanés** à la manière de *Diplomacy* : tenir, se déplacer, soutenir. Tous les ordres sont résolus en même temps.
- **Économie** : blé, charbon, commerce, impôts selon la population et le développement de chaque puissance, marché mondial aux prix variables.
- **Stabilité** : disette, impôts, conscription, mutineries.
- **Lois** (conscription, impôts, propagande, libre-échange) et **sciences** (engrais, chemins de fer, mitrailleuse, télégraphe…).
- **Diplomatie** : pactes de non-agression, réputation, cadeaux, propositions de l'ordinateur, et félonies.
- **Événements historiques** de 1901 à 1917 et **dilemmes** à trancher certains hivers.
- **Confirmation** avant chaque tour et chaque action importante, avec le coût et l'effet expliqués.
- **Rapport détaillé après chaque tour** : le résultat de chaque ordre et sa raison (forces comparées, soutien coupé…), le bilan de l'hiver ligne par ligne, les nouvelles d'Europe.
- **Trois niveaux de difficulté**, partie courte (1914) ou longue (1918).

Les règles complètes sont dans le jeu (menu → Règles du jeu).

## Organisation du code

```
index.html              page du jeu
css/style.css           apparence
js/data.js              puissances, provinces, sciences, lois, difficultés
js/map-data.js          géométrie de la carte (générée)
js/state.js             état de la partie et fonctions de lecture
js/engine.js            règles : résolution des ordres, hiver, actions du joueur
js/ai.js                ordres des puissances tenues par l'ordinateur
js/events.js            événements historiques, aléatoires et dilemmes
js/map.js               dessin de la carte (SVG)
js/ui.js                panneaux et écrans
js/main.js              point d'entrée, clics, sauvegarde
sw.js                   jeu hors ligne
tools/build-map.mjs     génère la carte à partir des frontières de 1900
tools/simulate.mjs      simule des parties complètes pour tester les règles
tools/bundle.mjs        construit dist/felonia.html, le jeu en un seul fichier
```

## Développer

Aucune étape de compilation n'est nécessaire pour jouer : il suffit de servir le dossier.

```bash
npm install          # outils de développement uniquement
npm start            # serveur local, puis ouvrir l'adresse affichée
npm test             # 60 parties simulées sans interface
npm run build:map    # régénérer js/map-data.js
npm run build:single # dist/felonia.html, jouable sans serveur
```

## Publication

Le site est publié par GitHub Pages depuis la branche `main`, dossier racine. Chaque push met le jeu à jour en une minute environ.

## Crédits

- Frontières de 1900 : [historical-basemaps](https://github.com/aourednik/historical-basemaps) d'Aourednik, sous licence GPL-3.0. Le fichier `js/map-data.js` en est dérivé.
- Inspiré de *Diplomacy* (Allan B. Calhamer, 1959). Félonia n'est ni affilié ni approuvé par les ayants droit de *Diplomacy*.
- Polices : Cinzel, Inter et Spectral (Google Fonts).

© 2026 Arthur Cappelle.
