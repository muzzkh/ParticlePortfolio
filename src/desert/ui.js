// DOM side of things: HUD wiring, rhythm oscilloscope, wormsign banner, toasts.

const $ = (id) => document.getElementById(id);

export function formatTime(h) {
  const hh = Math.floor(h) % 24;
  const mm = Math.floor((h - Math.floor(h)) * 60);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export class UI {
  constructor(handlers) {
    this.hud = $('hud');
    this.intro = $('intro');
    this.timeInput = $('time');
    this.timeOut = $('timeOut');
    this.clock = $('clock');
    this.region = $('region');
    this.rhythmBox = $('rhythm');
    this.rhythmState = $('rhythmState');
    this.wave = $('rhythmWave');
    this.waveCtx = this.wave.getContext('2d');
    this.wormsign = $('wormsign');
    this.wsDist = $('wsDist');
    this.wsArrow = $('wsArrow');
    this.toastEl = $('toast');
    this.fadeEl = $('fade');
    this.buttons = {
      thumper: $('btnThumper'),
      sandwalk: $('btnSandwalk'),
      storm: $('btnStorm'),
      seed: $('btnSeed'),
      arcade: $('btnArcade'),
      atomics: $('btnAtomics'),
      sound: $('btnSound'),
    };
    this.steps = [];
    this.toastTimer = 0;
    this.hidden = false;
    this.onMenu = null; // (open) => void, when the controls open or shut

    // The controls (and the list of keys) stay shut behind one button until asked for.
    this.panel = $('panel');
    this.menuBtn = $('menuBtn');
    this.menuBtn.addEventListener('click', () => this.toggleMenu());
    this.menuBtn.addEventListener('mouseup', () => this.menuBtn.blur());
    // touching the desert puts them away again
    $('scene').addEventListener('pointerdown', () => this.toggleMenu(false));
    $('btnMap').addEventListener('click', () => {
      this.toggleMenu(false);
      handlers.map();
    });
    // the ones that send you somewhere close the menu behind them
    for (const name of ['thumper', 'seed', 'arcade', 'atomics']) this.buttons[name].addEventListener('click', () => this.toggleMenu(false));

    // Before the desert is ready a press is only noted (in boot.js), and acted on below.
    const start = { enter: handlers.enter, read: handlers.startReading };
    for (const id of Object.keys(start)) {
      $(id).addEventListener('click', () => document.body.classList.contains('ready') && start[id]());
    }
    this.timeInput.addEventListener('input', () => handlers.time(parseFloat(this.timeInput.value)));
    this.buttons.thumper.addEventListener('click', () => handlers.thumper());
    this.buttons.sandwalk.addEventListener('click', () => handlers.sandwalk());
    this.buttons.storm.addEventListener('click', () => handlers.storm());
    this.buttons.seed.addEventListener('click', () => handlers.seed());
    this.buttons.sound.addEventListener('click', () => handlers.sound());
    this.buttons.arcade.addEventListener('click', () => handlers.arcade());
    this.buttons.atomics.addEventListener('click', () => handlers.atomics());
    for (const b of Object.values(this.buttons)) b.addEventListener('mouseup', () => b.blur());

    // The Style picker: a radio group, one chip per look (filled in by setStyles).
    this.stylePick = $('stylePick');
    this.styleOut = $('styleOut');
    this.styleAfter = $('styleAfter');
    this.styleChips = new Map();
    this.styleNames = new Map();
    this.onStyle = handlers.style;
    this.stylePick.addEventListener('keydown', (e) => {
      const chips = [...this.styleChips.values()];
      const at = chips.indexOf(document.activeElement);
      const to = { ArrowRight: at + 1, ArrowDown: at + 1, ArrowLeft: at - 1, ArrowUp: at - 1, Home: 0, End: chips.length - 1 }[e.key];
      // these keys belong to the picker while it has the focus: kept from the desert,
      // where the arrows walk and Space leaps
      if (to !== undefined || e.key === ' ' || e.key === 'Enter') e.stopPropagation();
      if (to === undefined || at < 0) return;
      e.preventDefault();
      const chip = chips[(to + chips.length) % chips.length];
      chip.focus();
      this.onStyle(chip.dataset.style);
    });

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.wave.width = 220 * dpr;
    this.wave.height = 34 * dpr;
    this.waveCtx.scale(dpr, dpr);

    // The intro film starts when the page is revealed (body.ready), whether the desert
    // reveals it or the start-up fallback in boot.js does.
    const reveal = new MutationObserver(() => {
      if (!document.body.classList.contains('ready')) return;
      reveal.disconnect();
      const pressed = document.body.dataset.start;
      if (start[pressed]) start[pressed]();
      else this.playFilm();
    });
    reveal.observe(document.body, { attributes: true, attributeFilter: ['class'] });
  }

  enter() {
    this.intro.classList.add('gone');
    this.hud.classList.remove('hidden');
    // the film fades out with the intro; then let go of it
    const film = this.film;
    if (film) {
      this.film = null;
      setTimeout(() => film.remove(), 1600);
    }
  }

  // The intro film: plays once behind the title, then rests on its last frame. Where
  // motion or data is unwelcome, or the browser won't play it, that last frame is shown
  // as a still instead.
  playFilm() {
    const film = $('introFilm');
    if (!film || this.film || this.intro.classList.contains('gone')) return;
    this.film = film;
    const show = () => this.intro.classList.add('film');
    const still = () => {
      film.addEventListener('error', () => this.intro.classList.remove('film'), { once: true });
      film.poster = './intro-still.jpg';
      show();
    };
    const conn = navigator.connection;
    if ((conn && conn.saveData) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return still();
    film.addEventListener('playing', show, { once: true });
    film.preload = 'auto';
    const playing = film.play();
    if (playing) playing.catch(still);
  }

  toggleHidden() {
    this.hidden = !this.hidden;
    this.hud.classList.toggle('hidden', this.hidden);
  }

  get menuOpen() {
    return this.panel.classList.contains('open');
  }

  toggleMenu(force) {
    const open = force ?? !this.menuOpen;
    if (open === this.menuOpen) return;
    this.panel.classList.toggle('open', open);
    this.panel.inert = !open;
    this.menuBtn.classList.toggle('on', open);
    this.menuBtn.setAttribute('aria-expanded', String(open));
    if (this.onMenu) this.onMenu(open);
  }

  setTime(h) {
    const s = formatTime(h);
    this.timeOut.textContent = s;
    this.clock.textContent = s;
    if (Math.abs(parseFloat(this.timeInput.value) - h) > 0.02) this.timeInput.value = h.toFixed(2);
  }

  setRegion(name) {
    this.region.textContent = name;
  }

  // The looks on offer, as { id, name, after?, swatch: [ground, far ground, line] }.

  setStyles(list) {
    this.styleChips.clear();
    this.styleNames = new Map(list.map((s) => [s.id, s]));
    this.stylePick.replaceChildren(
      ...list.map((s) => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'style-chip';
        chip.setAttribute('role', 'radio');
        chip.setAttribute('aria-checked', 'false');
        chip.setAttribute('aria-label', s.after ? `${s.name}, after ${s.after}` : s.name);
        chip.title = s.after ? `${s.name}, after ${s.after}` : s.name;
        chip.tabIndex = -1;
        chip.dataset.style = s.id;
        chip.style.setProperty('--sw-ground', s.swatch[0]);
        chip.style.setProperty('--sw-far', s.swatch[1]);
        chip.style.setProperty('--sw-line', s.swatch[2]);
        chip.addEventListener('click', () => this.onStyle(s.id));
        chip.addEventListener('mouseup', () => chip.blur());
        this.styleChips.set(s.id, chip);
        return chip;
      }),
    );
  }

  // Show which look is on. Only the chosen chip is in the tab order; the arrows reach the rest.
  setStyle(id) {
    for (const [key, chip] of this.styleChips) {
      chip.setAttribute('aria-checked', String(key === id));
      chip.tabIndex = key === id ? 0 : -1;
    }
    const style = this.styleNames.get(id);
    this.styleOut.textContent = style ? style.name : '';
    // what the look nods to, where it nods to something (touch screens show no tooltips)
    this.styleAfter.textContent = style && style.after ? `after ${style.after}` : '';
  }

  setToggle(name, on) {
    this.buttons[name].classList.toggle('on', on);
  }

  toast(msg, seconds = 3.5) {
    this.toastEl.textContent = msg;
    this.toastEl.classList.add('show');
    this.toastTimer = seconds;
  }

  // How to get about, once per visit: when the visitor first has the desert to themselves.
  hint() {
    if (this.hinted) return;
    this.hinted = true;
    const el = $('hint');
    el.classList.add('show');
    setTimeout(() => el.classList.remove('show'), 10000);
  }

  fade(on) {
    this.fadeEl.classList.toggle('on', on);
  }

  step(time, strength) {
    this.steps.push({ time, strength });
    if (this.steps.length > 40) this.steps.shift();
  }

  update(dt, now, rhythm, regularity, sandwalk, worm) {
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toastEl.classList.remove('show');
    }

    // rhythm label
    let state = 'Still';
    const walking = now - (this.steps.length ? this.steps[this.steps.length - 1].time : -9) < 1.2;
    if (sandwalk && walking) state = 'Sandwalking';
    else if (rhythm > 0.8) state = 'Drumming';
    else if (rhythm > 0.5) state = 'Rhythmic';
    else if (walking) state = regularity > 0.6 ? 'Steady' : 'Broken';
    this.rhythmState.textContent = state;
    // the meter only shows while there is a rhythm to read
    this.rhythmBox.classList.toggle('show', rhythm > 0.1 || (sandwalk && walking));
    this.rhythmBox.classList.toggle('warn', rhythm > 0.5 && rhythm <= 0.8);
    this.rhythmBox.classList.toggle('danger', rhythm > 0.8);

    // oscilloscope: each footfall is a spike; spikes scroll left over 4 s
    const ctx = this.waveCtx;
    const W = 220;
    const H = 34;
    ctx.clearRect(0, 0, W, H);
    // attraction fill
    const grd = ctx.createLinearGradient(0, 0, W, 0);
    grd.addColorStop(0, 'rgba(255,200,140,0.0)');
    grd.addColorStop(1, rhythm > 0.8 ? 'rgba(255,90,54,0.35)' : 'rgba(255,170,90,0.22)');
    ctx.fillStyle = grd;
    ctx.fillRect(0, H - 3, W * rhythm, 3);
    ctx.lineWidth = 1.25;
    ctx.strokeStyle = rhythm > 0.8 ? '#ff7a50' : rhythm > 0.5 ? '#ffb070' : 'rgba(244,226,198,0.8)';
    ctx.beginPath();
    const span = 4;
    const mid = H * 0.5;
    ctx.moveTo(0, mid);
    const pts = [];
    for (const s of this.steps) {
      const x = W - ((now - s.time) / span) * W;
      if (x > -6 && x < W + 6) pts.push({ x, a: 6 + 8 * s.strength });
    }
    let x = 0;
    for (const p of pts) {
      if (p.x - 5 > x) ctx.lineTo(p.x - 5, mid);
      ctx.lineTo(p.x - 2.5, mid - p.a);
      ctx.lineTo(p.x, mid + p.a * 0.55);
      ctx.lineTo(p.x + 2.5, mid - p.a * 0.2);
      ctx.lineTo(p.x + 4, mid);
      x = p.x + 4;
    }
    ctx.lineTo(W, mid);
    ctx.stroke();

    // wormsign
    if (worm && worm.visible) {
      this.wormsign.classList.add('show');
      this.wsDist.textContent = `${Math.round(worm.distance)} m`;
      this.wsArrow.style.transform = `rotate(${worm.screenAngle}rad)`;
    } else {
      this.wormsign.classList.remove('show');
    }
  }
}
