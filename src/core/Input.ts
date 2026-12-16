/**
 * Entrées unifiées clavier/souris/manette (+ joystick tactile injecté par l'UI mobile).
 * AZERTY et QWERTY supportés : ZQSD et WASD sont tous deux actifs (on lit `code` ET `key`).
 */
export type Action = 'interact' | 'map' | 'journal' | 'inventory' | 'phone' | 'talk' | 'run' | 'pause' | 'help' | 'loupe' | 'photo' | 'study';

const KEY_ACTIONS: Record<string, Action> = {
  KeyE: 'interact', KeyM: 'map', KeyJ: 'journal', Tab: 'inventory', KeyP: 'phone', KeyV: 'talk', Space: 'talk',
  Escape: 'pause', KeyH: 'help', KeyL: 'loupe', F2: 'photo', KeyR: 'study',
};

export class Input {
  private down = new Set<string>();
  private pressed = new Set<Action>();
  private released = new Set<Action>();
  mouseDX = 0;
  mouseDY = 0;
  wheel = 0;
  pointerLocked = false;
  /** Vecteur du joystick virtuel (mobile), -1..1. */
  virtualMove = { x: 0, y: 0 };
  virtualTalk = false;
  /** Joystick poussé à fond = courir. */
  virtualRun = false;
  /** Bloque les mouvements (dialogue, menus). */
  enabled = true;
  private gamepadPrev: boolean[] = [];

  constructor(private canvas: HTMLCanvasElement) {
    window.addEventListener('keydown', (e) => this.onKey(e, true));
    window.addEventListener('keyup', (e) => this.onKey(e, false));
    window.addEventListener('blur', () => this.down.clear());
    canvas.addEventListener('mousemove', (e) => {
      // souris capturée (clic dans le jeu) OU, en secours, glisser avec un bouton enfoncé
      // (navigateurs/iframes qui refusent le pointer lock)
      if (this.pointerLocked || e.buttons & 3) { this.mouseDX += e.movementX; this.mouseDY += e.movementY; }
    });
    canvas.addEventListener('mousedown', (e) => {
      if (e.button === 2) { this.mouseDX += 0; }
    });
    canvas.addEventListener('wheel', (e) => { this.wheel += Math.sign(e.deltaY); }, { passive: true });
    document.addEventListener('pointerlockchange', () => { this.pointerLocked = document.pointerLockElement === canvas; });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  requestPointerLock(): void {
    if (!this.pointerLocked && 'requestPointerLock' in this.canvas) {
      try { void this.canvas.requestPointerLock(); } catch { /* certains navigateurs refusent hors geste utilisateur */ }
    }
  }
  exitPointerLock(): void { if (this.pointerLocked) document.exitPointerLock(); }

  private onKey(e: KeyboardEvent, isDown: boolean): void {
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
    const code = e.code;
    if (code === 'Tab' || code === 'Space') e.preventDefault();
    if (isDown) {
      if (!this.down.has(code)) {
        const a = KEY_ACTIONS[code];
        if (a) this.pressed.add(a);
      }
      this.down.add(code);
    } else {
      this.down.delete(code);
      const a = KEY_ACTIONS[code];
      if (a) this.released.add(a);
    }
  }

  isDown(code: string): boolean { return this.down.has(code); }
  wasPressed(a: Action): boolean { return this.pressed.has(a); }
  wasReleased(a: Action): boolean { return this.released.has(a); }
  isHeld(a: Action): boolean {
    if (a === 'talk') return this.down.has('Space') || this.down.has('KeyV') || this.virtualTalk || this.gamepadPrev[0] === true;
    if (a === 'run') return this.down.has('ShiftLeft') || this.down.has('ShiftRight') || this.gamepadPrev[10] === true || this.virtualRun;
    return false;
  }

  /** Axe de déplacement (x = droite, y = avant). ZQSD + WASD + flèches + manette + joystick. */
  moveAxis(): { x: number; y: number } {
    if (!this.enabled) return { x: 0, y: 0 };
    let x = 0, y = 0;
    if (this.down.has('KeyW') || this.down.has('ArrowUp')) y += 1; // W (QWERTY) = Z (AZERTY) : même code physique
    if (this.down.has('KeyS') || this.down.has('ArrowDown')) y -= 1;
    if (this.down.has('KeyA') || this.down.has('ArrowLeft')) x -= 1; // A (QWERTY) = Q (AZERTY)
    if (this.down.has('KeyD') || this.down.has('ArrowRight')) x += 1;
    const pad = this.readGamepadAxes();
    x += pad.x + this.virtualMove.x;
    y += pad.y + this.virtualMove.y;
    const len = Math.hypot(x, y);
    return len > 1 ? { x: x / len, y: y / len } : { x, y };
  }

  private padLook = { x: 0, y: 0 };
  private readGamepadAxes(): { x: number; y: number } {
    const pads = navigator.getGamepads?.() ?? [];
    const gp = pads.find((p) => p);
    if (!gp) return { x: 0, y: 0 };
    const dz = (v: number) => (Math.abs(v) < 0.15 ? 0 : v);
    this.padLook.x = dz(gp.axes[2] ?? 0);
    this.padLook.y = dz(gp.axes[3] ?? 0);
    return { x: dz(gp.axes[0] ?? 0), y: -dz(gp.axes[1] ?? 0) };
  }

  /** Appelé une fois par frame avant la logique : boutons manette -> actions. */
  pollGamepad(): void {
    const gp = (navigator.getGamepads?.() ?? []).find((p) => p);
    if (!gp) return;
    const map: [number, Action][] = [[2, 'interact'], [9, 'pause'], [8, 'map'], [3, 'journal'], [5, 'inventory'], [4, 'phone'], [1, 'help']];
    for (const [i, a] of map) {
      const pressed = !!gp.buttons[i]?.pressed;
      if (pressed && !this.gamepadPrev[i]) this.pressed.add(a);
      if (!pressed && this.gamepadPrev[i]) this.released.add(a);
    }
    // A (0) = push-to-talk, L3 (10) = courir
    for (let i = 0; i < gp.buttons.length; i++) {
      const p = !!gp.buttons[i]?.pressed;
      if (i === 0) {
        if (p && !this.gamepadPrev[0]) this.pressed.add('talk');
        if (!p && this.gamepadPrev[0]) this.released.add('talk');
      }
      this.gamepadPrev[i] = p;
    }
    this.mouseDX += this.padLook.x * 12;
    this.mouseDY += this.padLook.y * 8;
  }

  /** Fin de frame : on vide les événements ponctuels. */
  endFrame(): void {
    this.pressed.clear();
    this.released.clear();
    this.mouseDX = 0;
    this.mouseDY = 0;
    this.wheel = 0;
  }

  /** Injection depuis l'UI (boutons tactiles, boutons HUD). */
  trigger(a: Action): void { this.pressed.add(a); }
  release(a: Action): void { this.released.add(a); }
}
