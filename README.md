# Madina — مدينة

Un jeu 3D en monde ouvert, dans le navigateur, pour apprendre **l'arabe littéral (fusha / MSA)** ou **la darija algérienne** (référence algéroise) en vivant dans un quartier imaginaire d'Alger : casbah blanche, balcons en fer forgé, arcades, marché couvert, cafés, front de mer. On y parle **à voix haute** aux habitants pour acheter son pain, marchander des tomates, prendre un taxi collectif, s'inscrire à l'école…

Règle artistique absolue : **personne n'a de visage**. Humains, enfants, chats, chiens, pigeons et l'âne ont une tête lisse ; leur seul trait est une paire de **lunettes** (rondes, aviateur, papillon, sport, cœur…). Leurs émotions passent par le corps, la voix, une bulle-symbole et la **teinte des verres** (qui pulse au rythme de la voix).

Tout est original : ville, personnages, noms, lieux et sons. Aucune musique : uniquement l'ambiance de la ville, les voix et les effets.

---

## Démarrage rapide

Prérequis : Node.js 20 ou plus, un navigateur récent (Chrome/Edge recommandés pour la reconnaissance vocale).

```bash
npm install
```

```bash
npm run dev
```

Ouvre http://localhost:5173. `npm run dev` lance le jeu (Vite) **et** le petit backend (port 8787). Le jeu fonctionne **entièrement sans clé** : les PNJ utilisent alors leur cerveau scripté hors-ligne, la voix du navigateur et la reconnaissance vocale Web Speech (ou le clavier).

Autres commandes :

| Commande | Rôle |
|---|---|
| `npm run build` | vérification TypeScript stricte + build de production dans `dist/` |
| `npm run preview` | sert `dist/` + le backend |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run test:content` | valide toutes les données (schémas Zod + références croisées + couverture des deux packs de langue) |

### Jouer sur téléphone (navigateur web)

Le jeu se joue au doigt dans Safari (iPhone/iPad) et Chrome (Android), à l'horizontale de préférence (la verticale marche aussi). Pour l'ouvrir depuis le téléphone sur le même Wi-Fi :

```bash
npm run dev -- --host
```

puis ouvre l'adresse « Network » affichée par Vite (ex. `http://192.168.1.20:5173`). Le **micro** du navigateur exige une page **https** (ou `localhost`) : en http, le jeu reste jouable au clavier tactile et avec les suggestions. Pour le micro, sers le build de production derrière https (n'importe quel hébergeur statique + le backend), ou un tunnel https vers ton poste. Sur iPhone, « Partager → Sur l'écran d'accueil » lance le jeu en plein écran ; sur Android, le bouton ⛶ passe en plein écran et verrouille l'écran à l'horizontale.

Sur téléphone, la qualité graphique démarre en « Basse » (ou « Moyenne » sur les appareils récents) et descend toute seule si les images par seconde chutent.

### Clés API (toutes facultatives)

Copie `.env.example` en `.env` (le fichier `.env` n'est jamais commité). **Aucune clé n'est jamais envoyée au navigateur** : seul `server/index.ts` les lit.

**PNJ improvisés avec Claude** — le plus simple en local :

```bash
ant auth login   # or set ANTHROPIC_API_KEY
```

Après `ant auth login` (connexion par navigateur à la Console Claude, aucune clé à copier), mets `MADINA_LLM=on` dans `.env`. Sinon, renseigne `ANTHROPIC_API_KEY` avec une clé de la Console. Le modèle par défaut est `claude-opus-5-5` (`CLAUDE_MODEL` pour en changer).
Si tu lances ces commandes depuis Claude Code et qu'il t'avertit que sa propre connexion `/login` expire ou a expiré, refais `/login` d'abord : sinon Claude Code peut basculer sur cette connexion Console sans te le demander (la conversation serait alors facturée à l'organisation Console).

Le backend active les **replis automatiques côté serveur** (`fallbacks: "default"`) : si le modèle principal décline une requête, l'API la rejoue sur un modèle de repli ; en cas de refus final, d'erreur ou de délai > 15 s, le jeu reprend la réplique scriptée — la conversation n'est jamais bloquée.

**Voix des PNJ** : `AZURE_SPEECH_KEY` + `AZURE_SPEECH_REGION` (voix neurales `ar-DZ-AminaNeural` / `ar-DZ-IsmaelNeural` pour la darija, `ar-SA-*` pour le MSA ; chaque PNJ a sa voix et sa hauteur) — ou `ELEVENLABS_API_KEY`. Sans clé : voix arabe du navigateur, sinon sous-titres seuls.

**Reconnaissance vocale** : `WHISPER_API_KEY` (API compatible `/v1/audio/transcriptions`, avec un prompt de vocabulaire darija) — nettement meilleure sur la darija. Sans clé : Web Speech API du navigateur (`ar-DZ`, puis `ar-MA`, `ar-TN`, `ar`).

`GET /api/health` indique ce qui est actif ; l'écran Téléphone → Réglages aussi.

### Son « appel à la prière »

Désactivé par défaut, et **aucun enregistrement n'est fourni**. Pour l'activer, dépose un fichier dont tu possèdes les droits dans `public/audio/adhan.mp3`, puis coche l'option dans Téléphone → Réglages : il est joué très bas, filtré et lointain, aux heures approximatives.

---

## Comment on joue

| Action | Clavier / souris | Manette | Mobile |
|---|---|---|---|
| Se déplacer | ZQSD **ou** WASD, flèches (Maj = courir) | stick gauche (L3 = courir) | joystick (apparaît sous le pouce gauche ; poussé à fond = courir) |
| Caméra | souris (clic dans le jeu), molette = zoom | stick droit | glisser à droite, pincer = zoom |
| Parler / entrer / sortir | E | X | gros bouton doré « 👆 Parler à… » |
| Micro (push-to-talk) | maintenir Espace ou V | A | maintenir 🎙 |
| Aide (phrase modèle) | H | B | bouton 💡 |
| Carte · Journal · Sac · Téléphone | M · J · Tab · P | Select · Y · RB · LB | 🗺 · 🎯 · 🎒 · 📱 |
| Réviser (cartes, quiz, dictée, grammaire, comparateur, progrès…) | R | — | 🃏 |
| Loupe (lire les panneaux) · Photo | L · F2 | — | 🔍 · — |
| Menu / quitter un dialogue | Échap | Start | Quitter ✕ |

**Pipeline vocal** : on maintient le micro → forme d'onde en direct → transcription → analyse d'intention → **score de prononciation mot par mot** (vert = bien, orange = presque, barré = manquant) → réplique du PNJ (voix + gestes + lunettes synchronisés sur l'amplitude) → retour pédagogique (erreurs en français, correction, mot à retenir). Après deux incompréhensions, le PNJ **simplifie** et propose la phrase exacte. Boutons **Aide / Répéter / Lentement** toujours visibles. Pas de micro ? On écrit en **arabe ou en arabizi** (`salam, ana ismi Sami`) — un peu moins d'XP, jamais de blocage. Un clic sur une suggestion la prend comme modèle, un double-clic (ou un second toucher sur mobile) l'envoie.

**Affichage** : arabe / translittération / traduction, avec trois niveaux (complet, partiel, immersion), harakat (voyelles) activées par défaut — en darija, elles sont ajoutées automatiquement d'après la prononciation (translittération) —, **mots surlignés cliquables** dans les répliques (bleu = nouveau mot, doré = déjà dans le carnet ; un clic/toucher ouvre la traduction, l'écoute et « Ajouter au carnet » ; les expressions de plusieurs mots sont reconnues d'un bloc), taille de texte, mode daltonien.

**Progression** : XP, niveaux, compétences (écoute, expression, vocabulaire, prononciation), niveau CECRL (A1 → B2), combos, série de jours, badges, argent (dinars), faim/énergie, amitié avec chaque PNJ. **Carnet de vocabulaire** avec répétition espacée (boîtes de Leitner).

**Réviser (R ou 🃏)** — des séances de 2 minutes :
- **Révision du matin** : chaque nouveau jour de jeu, un rappel propose les mots à revoir + quelques nouveaux mots utiles en ville, en alternant cartes et quiz ; bonus d'XP une fois par jour, badge après 5 jours. Une pastille « 🃏 N à réviser » reste visible tant qu'il y a des mots à revoir.
- **Cartes-mémoire** : écouter (normal ou lentement), retourner, puis noter « 😵 Oublié / 🤔 Hésité / ✅ Je savais » ; l'intervalle avant le retour de la carte s'adapte à la note.
- **Quiz audio** : entendre un mot (ou le lire) et choisir sa traduction parmi 4, ou l'inverse (français → arabe). Les mots faibles sortent plus souvent ; les erreurs les remettent en boîte 1.
- **Dictée** : le jeu prononce un mot du carnet ou une phrase (normal ou lentement), on l'écrit en arabe ou en arabizi, et la correction s'affiche mot par mot (vert = juste, orange = presque, rouge = manquant). Indice « le sens » au besoin.
- **Répétition orale** : une phrase du quartier (avec sa situation), on l'écoute, on maintient le micro (ou Espace) et on la répète ; score de prononciation et mots colorés, « Réessayer » à volonté. Sur téléphone, le micro exige une page https.
- **Phrase du jour** : chaque matin de jeu, un voisin envoie une expression utile par SMS (téléphone) ; elle s'affiche aussi en tête de la révision du jour, avec « M'entraîner à la dire ». La placer dans une vraie conversation le jour même rapporte +25 XP.
- **Alphabet interactif** : les 28 lettres (+ ة ء ى لا, et ڨ ڤ en darija), leur nom prononcé, le son expliqué en français, la translittération et l'arabizi (3, 7, 9…), les 4 formes selon la position, un mot d'exemple vocalisé ; les voyelles courtes (fatha, kasra, damma, sukun, shadda, tanwin), les voyelles longues, et un **quiz des lettres** (voir → son, entendre → lettre).
- **Fiches de grammaire** (📘) : 9 fiches courtes — pronoms, présent, « être », « avoir », négation, possessifs, questions, nombres, article — avec un tableau à écouter case par case, des astuces en français, des exemples tirés des conversations de la ville, puis un petit test « complète la phrase ». Tout juste = fiche validée (+20 XP la première fois).
- **Comparateur darija ↔ arabe standard** (⚖️ Comparer) : les 11 grandes différences expliquées en français (mots interrogatifs, négation ma…ch, kayen/makach, rani, conjugaison n-/a-, futur, sons qui glissent, ta3, emprunts au français, fins de mots), puis plus de 200 mots, phrases et formes de grammaire côte à côte — chaque variété écoutable avec sa propre voix, mots communs surlignés, verdict « pareil / proche / différent », recherche en français, arabizi ou arabe. Un quiz : retrouver l'équivalent dans l'autre variété, ou reconnaître si une phrase est en darija ou en standard. En conversation, la bulle d'un mot indique aussi comment on le dit dans l'autre variété.
- **Réécouter une conversation** (Journal → 🎧 Conversations) : les 50 dernières conversations, avec qui, quand, combien de répliques comprises et ton score de prononciation. Réécoute toute la conversation (chaque personnage avec sa voix, la réplique en cours surlignée) ou réplique par réplique, en vitesse normale ou lente ; ta propre voix est gardée en mémoire tant que le jeu reste ouvert (jamais envoyée ni enregistrée). Mode écoute (texte caché, « Voir » pour vérifier), traduction affichable, et une **phrase modèle** quand ta réplique était écrite, mal comprise ou mal prononcée. **Rejouer mon rôle** : les habitants redisent leurs répliques et, à chaque fois que c'est ton tour, tu redis la tienne au micro (avec « Souffle-moi » et « Voir la phrase » si besoin), notée mot par mot.
- **Export du carnet** (téléphone → 📒 Carnet → 📤 Exporter) : mon carnet, seulement les mots à revoir, ou tous les mots du jeu, avec en option l'équivalent dans l'autre variété. **Fiche PDF** à imprimer (classée par thème, mémoire de chaque mot, version d'entraînement avec le français en blanc), **Anki** (fichier texte avec en-têtes : paquet « Madina », recto arabe vocalisé + lecture, verso français + note, étiquettes thème / niveau / boîte), **tableur CSV** (Excel, LibreOffice, Google Sheets). Tout est généré dans le navigateur ; sur téléphone, les fichiers passent par la feuille de partage.
- **Tableau de progrès** (📈, aussi dans l'onglet Progrès du téléphone) : mots appris et acquis, série de jours, minutes de parole, avancée vers le niveau CECRL suivant, XP des 14 derniers jours (survol ou toucher d'une barre pour le détail, tableau des chiffres), mémoire des mots par boîte, taux de réussite par exercice, compétences, vocabulaire par thème et badges, avec un conseil sur quoi travailler ensuite.

Le **marchandage** est un mini-jeu de dialogue (une seule baisse par article, −20 % max, validée par le moteur).

### Contenu

- **12 lieux** dont 10 intérieurs : immeuble, boulangerie, hanout, café, marché couvert, station taxis/bus, école de langue, pharmacie, poste & banque, garage, gargote, jardin & front de mer.
- **16 PNJ** avec fiche complète dans les deux langues : Khalti Fatiha, Ammi Salah, Rachid, El Hadj Moussa, Yacine, Nadia, Ammi Tahar, Kader, Djamel, Ustadha Amina, Meriem, Docteur Lamine, Madame Zohra, Mourad, Ammi Lakhdar, Sofiane. Chacun a un emploi du temps (il rentre chez lui la nuit, va au café, au parc…), une personnalité, des gags, un domaine strict : hors-sujet, il **redirige en restant dans son rôle** (« Pour un médicament, va voir Docteur Lamine, à la pharmacie du port ! ») et le GPS se pose sur le bon lieu.
- **11 quêtes** : « Le premier matin » (5 étapes), le marché de Nadia, la puce téléphonique, l'inscription à l'école, le mal de tête, la chatte Mimi disparue, le taxi pour le front de mer, la voiture en panne, l'ouverture d'un compte, une quotidienne (le pain avant 9 h) et un défi « commande sans aide ».
- Foule de passants (feux piétons respectés, groupes qui discutent — bribes sous-titrées —, passants qui t'interpellent), trafic (voitures, taxis jaunes, bus, scooters, camionnettes) avec feux tricolores, klaxons et freinage ; taxis et bus empruntables.
- Commerces au rez-de-chaussée (primeur, herboriste, tapis, poterie, vêtements, taxiphone, barbier, pâtisserie, librairie, quincaillerie) avec enseignes bilingues lisibles à la loupe, étals et commerçants sur le pas de la porte.
- Marchands ambulants (thé à la menthe, jus, garantita, oranges, msemen, menthe, kiosque à recharges, ballons) : ils crient leur marchandise et on peut **acheter** en parlant (commander puis payer : l'objet rejoint le sac, les dinars sont débités).
- Vent : brise et rafales qui font onduler arbres, palmiers, linge, drapeaux et ballons, soulèvent feuilles et poussière, couchent la fumée des braseros ; mouettes au-dessus du port, pigeons qui s'envolent à ton approche.
- Panneaux, enseignes et menus en langue cible, lisibles à la loupe (+ XP la première fois).

---

## Architecture

```
src/
  core/        Engine (renderer, boucle, qualité adaptative), Physics (Rapier), PostFX, Input, EventBus typé
  state/       store Zustand (état unique sérialisable) + progression (XP, SRS, badges, inventaire)
  save/        SaveManager (interface StorageAdapter : localStorage aujourd'hui, Supabase demain)
  data/        schémas Zod + données moteur sans texte en langue cible : PNJ, lieux, objets, quêtes
  language/    packs de langue : ar-dz/ et ar-msa/ (vocabulaire, répliques, nombres, heures, motifs d'intention…)
  world/       ville procédurale (CityLayout, CityBuilder, Props, Interiors), DayNight, Sea, Particles, Chunks, Gps
  entities/    CharacterBuilder (personnages sans visage + animations), Player, caméra 3e personne, Npc, Animals, véhicules
  ai/          Traffic, Crowd, LlmClient, PromptBuilder (partagé avec le serveur)
  dialogue/    IntentMatcher, ScriptedBrain (hors-ligne), ResponseValidator, DialogueManager
  speech/      Recorder, Stt (Whisper / Web Speech), Tts (serveur / navigateur), Pronunciation
  quests/      QuestEngine (piloté par événements)
  audio/       AudioManager (bus, ducking), Music (générative, modes hijaz/bayati/nahawand), Sfx, Ambience
  ui/          HUD, minimap, carte, dialogue, journal, sac, téléphone, écran titre + créateur, loupe, tutoriel, tactile
  main.ts      câblage de tous les systèmes
server/        Express : /api/health, /api/npc (Claude), /api/tts, /api/stt — seul détenteur des clés
scripts/       validate-content.ts
```

**Flux d'un dialogue** : `DialogueManager` reçoit le texte (STT ou clavier) → `IntentMatcher` → `ScriptedBrain` produit toujours une réponse au **même format** que le LLM (`NpcReply`) → si le serveur IA est disponible, `/api/npc` est appelé avec un **contexte validé par Zod** (le serveur reconstruit lui-même le prompt système à partir de l'id du PNJ : le client n'envoie jamais d'instructions) → `ResponseValidator` filtre les `game_actions` (actions autorisées pour ce PNJ, prix recalculés depuis la fiche, argent suffisant, lieux existants, marchandage borné) → le moteur applique. **Le LLM ne décide jamais de la progression** : c'est le `QuestEngine` qui écoute les événements (`dialogue:intent`, `item:bought`, `location:enter`, `ride`…).

Sortie structurée exigée du modèle : `npc_reply_target`, `npc_reply_translit` (arabizi pour la darija), `npc_reply_fr`, `emotion`, `player_understood`, `comprehension_score`, `detected_intent`, `game_actions`, `language_feedback {errors, correction, word_to_remember}`, `suggested_replies` — via `output_config.format` + `betaZodOutputFormat`, puis revalidée par Zod côté serveur et côté client.

### Choix techniques (et pourquoi)

- **Three.js « vanilla » + DOM pour l'UI** plutôt que React/R3F : boucle de jeu explicite, aucun coût de réconciliation par frame, UI en HTML/CSS (texte arabe, RTL et polices parfaitement rendus par le navigateur).
- **Ombres : une seule lumière directionnelle dont la caméra d'ombre suit le joueur avec accrochage au texel**, au lieu de CSM : la ville est dense mais vue de près en 3e personne ; une cascade unique bien cadrée donne des ombres nettes autour du joueur pour une fraction du coût (une passe d'ombre au lieu de 3), sans les coutures entre cascades. Taille de la carte d'ombre selon la qualité (1024 → 4096).
- **Ville procédurale par lots fusionnés** (une géométrie par matériau et par bloc = un « chunk »), `InstancedMesh` pour les props (palmiers, lampadaires, bancs…), visibilité par chunk selon la distance, intérieurs placés hors carte et affichés seuls. Fenêtres éclairées la nuit par un uniforme partagé dans le shader des façades.
- **Personnages procéduraux** (squelette d'`Object3D`, clips d'animation partagés par tous via `AnimationMixer` et fondus enchaînés) : variété infinie sans assets, et la règle « sans visage » est garantie par construction.
- **WebAudio natif au lieu de Howler** : il faut des analyseurs (amplitude de la voix → lunettes et gestes, forme d'onde du micro), du son spatialisé, du ducking et de la synthèse procédurale (effets, ambiance) — Howler n'apporte rien ici et masquerait ces nœuds.
- **MSA** : les PNJ s'adressent au joueur au **masculin générique** (choix pédagogique standard des manuels A1) ; la darija utilise les formes de la rue.
- **Qualité** : préréglages Bas / Moyen / Ultra + détection automatique du GPU, puis **adaptation dynamique** (descente d'un cran si < 42 FPS de façon durable). Post-traitement fusionné en une passe (bloom, étalonnage chaud, vignette, SMAA ; profondeur de champ sur le PNJ en dialogue en Ultra).

---

## Guides d'extension

### Ajouter une langue

1. Crée `src/language/<id>/` avec un `index.ts` qui exporte un objet `LanguagePack` (voir `src/language/types.ts`) : vocabulaire, objets, lieux, `number()`, `time()`, `price()`, motifs d'intention et d'objets, répliques génériques, aides, **répliques de chaque PNJ**, répliques de quêtes, messages du téléphone, interpellations, bribes, panneaux, notes culturelles. Inspire-toi de `ar-dz/` et `ar-msa/`.
2. Ajoute-le à `PACKS` dans `src/language/registry.ts`.
3. `npm run test:content` liste tout ce qui manque.

Aucun code moteur ne contient de texte en langue cible : rien d'autre à toucher.

### Ajouter un PNJ

1. Ajoute sa fiche dans `src/data/npcs.ts` : apparence (lunettes obligatoires !), voix, lieu (`locationId`), position et orientation dans la pièce, emploi du temps, domaine (`topics`, `intents`), inventaire et prix, actions autorisées, `canHaggle`, registre, gags.
2. Ajoute ses répliques (`greet`, `greetAgain`, `howAreYou`, `smalltalk`, `offDomain`, `farewell`, et éventuellement `special`, `callout`) dans **chaque** pack, clé = id du PNJ.
3. `npm run test:content`.

### Ajouter un lieu

1. Ajoute-le dans `src/data/locations.ts` : `block` (bloc de la grille 4×4), `side` (`south`/`north`/`east`/`west`/`center`), `offset`, `size`, `color`, `theme`, horaires, sujets. Le placement, la façade, la porte et la collision sont calculés automatiquement.
2. Pour un intérieur, ajoute l'aménagement de son `theme` dans `src/world/Interiors.ts` (comptoirs, étagères, points de vapeur, panneaux).
3. Ajoute son nom dans chaque pack (`locations`).

### Ajouter une quête

1. Ajoute-la dans `src/data/quests.ts` : type (`main`, `side`, `daily`, `challenge`), donneur, prérequis, étapes avec un `completion` déclaratif (`intent`, `talk`, `buy`, `deliver`, `location`, `find`, `ride`, `haggle`), un `waypoint` (id de PNJ, de lieu ou `mimi`), les intentions à pratiquer, une éventuelle `successLine`, et les récompenses.
2. Ajoute dans chaque pack les répliques `<quête>.<successLine>`, `<quête>.offer` (si le PNJ prend l'initiative) et `<quête>.<étape>.help` (phrase d'aide).
3. Optionnel : un message de téléphone au démarrage (`PHONE_ON_START` dans `src/quests/QuestEngine.ts`).

### Brancher Supabase pour la sauvegarde

Implémente l'interface `StorageAdapter` (`load`, `save`, `remove`) de `src/save/SaveManager.ts` avec le client Supabase, puis passe-la au constructeur de `SaveManager`. L'état sauvegardé est un unique JSON versionné.

---

## Sécurité et vie privée

- Les clés vivent uniquement dans `.env`, lues par le serveur ; elles ne sont ni renvoyées au client ni présentes dans le bundle.
- `/api/*` : validation Zod de toutes les entrées, taille de corps limitée, limitation de débit par IP (`RATE_LIMIT_PER_MIN`), CORS configurable (`CORS_ORIGIN`).
- Le micro n'est ouvert que pendant l'appui sur le bouton ; l'audio part vers `/api/stt` uniquement si Whisper est configuré.
- Sauvegarde locale (localStorage) ; aucun suivi, aucune donnée envoyée ailleurs.
