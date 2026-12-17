/**
 * Point d'entrée : chargement, construction du monde, écran titre, boucle de jeu
 * et câblage de tous les systèmes (monde ↔ IA ↔ dialogue ↔ quêtes ↔ UI ↔ audio).
 * Chaque système reste autonome ; main.ts ne fait que les relier.
 */
import '@fontsource/cairo/400.css';
import '@fontsource/cairo/700.css';
import '@fontsource/cairo/800.css';
import '@fontsource/noto-naskh-arabic/400.css';
import '@fontsource/noto-naskh-arabic/700.css';
import './ui/ui.css';

import * as THREE from 'three';
import { Engine } from './core/Engine';
import { physics } from './core/Physics';
import { bus } from './core/EventBus';
import { getState, setState, store, gameHour, gameDay, defaultSettings } from './state/store';
import { touchStreak, deliverPhraseOfDay, checkPhraseReuse, trackActivity } from './state/progression';
import { saveManager } from './save/SaveManager';
import { getPack } from './language/registry';
import { MAT } from './world/Materials';
import { CityBuilder } from './world/CityBuilder';
import { Interiors, type Room } from './world/Interiors';
import { DayNight } from './world/DayNight';
import { Sea } from './world/Sea';
import { Particles } from './world/Particles';
import { Chunks } from './world/Chunks';
import { Gps } from './world/Gps';
import { PLACEMENT_BY_ID } from './world/CityLayout';
import { rng } from './world/GeoUtils';
import { LOCATION_BY_ID } from './data/locations';
import { QUEST_BY_ID } from './data/quests';
import { Player } from './entities/Player';
import { ThirdPersonCamera } from './entities/ThirdPersonCamera';
import { NpcManager, type Npc } from './entities/Npc';
import { Animals } from './entities/Animals';
import { randomAppearance } from './entities/CharacterBuilder';
import { Traffic } from './ai/Traffic';
import { Crowd, type Talker } from './ai/Crowd';
import type { SocialScene } from './language/types';
import { llm } from './ai/LlmClient';
import { DialogueManager } from './dialogue/DialogueManager';
import { quests } from './quests/QuestEngine';
import { audio } from './audio/AudioManager';
import { initSfx } from './audio/Sfx';
import { Ambience } from './audio/Ambience';
import { h } from './ui/dom';
import { Hud } from './ui/Hud';
import { Minimap } from './ui/Minimap';
import { DialoguePanel } from './ui/DialoguePanel';
import { MapScreen } from './ui/MapScreen';
import { Journal } from './ui/Journal';
import { Inventory } from './ui/Inventory';
import { Phone } from './ui/Phone';
import { TitleScreen, applyProfile } from './ui/TitleScreen';
import { Loupe } from './ui/Loupe';
import { Tutorial } from './ui/Tutorial';
import { TouchControls, isTouchDevice } from './ui/TouchControls';
import { Study } from './ui/Study';
import { Vendors, type Vendor } from './ai/Vendors';
import { Birds } from './world/Birds';
import { updateWind } from './world/Wind';

const app = document.getElementById('app')!;
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

async function boot(): Promise<void> {
  // ------------------------------------------------------------------ chargement
  const loadingText = h('div', {}, 'Construction de la ville…');
  const loading = h('div', { class: 'loading' }, h('div', { class: 'logo' }, 'Madina', h('span', { class: 'ar' }, 'مدينة')), loadingText, h('div', { class: 'bar' }, h('i')));
  app.append(loading);
  const step = async (label: string) => { loadingText.textContent = label; await sleep(16); };

  saveManager.loadSettings();
  const hasSave = await saveManager.hasSave();
  if (hasSave) await saveManager.load();
  const applyDisplaySettings = () => {
    const s = getState().settings;
    document.documentElement.style.setProperty('--scale', String(s.textScale));
    document.body.classList.toggle('colorblind', s.colorblind);
  };
  applyDisplaySettings();

  await step('Chargement des polices arabes…');
  try { await Promise.all([document.fonts.load('48px "Noto Naskh Arabic"'), document.fonts.load('700 32px Cairo')]); } catch { /* police de secours */ }

  await step('Initialisation de la physique…');
  await physics.init();

  const engine = new Engine(app);
  const scene = engine.scene;
  MAT.init();

  await step('Construction de la ville…');
  const city = new CityBuilder();
  city.build(scene);
  const interiors = new Interiors();
  interiors.build(scene);

  await step('Lumière, mer et ciel…');
  const dayNight = new DayNight(scene, city.props.lampHeads);
  const sea = new Sea(scene);
  const particles = new Particles(scene);
  for (const room of interiors.rooms.values()) particles.addSteam(room.group, room.steam.map((p) => p.clone().sub(room.origin)));
  const chunks = new Chunks(city.chunks, city.root);
  const gps = new Gps(scene);

  await step('Les habitants se réveillent…');
  const npcs = new NpcManager(scene, interiors);
  const animals = new Animals(scene, city.animalSpots);
  const traffic = new Traffic(scene);
  const crowd = new Crowd(scene, traffic);
  const vendors = new Vendors(scene, particles, city.shopFronts);
  const birds = new Birds(scene, 93, [
    new THREE.Vector3(-22, 0.05, 36.5), new THREE.Vector3(22, 0.05, 61), new THREE.Vector3(-66, 0.05, 32), new THREE.Vector3(-20, 0.25, 100),
  ]);
  const player = new Player(scene, getState().profile.appearance ?? { ...randomAppearance(rng(7)), height: 1 });
  player.character.root.visible = false;
  const cam = new ThirdPersonCamera(engine.camera, player.collider);
  const ambience = new Ambience();

  // ------------------------------------------------------------------ UI
  const ui = h('div', { id: 'ui' });
  app.append(ui);
  const fadeEl = h('div', { class: 'fade' });
  const hud = new Hud(ui);
  const minimap = new Minimap(ui);
  const panel = new DialoguePanel(ui);
  const touch = isTouchDevice() ? new TouchControls(ui, engine.input) : null;
  const photoUi = h('div', { class: 'photo-ui hidden' });
  ui.append(photoUi, fadeEl);

  let playing = false;
  let photoMode = false;
  let transition = false;
  let modalCount = 0;
  let outdoorLoc: string | null = null;
  const spawnPoint = new THREE.Vector3();

  const fade = async (on: boolean) => { fadeEl.classList.toggle('on', on); bus.emit('fade', { on }); await sleep(480); };
  const setHudVisible = (v: boolean) => { hud.setVisible(v); minimap.setVisible(v); touch?.setVisible(v); };
  setHudVisible(false);

  const dialogue = new DialogueManager(panel, {
    onOpen(npc, at) {
      engine.input.enabled = false;
      engine.input.exitPointerLock();
      player.frozen = true;
      player.faceTowards(at);
      const target = npc ? npc.worldPosition() : at;
      cam.setDialogue(player.position, target);
      engine.postfx.focus(target.clone().add(new THREE.Vector3(0, 1.55, 0)));
      if (!npc) crowd.holdNearest(at, 30);
    },
    onClose() {
      engine.input.enabled = modalCount === 0;
      player.frozen = false;
      cam.setDialogue(null);
      engine.postfx.focus(null);
      crowd.release();
      vendors.release();
    },
    onRide(target) { void ride(target); },
    onRedirect(locationId) {
      const p = PLACEMENT_BY_ID[locationId];
      if (!p) return;
      const label = getPack().locations[locationId]?.fr ?? p.loc.fr;
      setState({ waypoint: { x: p.door.x, z: p.door.z, label } });
      bus.emit('waypoint:changed', {});
      bus.emit('notify', { text: `📍 GPS : ${label}`, kind: 'info', sub: 'Le PNJ t\'a indiqué le bon endroit.' });
    },
  });
  panel.bind(dialogue);

  const mapScreen = new MapScreen(ui, (x, z, label) => {
    setState({ waypoint: { x, z, label } });
    bus.emit('waypoint:changed', {});
    bus.emit('notify', { text: `📍 Destination : ${label}`, kind: 'info' });
  });
  mapScreen.setPathProvider(() => gps.path);
  const journal = new Journal(ui);
  const inventory = new Inventory(ui);
  const study = new Study(ui);
  // temps de parole (micro maintenu), pour le tableau de progrès
  let talkStart = 0;
  bus.on('speech:start', () => { talkStart = performance.now(); });
  bus.on('speech:end', () => { if (talkStart) trackActivity({ talk: Math.min(60, (performance.now() - talkStart) / 1000) }); talkStart = 0; });
  // réutiliser la phrase du jour dans une vraie conversation rapporte un bonus
  // les 3 premières fois : rappeler qu'une conversation se réécoute dans le journal
  bus.on('dialogue:logged', () => {
    const n = Number(localStorage.getItem('madina:replayTips') ?? '0');
    if (n >= 3) return;
    localStorage.setItem('madina:replayTips', String(n + 1));
    const where = document.body.classList.contains('is-touch') ? '🎯 Quêtes' : 'Journal (J)';
    setTimeout(() => bus.emit('notify', { text: '🎧 Conversation enregistrée', sub: `${where} → Conversations : réécoute-la et rejoue ton rôle.`, kind: 'info' }), 1200);
  });
  bus.on('dialogue:intent', ({ playerText }) => {
    if (checkPhraseReuse(playerText, gameDay())) bus.emit('notify', { text: '💬 Phrase du jour réutilisée !', kind: 'quest', sub: 'Bravo, tu l\'as placée dans une vraie conversation.' });
  });
  hud.onStudy = () => { if (playing && !dialogue.isOpen && modalCount === 0) study.open(); };
  const phone = new Phone(ui, {
    onStudy: () => study.open(),
    onPhrase: () => study.repeatPhraseOfDay(),
    onPhoto: () => setPhotoMode(true),
    onLangChange: () => { city.refreshSigns(); interiors.refreshSigns(); vendors.refreshSigns(); bus.emit('notify', { text: `Langue : ${getPack().label}`, kind: 'info' }); },
    onSave: () => { void saveManager.save().then(() => bus.emit('notify', { text: '💾 Partie sauvegardée', kind: 'info' })); },
    onQuitToTitle: () => { void saveManager.save().then(() => location.reload()); },
  });
  const loupe = new Loupe(ui, () => {
    const roomSigns = interiors.active ? interiors.active.signs : [];
    return getState().position.interior ? roomSigns : [...city.signs, ...city.shopSigns, ...vendors.signs];
  });
  const tutorial = new Tutorial(ui, !!touch, () => player.position.distanceTo(spawnPoint) > 2.5);

  // modales : bloquent les déplacements
  bus.on('ui:modal', ({ open }) => {
    modalCount = Math.max(0, modalCount + (open ? 1 : -1));
    document.body.classList.toggle('modal-open', modalCount > 0);
    engine.input.enabled = modalCount === 0 && !dialogue.isOpen;
    if (open) engine.input.exitPointerLock();
  });
  // paramètres sauvegardés à chaque changement
  let lastSettings = getState().settings;
  store.subscribe((s) => {
    if (s.settings !== lastSettings) {
      // les enseignes 3D suivent l'option « voyelles »
      if (s.settings.showHarakat !== lastSettings.showHarakat) { city.refreshSigns(); interiors.refreshSigns(); vendors.refreshSigns(); }
      lastSettings = s.settings; saveManager.saveSettings(); applyDisplaySettings();
    }
  });

  // ------------------------------------------------------------------ photo
  const shutter = h('button', { class: 'btn gold', onclick: () => capture() }, '📸 Capturer');
  photoUi.append(h('div', { class: 'bar' }, shutter, h('button', { class: 'btn', onclick: () => setPhotoMode(false) }, 'Quitter (F2)')));
  function setPhotoMode(on: boolean): void {
    photoMode = on;
    photoUi.classList.toggle('hidden', !on);
    setHudVisible(!on);
    cam.setPhotoMode(on);
    player.frozen = on;
    if (on) bus.emit('notify', { text: 'Mode photo', kind: 'info', sub: 'Souris : cadrer · molette : zoom · F2 : quitter' });
  }
  function capture(): void {
    if (engine.profile.postfx) engine.postfx.render(0); else engine.renderer.render(scene, engine.camera);
    const url = engine.renderer.domElement.toDataURL('image/png');
    const a = h('a', { href: url, download: `madina-${Date.now()}.png` });
    a.click();
    bus.emit('sfx', { name: 'success' });
    bus.emit('notify', { text: '📸 Photo enregistrée', kind: 'info' });
  }

  // ------------------------------------------------------------------ intérieurs / trajets
  function setInteriorState(id: string | null): void {
    setState((s) => ({ position: { ...s.position, interior: id, x: player.position.x, z: player.position.z } }));
  }

  async function enterInterior(room: Room): Promise<void> {
    if (transition) return;
    transition = true;
    player.frozen = true;
    bus.emit('sfx', { name: 'door' });
    await fade(true);
    if (outdoorLoc) { bus.emit('location:exit', { locationId: outdoorLoc }); outdoorLoc = null; }
    interiors.setActive(room.loc.id);
    player.teleport(room.spawn, Math.PI);
    cam.snapBehind(Math.PI);
    setInteriorState(room.loc.id);
    npcs.update(0, player.position, room.loc.id);
    bus.emit('location:enter', { locationId: room.loc.id });
    await fade(false);
    player.frozen = false;
    transition = false;
  }

  async function exitInterior(): Promise<void> {
    const room = interiors.active;
    if (!room || transition) return;
    transition = true;
    player.frozen = true;
    bus.emit('sfx', { name: 'door' });
    await fade(true);
    const door = city.doors.find((d) => d.locationId === room.loc.id) ?? { x: PLACEMENT_BY_ID[room.loc.id].door.x, z: PLACEMENT_BY_ID[room.loc.id].door.z, rotY: PLACEMENT_BY_ID[room.loc.id].rotY };
    interiors.setActive(null);
    player.teleport(new THREE.Vector3(door.x, 0, door.z), door.rotY);
    cam.snapBehind(door.rotY);
    setInteriorState(null);
    bus.emit('location:exit', { locationId: room.loc.id });
    await fade(false);
    player.frozen = false;
    transition = false;
  }

  /** Trajet en taxi / bus : fondu, avance de l'horloge, arrivée devant le lieu. */
  async function ride(target: string): Promise<void> {
    const p = PLACEMENT_BY_ID[target];
    if (!p || transition) return;
    transition = true;
    player.frozen = true;
    bus.emit('sfx', { name: 'horn' });
    await fade(true);
    if (interiors.active) interiors.setActive(null);
    const dist = Math.hypot(p.door.x - player.position.x, p.door.z - player.position.z);
    engine.advanceClock(Math.max(5, Math.round(dist / 12)));
    player.teleport(new THREE.Vector3(p.door.x, 0, p.door.z), p.rotY);
    cam.snapBehind(p.rotY);
    setInteriorState(null);
    await sleep(350);
    bus.emit('ride', { target });
    bus.emit('notify', { text: `🚕 Arrivée : ${getPack().locations[target]?.fr ?? p.loc.fr}`, kind: 'info', sub: getPack().locations[target]?.ar });
    await fade(false);
    player.frozen = false;
    transition = false;
  }

  // ------------------------------------------------------------------ effets de réussite
  bus.on('fx:celebrate', ({ big }) => {
    particles.confetti.burst(player.position.clone().add(new THREE.Vector3(0, 1.6, 0)));
    cam.addShake(big ? 0.35 : 0.15);
    if (big) engine.slowMotion(1.1);
  });
  // ------------------------------------------------------------------ vie sociale
  const recentScenes: string[] = [];
  /** Choisit une scène sociale adaptée (niveau, groupe) en évitant les répétitions récentes. */
  function chooseScene(group: boolean): SocialScene | null {
    const s = getState();
    const advanced = s.level >= 3 || s.cefr !== 'A1';
    const all = getPack().social.filter((sc) => !sc.vendor);
    let pool = all.filter((sc) => (!group || sc.group) && (advanced || sc.level === 'A1'));
    if (!pool.length) pool = all;
    const fresh = pool.filter((sc) => !recentScenes.includes(sc.id));
    const list = fresh.length ? fresh : pool;
    const sc = list[Math.floor(Math.random() * list.length)] ?? null;
    if (sc) { recentScenes.push(sc.id); if (recentScenes.length > 4) recentScenes.shift(); }
    return sc;
  }
  /** Acheter / discuter chez un marchand ou un commerçant. */
  function talkToVendor(v: Vendor): void {
    const scene = getPack().social.find((sc) => sc.id === v.scene);
    if (!scene) return;
    const t = vendors.engage(v, player.position);
    dialogue.openSocial(scene, v.c.root.position, t);
  }
  function talkTo(t: Talker, scene: SocialScene | null): void {
    if (!scene) return;
    crowd.hold(t.c, 999);
    const d = player.position.clone().sub(t.c.root.position);
    t.c.root.rotation.y = Math.atan2(d.x, d.z);
    dialogue.openSocial(scene, t.c.root.position, t);
  }
  bus.on('ambient:prompt', ({ index, x, z }) => {
    if (!playing || dialogue.isOpen || modalCount || transition || photoMode || getState().position.interior) return;
    const t = crowd.talkerAt(x, z);
    // un passant engage souvent une vraie petite conversation, parfois juste une question
    if (t && Math.random() < 0.6) talkTo(t, chooseScene(false));
    else dialogue.openAmbient(index, new THREE.Vector3(x, 0, z), t);
  });
  bus.on('find', ({ target }) => { if (target === 'mimi') animals.setMimiFound(true); });
  bus.on('quest:completed', () => { void saveManager.save(); });
  bus.on('waypoint:changed', () => { lastTargetKey = ''; });

  // ------------------------------------------------------------------ qualité
  engine.onQualityChange((p) => {
    dayNight.applyQuality(p);
    sea.setQuality(p.water, dayNight.sun.position.clone().normalize());
    particles.setQuality(p.particles);
    traffic.setCount(p.traffic);
    crowd.setCount(p.crowd);
  });

  // ------------------------------------------------------------------ GPS / objectif
  let lastTargetKey = '';
  let targetAcc = 0;
  let currentTarget: { x: number; z: number } | null = null;

  /** Résout une cible de quête (PNJ, lieu, animal) en point monde accessible depuis la position du joueur. */
  function resolveTarget(t: string): { x: number; z: number } | null {
    const inside = getState().position.interior;
    if (t === 'mimi') {
      if (!animals.mimi.root.visible) return null;
      return inside ? doorOf(inside, true) : { x: animals.mimi.root.position.x, z: animals.mimi.root.position.z };
    }
    const npc = npcs.byId.get(t);
    if (npc) {
      const locId = npc.present ? npc.interior : npc.sheet.locationId;
      if (npc.present && npc.interior === inside) { const p = npc.worldPosition(); return { x: p.x, z: p.z }; }
      if (inside) return doorOf(inside, true);
      if (locId && LOCATION_BY_ID[locId]?.kind === 'interior') return doorOf(locId, false);
      if (npc.present) { const p = npc.worldPosition(); return { x: p.x, z: p.z }; }
      return doorOf(npc.sheet.locationId, false);
    }
    if (LOCATION_BY_ID[t]) {
      if (inside === t) return null;
      if (inside) return doorOf(inside, true);
      return doorOf(t, false);
    }
    return null;
  }
  /** Porte d'un lieu ; « fromInside » = la sortie de la pièce (coordonnées intérieures). */
  function doorOf(locId: string, fromInside: boolean): { x: number; z: number } | null {
    if (fromInside) { const r = interiors.rooms.get(locId); return r ? { x: r.exit.x, z: r.exit.z } : null; }
    const p = PLACEMENT_BY_ID[locId];
    return p ? { x: p.door.x, z: p.door.z } : null;
  }

  function updateObjective(dt: number): void {
    targetAcc += dt;
    if (targetAcc < 0.4) return;
    targetAcc = 0;
    const s = getState();
    let title: string | null = null, objective = '', target: { x: number; z: number } | null = null;
    if (s.waypoint) {
      title = '📍 Destination';
      objective = s.waypoint.label;
      target = s.position.interior ? doorOf(s.position.interior, true) : { x: s.waypoint.x, z: s.waypoint.z };
      if (!s.position.interior && Math.hypot(s.waypoint.x - player.position.x, s.waypoint.z - player.position.z) < 4) {
        setState({ waypoint: null });
        bus.emit('notify', { text: `Tu es arrivé·e : ${s.waypoint.label}`, kind: 'info' });
        bus.emit('sfx', { name: 'notify' });
      }
    } else {
      const tt = quests.trackedTarget();
      if (tt) {
        title = QUEST_BY_ID[tt.questId]?.titleFr ?? null;
        objective = tt.objective;
        target = resolveTarget(tt.target);
      }
    }
    currentTarget = target;
    const dist = target ? Math.hypot(target.x - player.position.x, target.z - player.position.z) : undefined;
    hud.setObjective(title, objective, dist);
    const key = target ? `${Math.round(target.x)}|${Math.round(target.z)}` : 'none';
    if (key !== lastTargetKey) { lastTargetKey = key; gps.setTarget(target); }
  }

  // ------------------------------------------------------------------ interactions (E)
  type Interaction = { label: string; run: () => void } | null;
  function findInteraction(): Interaction {
    const pos = player.position;
    const inside = getState().position.interior;
    const npc: Npc | null = npcs.nearest(pos, inside);
    const pack = getPack();
    if (npc) return { label: `Parler à <b>${npc.sheet.name}</b> <span class="ar">${npc.sheet.nameAr}</span>`, run: () => dialogue.open(npc, pos) };
    if (!inside) {
      const v = vendors.nearest(pos);
      if (v) {
        const n = v.person.name;
        return { label: `${v.scene === 'v_boutique' ? 'Entrer dans la boutique' : 'Acheter'} — <b>${n.fr}</b> <span class="ar">${n.ar}</span> · ${v.role}`, run: () => talkToVendor(v) };
      }
      const t = crowd.nearestTalker(pos, 2.3);
      if (t) {
        const n = t.person.name;
        return {
          label: t.group ? `Rejoindre la discussion — <b>${n.fr}</b> <span class="ar">${n.ar}</span>` : `Parler à <b>${n.fr}</b> <span class="ar">${n.ar}</span>`,
          run: () => talkTo(t, chooseScene(t.group)),
        };
      }
      const found = animals.nearestFindable(pos);
      if (found && !getState().quests.flags['found:mimi']) {
        return {
          label: 'Caresser la chatte aux lunettes roses',
          run: () => {
            setState((s) => ({ quests: { ...s.quests, flags: { ...s.quests.flags, 'found:mimi': true } } }));
            bus.emit('find', { target: found });
            bus.emit('sfx', { name: 'success' });
            bus.emit('notify', { text: '🐈 Mimi te suit jusqu\'à la maison !', kind: 'quest' });
          },
        };
      }
      let best: { id: string; d: number } | null = null;
      for (const d of city.doors) {
        const dd = Math.hypot(d.x - pos.x, d.z - pos.z);
        if (dd < 2.6 && (!best || dd < best.d)) best = { id: d.locationId, d: dd };
      }
      if (best) {
        const room = interiors.rooms.get(best.id);
        const loc = LOCATION_BY_ID[best.id];
        if (room && loc) {
          const name = pack.locations[loc.id];
          return {
            label: `Entrer : <b>${name?.fr ?? loc.fr}</b> <span class="ar">${name?.ar ?? ''}</span>`,
            run: () => {
              const hr = gameHour();
              const [o, c] = loc.hours;
              const open = o <= c ? hr >= o && hr < c : hr >= o || hr < c;
              if (!open && loc.id !== 'home') {
                bus.emit('notify', { text: `🔒 ${loc.fr} est fermé`, kind: 'warn', sub: `Ouvert de ${o} h à ${c} h. Avance l'heure ou reviens plus tard.` });
                return;
              }
              void enterInterior(room);
            },
          };
        }
      }
      return null;
    }
    const room = interiors.active;
    if (room && Math.hypot(room.exit.x - pos.x, room.exit.z - pos.z) < 2) return { label: 'Sortir', run: () => void exitInterior() };
    return null;
  }

  // ------------------------------------------------------------------ boucle
  let markerAcc = 0;
  const calloutAt = new Map<string, number>();
  let lastHungerWarn = 0;
  const camDir = new THREE.Vector3();
  let titleT = 0;
  let badgeAcc = 1;
  let remindedDay = 0;

  engine.addSystem({
    update(dt) {
      const input = engine.input;
      const s = getState();
      const inside = s.position.interior;
      const indoors = !!inside;

      if (!playing) {
        // écran titre : survol cinématique de la ville
        titleT += dt * 0.05;
        engine.camera.position.set(Math.cos(titleT) * 140, 55, 30 + Math.sin(titleT) * 120);
        engine.camera.lookAt(0, 4, 20);
        dayNight.update(dt, engine.camera.position, true, false);
        dayNight.updateEnvironment(engine.renderer, false);
        updateWind(dt, false);
        birds.update(dt, new THREE.Vector3(0, -100, 0), dayNight.night);
        traffic.update(dt, dayNight.night, new THREE.Vector3(0, 0, 20));
        sea.update(dt, dayNight.sun.position.clone().normalize(), dayNight.sun.color);
        chunks.update(dt, new THREE.Vector3(0, 0, 20), 1000, false);
        return;
      }

      const busy = dialogue.isOpen || modalCount > 0 || transition;
      // --- entrées globales
      if (!transition) {
        if (dialogue.isOpen) dialogue.update(input);
        else if (photoMode) { if (input.wasPressed('photo') || input.wasPressed('pause')) setPhotoMode(false); }
        else if (modalCount === 0) {
          if (input.wasPressed('interact')) findInteraction()?.run();
          else if (input.wasPressed('map')) mapScreen.open();
          else if (input.wasPressed('journal')) journal.open();
          else if (input.wasPressed('inventory')) inventory.open();
          else if (input.wasPressed('phone')) phone.open();
          else if (input.wasPressed('pause')) phone.open('reglages');
          else if (input.wasPressed('loupe')) loupe.toggle();
          else if (input.wasPressed('photo')) setPhotoMode(true);
          else if (input.wasPressed('study')) study.open();
        } else if (input.wasPressed('study') && study.modal.isOpen) study.modal.close();
        else if (input.wasPressed('map') && mapScreen.modal.isOpen) mapScreen.modal.close();
        else if (input.wasPressed('journal') && journal.modal.isOpen) journal.modal.close();
        else if (input.wasPressed('inventory') && inventory.modal.isOpen) inventory.modal.close();
        else if (input.wasPressed('phone') && phone.modal.isOpen) phone.modal.close();
      }

      // --- joueur & caméra
      player.update(dt, input, cam.yaw);
      cam.update(dt, input, player.position);

      // --- monde
      const pausedClock = dialogue.isOpen || modalCount > 0;
      dayNight.update(dt, player.position, pausedClock, indoors);
      npcs.update(dt, player.position, inside);
      animals.update(dt, player.position, indoors);
      traffic.obstacles = indoors ? crowd.positions : [player.position, ...crowd.positions];
      traffic.update(dt, dayNight.night, indoors ? new THREE.Vector3(0, 0, 0) : player.position);
      crowd.update(dt, player.position, indoors, busy, engine.profile.drawDistance);
      updateWind(dt, indoors);
      const cry = vendors.update(dt, player.position, gameHour(), indoors, busy);
      if (cry) bus.emit('chatter', cry);
      birds.setVisible(!indoors);
      if (!indoors) birds.update(dt, player.position, dayNight.night);
      particles.update(dt, player.position, dayNight.night, indoors);
      sea.update(dt, dayNight.sun.position.clone().normalize(), dayNight.sun.color);
      chunks.update(dt, player.position, engine.profile.drawDistance, indoors);
      engine.postfx.setNight(indoors ? 0 : dayNight.night);
      engine.postfx.setAoStrength(indoors ? 0.8 : 1 - dayNight.night * 0.5);
      dayNight.updateEnvironment(engine.renderer, indoors);

      // --- lieux extérieurs (marché, station, jardin)
      if (!indoors) {
        let here: string | null = null;
        for (const id of ['market', 'station', 'park']) {
          const p = PLACEMENT_BY_ID[id];
          const r = Math.max(p.loc.size[0], p.loc.size[2]) / 2 + 4;
          if (Math.hypot(p.x - player.position.x, p.z - player.position.z) < r) { here = id; break; }
        }
        if (here !== outdoorLoc) {
          if (outdoorLoc) bus.emit('location:exit', { locationId: outdoorLoc });
          if (here) bus.emit('location:enter', { locationId: here });
          outdoorLoc = here;
        }
      }

      // --- besoins (faim / énergie) au rythme de l'horloge de jeu
      if (!pausedClock) {
        const gm = dt * s.settings.timeScale;
        const hunger = Math.max(0, s.needs.hunger - gm * 0.05);
        const energy = Math.max(0, s.needs.energy - gm * 0.035);
        if (Math.abs(hunger - s.needs.hunger) > 0.2 || Math.abs(energy - s.needs.energy) > 0.2) setState({ needs: { hunger, energy } });
        if (hunger < 20 && performance.now() - lastHungerWarn > 120000) {
          lastHungerWarn = performance.now();
          bus.emit('notify', { text: '🍞 Tu as faim !', kind: 'warn', sub: 'Achète quelque chose à manger puis mange-le depuis ton sac (Tab).' });
        }
      }

      // --- marqueurs de quête au-dessus des PNJ
      markerAcc += dt;
      if (markerAcc > 0.5) {
        markerAcc = 0;
        const now = performance.now();
        for (const n of npcs.npcs) {
          const m = quests.markerFor(n.id);
          if (m !== n.markerKind) n.setMarker(m);
          // interpellation spontanée quand on passe près d'un habitant (bulle sous-titrée)
          const lines = getPack().npcs[n.id]?.callout;
          if (!busy && lines?.length && n.present && n.interior === inside && now > (calloutAt.get(n.id) ?? 0)) {
            const p = n.worldPosition();
            const d = p.distanceTo(player.position);
            if (d < 7 && d > 2.2) {
              calloutAt.set(n.id, now + 90_000);
              bus.emit('chatter', { text: lines[Math.floor(Math.random() * lines.length)], x: p.x, z: p.z });
            }
          }
        }
      }

      // --- invite d'interaction
      if (!busy && !photoMode) {
        const it = findInteraction();
        if (touch) touch.setAction(it ? it.label.replace(/<span class="ar">[^<]*<\/span>/g, '').trim() : null);
        else hud.setPrompt(it ? `<span class="key">E</span>${it.label}` : null);
      } else { hud.setPrompt(null); touch?.setAction(null); }

      // --- révision du matin : rappel à chaque nouveau jour de jeu (dès 6 h) et badges
      badgeAcc += dt;
      if (badgeAcc > 1) {
        badgeAcc = 0;
        const pending = study.pending();
        const unread = s.messages.filter((m) => !m.read).length;
        touch?.setBadges(pending, unread);
        hud.setStudy(pending);
        const day = gameDay();
        // phrase du jour : envoyée chaque matin par un voisin (après le tutoriel)
        if (gameHour() >= 6 && s.study.phraseDay !== day && !busy && s.quests.flags['tutorial:done']) deliverPhraseOfDay(day);
        if (day !== remindedDay && gameHour() >= 6 && s.study.lastDay !== day && pending > 0 && !busy && s.quests.flags['tutorial:done']) {
          remindedDay = day;
          bus.emit('notify', { text: `☀️ Révision du matin : ${pending} mot(s)`, kind: 'word', sub: touch ? 'Touche 🃏 Réviser — 2 minutes, bonus d\'XP.' : 'Appuie sur R — 2 minutes, bonus d\'XP.' });
          bus.emit('sfx', { name: 'notify' });
        }
      }

      // --- GPS, HUD, minimap, loupe
      updateObjective(dt);
      gps.update(dt, player.position, indoors);
      minimap.update(dt, cam.yaw, indoors ? null : gps.path, indoors ? null : currentTarget);
      hud.update(dt, engine.camera);
      loupe.update(dt, engine.camera);

      // --- audio
      engine.camera.getWorldDirection(camDir);
      audio.setListener(engine.camera.position.x, engine.camera.position.y, engine.camera.position.z, camDir.x, camDir.z);
      ambience.update(dt, player.position, gameHour(), inside);
    },
  });

  // pointer lock au clic dans le jeu (pas sur mobile)
  engine.renderer.domElement.addEventListener('click', () => {
    if (playing && !touch && !dialogue.isOpen && modalCount === 0) engine.input.requestPointerLock();
  });
  // l'audio ne peut démarrer qu'après un geste utilisateur
  // (iOS : seuls touchend / click comptent comme geste pour l'audio et la synthèse vocale)
  const gestures = ['pointerdown', 'touchend', 'click', 'keydown'] as const;
  const unlockAudio = () => {
    audio.unlock();
    if ('speechSynthesis' in window) { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); }
    gestures.forEach((g) => window.removeEventListener(g, unlockAudio));
  };
  gestures.forEach((g) => window.addEventListener(g, unlockAudio));

  // clavier virtuel (mobile) : on remonte le dialogue au-dessus du clavier
  const vv = window.visualViewport;
  if (vv) {
    const onVv = () => {
      const kb = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
      document.documentElement.style.setProperty('--kb', `${kb}px`);
      document.body.classList.toggle('kb-open', kb > 80);
    };
    vv.addEventListener('resize', onVv);
    vv.addEventListener('scroll', onVv);
  }
  // iOS fait défiler la page quand un champ prend le focus : on la recale
  document.addEventListener('focusout', () => setTimeout(() => window.scrollTo(0, 0), 60));

  // contexte WebGL perdu (mémoire saturée sur téléphone) : on sauvegarde et on propose de recharger
  engine.renderer.domElement.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    void saveManager.save();
    ui.append(h('div', { class: 'loading', style: 'z-index:50' },
      h('b', {}, 'Le téléphone a manqué de mémoire graphique.'),
      h('small', {}, 'Ta partie est sauvegardée. Passe la qualité en « Basse » dans les réglages si cela se reproduit.'),
      h('button', { class: 'btn gold', onclick: () => location.reload() }, 'Recharger')));
  });
  initSfx();
  void llm.health();

  engine.start();
  loading.remove();

  // ------------------------------------------------------------------ écran titre → partie
  const title = new TitleScreen(ui, hasSave, (mode, profile) => {
    startGame(mode, profile).catch((e: unknown) => {
      console.error('[start] échec du démarrage', e);
      bus.emit('notify', { text: 'Impossible de lancer la partie', kind: 'warn', sub: e instanceof Error ? e.message : String(e) });
    });
  });
  async function startGame(mode: 'continue' | 'new', profile: { name: string; appearance: import('./data/schemas').Appearance; lang: string }): Promise<void> {
    if (mode === 'new') {
      const settings = { ...defaultSettings, ...getState().settings };
      await saveManager.reset();
      setState({ settings });
    }
    applyProfile(profile.name, profile.appearance, profile.lang);
    setState({ started: true });
    player.setAppearance(profile.appearance);
    player.character.root.visible = true;
    title.hide();
    city.refreshSigns();
    interiors.refreshSigns();

    const s = getState();
    const home = interiors.rooms.get('home')!;
    if (mode === 'continue' && s.position.interior && interiors.rooms.has(s.position.interior)) {
      interiors.setActive(s.position.interior);
      player.teleport(new THREE.Vector3(s.position.x, 0, s.position.z), s.position.yaw);
    } else if (mode === 'continue' && (s.position.x !== 0 || s.position.z !== 0)) {
      player.teleport(new THREE.Vector3(s.position.x, 0, s.position.z), s.position.yaw);
    } else {
      // nouvelle partie : on se réveille dans la cage d'escalier de l'immeuble, Khalti Fatiha attend
      interiors.setActive('home');
      player.teleport(home.spawn, Math.PI);
      setInteriorState('home');
    }
    cam.snapBehind(s.position.yaw || Math.PI);
    spawnPoint.copy(player.position);
    for (const n of npcs.npcs) n.applySchedule(true);
    if (getState().quests.flags['found:mimi']) animals.setMimiFound(true);

    audio.unlock();
    ambience.start();
    quests.init();
    touchStreak();
    saveManager.startAutosave();
    setHudVisible(true);
    playing = true;
    void saveManager.save();
    setTimeout(() => tutorial.start(), 800);
    void llm.health(true).then((st) => {
      if (!st.llm) bus.emit('notify', { text: 'Mode hors-ligne', kind: 'info', sub: 'Pas de serveur IA : les habitants utilisent leurs répliques scriptées.' });
    });
  }
}

boot().catch((e) => {
  console.error(e);
  app.append(h('div', { class: 'loading' }, h('b', {}, 'Oups, le chargement a échoué.'), h('small', {}, String(e instanceof Error ? e.message : e))));
});
