(function () {
const STORAGE_KEY = 'kanyon_parvozi_best_v2';
const WORLD_W = 1280;
const WORLD_H = 720;

const dom = {
  stage: document.getElementById('arena-stage'),
  canvas: document.getElementById('game-canvas'),
  hpPips: Array.from(document.querySelectorAll('.hp-pip')),
  shieldTag: document.getElementById('hud-shield-tag'),
  dashGhost: document.getElementById('dash-bar-ghost'),
  dashFill: document.getElementById('dash-bar-fill'),
  empLabel: document.getElementById('emp-bar-label'),
  empFill: document.getElementById('emp-bar-fill'),
  buffSlow: document.getElementById('buff-slow'),
  buffMagnet: document.getElementById('buff-magnet'),
  waveBanner: document.getElementById('wave-banner'),
  waveBannerKicker: document.getElementById('wave-banner-kicker'),
  waveBannerTitle: document.getElementById('wave-banner-title'),
  bossHud: document.getElementById('boss-hud'),
  bossHpText: document.getElementById('boss-hp-text'),
  bossBarGhost: document.getElementById('boss-bar-ghost'),
  bossBarFill: document.getElementById('boss-bar-fill'),
  hudScore: document.getElementById('hud-score'),
  hudBest: document.getElementById('hud-best'),
  hudWave: document.getElementById('hud-wave'),
  hudComboWrap: document.getElementById('hud-combo-wrap'),
  hudCombo: document.getElementById('hud-combo'),
  btnSound: document.getElementById('btn-sound'),
  iconSoundOn: document.getElementById('icon-sound-on'),
  iconSoundOff: document.getElementById('icon-sound-off'),
  btnPause: document.getElementById('btn-pause'),
  btnRestart: document.getElementById('btn-restart'),
  touchBtns: Array.from(document.querySelectorAll('[data-dir]')),
  touchDash: document.getElementById('touch-dash'),
  touchEmp: document.getElementById('touch-emp'),
  titleOverlay: document.getElementById('title-overlay'),
  btnStart: document.getElementById('btn-start-game'),
  modeStandard: document.getElementById('mode-standard'),
  modeHard: document.getElementById('mode-hard'),
  titleBestLine: document.getElementById('title-best-line'),
  titleBestVal: document.getElementById('title-best-val'),
  statusOverlay: document.getElementById('status-overlay'),
  statusKicker: document.getElementById('status-kicker'),
  statusTitle: document.getElementById('status-title'),
  statusDesc: document.getElementById('status-desc'),
  ssScore: document.getElementById('ss-score'),
  ssBest: document.getElementById('ss-best'),
  ssExtraLbl: document.getElementById('ss-extra-lbl'),
  ssExtraVal: document.getElementById('ss-extra-val'),
  btnStatusPrimary: document.getElementById('btn-status-primary'),
  btnStatusSecondary: document.getElementById('btn-status-secondary'),
  btnStatusMenu: document.getElementById('btn-status-menu'),
};

const ctx = dom.canvas.getContext('2d');

class SynthAudio {
  constructor() {
    this.enabled = true;
    this.unlocked = false;
    this.ctx = null;
  }

  unlock() {
    this.unlocked = true;
    if (!this.enabled) return;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  ensure() {
    if (!this.enabled || !this.unlocked) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  tone(freq, dur = 0.09, type = 'triangle', vol = 0.08, slideTo = null) {
    const c = this.ensure();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    const jitter = 1 + (Math.random() - 0.5) * 0.08;
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(45, freq * jitter), now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + dur);
    }
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + dur);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + dur + 0.015);
  }

  crystal(combo = 1, golden = false) {
    const base = (golden ? 680 : 480) + Math.min(combo, 10) * 52;
    this.tone(base, 0.1, 'triangle', 0.09, base * 1.32);
    if (golden) {
      setTimeout(() => this.tone(base * 1.5, 0.14, 'sine', 0.08, base * 1.85), 55);
    }
  }

  graze() {
    this.tone(860, 0.07, 'sine', 0.055, 1180);
  }

  dash() {
    this.tone(300, 0.14, 'sawtooth', 0.055, 760);
  }

  telegraph() {
    this.tone(320, 0.22, 'sine', 0.045, 590);
  }

  emp() {
    this.tone(180, 0.34, 'sawtooth', 0.12, 48);
    this.tone(620, 0.26, 'triangle', 0.085, 190);
  }

  parry() {
    this.tone(540, 0.1, 'square', 0.06, 980);
  }

  powerup() {
    [520, 660, 880].forEach((f, idx) => {
      setTimeout(() => this.tone(f, 0.12, 'triangle', 0.075), idx * 55);
    });
  }

  shieldBreak() {
    this.tone(420, 0.18, 'triangle', 0.1, 140);
  }

  hurt() {
    this.tone(170, 0.24, 'sawtooth', 0.12, 58);
  }

  waveUp() {
    [440, 554, 659, 880].forEach((f, idx) => {
      setTimeout(() => this.tone(f, 0.14, 'triangle', 0.08), idx * 65);
    });
  }

  defeat() {
    [320, 240, 170, 110].forEach((f, idx) => {
      setTimeout(() => this.tone(f, 0.18, 'sawtooth', 0.085), idx * 85);
    });
  }
}

const sfx = new SynthAudio();

let bestScore = 0;
try {
  bestScore = Math.max(0, Number(localStorage.getItem(STORAGE_KEY)) || 0);
} catch {
  bestScore = 0;
}

function saveBest(val) {
  if (val > bestScore) {
    bestScore = Math.round(val);
    try {
      localStorage.setItem(STORAGE_KEY, String(bestScore));
    } catch {
    }
  }
  dom.hudBest.textContent = formatNum(bestScore);
  if (bestScore > 0) {
    dom.titleBestLine.hidden = false;
    dom.titleBestVal.textContent = formatNum(bestScore);
  }
}

function formatNum(n) {
  return Math.round(n).toLocaleString('uz-UZ');
}

const PARTICLE_CAP = 220;
const particles = Array.from({ length: PARTICLE_CAP }, () => ({
  active: false,
  x: 0,
  y: 0,
  vx: 0,
  vy: 0,
  life: 0,
  maxLife: 1,
  size: 3,
  color: '#8B5CF6',
}));
let particleCursor = 0;

function resetParticles() {
  for (let i = 0; i < PARTICLE_CAP; i += 1) particles[i].active = false;
}

function spawnParticles(x, y, count, color, speed = 220, sizeBase = 3) {
  for (let i = 0; i < count; i += 1) {
    const p = particles[particleCursor];
    particleCursor = (particleCursor + 1) % PARTICLE_CAP;
    const ang = Math.random() * Math.PI * 2;
    const mag = speed * (0.3 + Math.random() * 0.85);
    p.active = true;
    p.x = x;
    p.y = y;
    p.vx = Math.cos(ang) * mag;
    p.vy = Math.sin(ang) * mag;
    p.maxLife = 0.24 + Math.random() * 0.36;
    p.life = p.maxLife;
    p.size = sizeBase + Math.random() * 3.5;
    p.color = color;
  }
}

const RING_CAP = 14;
const rings = Array.from({ length: RING_CAP }, () => ({
  active: false,
  x: 0,
  y: 0,
  r: 0,
  maxR: 120,
  life: 0,
  maxLife: 0.4,
  color: '#8B5CF6',
  width: 3,
}));
let ringCursor = 0;

function resetRings() {
  for (let i = 0; i < RING_CAP; i += 1) rings[i].active = false;
}

function spawnRing(x, y, maxR, color, maxLife = 0.42, width = 3) {
  const r = rings[ringCursor];
  ringCursor = (ringCursor + 1) % RING_CAP;
  r.active = true;
  r.x = x;
  r.y = y;
  r.r = 10;
  r.maxR = maxR;
  r.life = maxLife;
  r.maxLife = maxLife;
  r.color = color;
  r.width = width;
}

const POPUP_CAP = 28;
const popups = Array.from({ length: POPUP_CAP }, () => ({
  active: false,
  x: 0,
  y: 0,
  text: '',
  color: '#E8DCC4',
  life: 0,
  maxLife: 0.85,
  scale: 1,
}));
let popupCursor = 0;

function resetPopups() {
  for (let i = 0; i < POPUP_CAP; i += 1) popups[i].active = false;
}

function spawnPopup(x, y, text, color = '#E8DCC4', scale = 1) {
  const pop = popups[popupCursor];
  popupCursor = (popupCursor + 1) % POPUP_CAP;
  pop.active = true;
  pop.x = x;
  pop.y = y;
  pop.text = text;
  pop.color = color;
  pop.maxLife = 0.85;
  pop.life = pop.maxLife;
  pop.scale = scale;
}

const TRAIL_CAP = 10;
const ghostTrail = Array.from({ length: TRAIL_CAP }, () => ({
  active: false,
  x: 0,
  y: 0,
  angle: 0,
  alpha: 0,
}));
let trailCursor = 0;

function resetTrails() {
  for (let i = 0; i < TRAIL_CAP; i += 1) ghostTrail[i].active = false;
}

function pushGhost(x, y, angle) {
  const g = ghostTrail[trailCursor];
  trailCursor = (trailCursor + 1) % TRAIL_CAP;
  g.active = true;
  g.x = x;
  g.y = y;
  g.angle = angle;
  g.alpha = 0.72;
}

const canvasBounds = { left: 0, top: 0, width: WORLD_W, height: WORLD_H };

function updateCanvasBounds() {
  const rect = dom.canvas.getBoundingClientRect();
  canvasBounds.left = rect.left;
  canvasBounds.top = rect.top;
  canvasBounds.width = Math.max(1, rect.width);
  canvasBounds.height = Math.max(1, rect.height);
}

function screenToWorld(clientX, clientY) {
  return {
    x: ((clientX - canvasBounds.left) / canvasBounds.width) * WORLD_W,
    y: ((clientY - canvasBounds.top) / canvasBounds.height) * WORLD_H,
  };
}

const input = {
  held: new Set(),
  dashBuffer: 0,
  empBuffer: 0,
  touchDirs: new Set(),
};

const game = {
  state: 'title',
  hardMode: false,
  time: 0,
  score: 0,
  crystalsCollected: 0,
  wave: 1,
  waveCrystals: 0,
  waveTarget: 7,
  combo: 0,
  comboTimer: 0,
  hitstop: 0,
  trauma: 0,
  defeatDelay: 0,
  bannerTimer: 0,
  nextId: 1,
  spawnTimer: 0.9,
  powerupTimer: 9.5,
  graceTimer: 2.0,
  player: {
    x: WORLD_W * 0.5,
    y: WORLD_H * 0.5,
    vx: 0,
    vy: 0,
    angle: 0,
    r: 16,
    hp: 3,
    maxHp: 3,
    shield: false,
    invuln: 0,
    dashTimer: 0,
    dashCd: 0,
    dashMaxCd: 1.55,
    empCharge: 0,
    slowTimer: 0,
    magnetTimer: 0,
    scaleX: 1,
    scaleY: 1,
    hitFlash: 0,
    ghostTick: 0,
  },
  crystals: [],
  powerups: [],
  enemies: [],
  bolts: [],
  lances: [],
  ambientAngle: 0,
};

function setAppState(next) {
  game.state = next;
  document.body.dataset.state = next;
}

function getWaveParams(wave, hard) {
  const w = Math.max(1, wave);
  const hardBonus = hard ? 0.22 : 0;
  return {
    isBossWave: w % 3 === 0,
    maxEnemies: Math.min(18, 4 + w * 2 + (hard ? 2 : 0)),
    spawnInterval: Math.max(0.55, 1.72 - w * 0.11 - (hard ? 0.2 : 0)),
    speedMult: 1 + (w - 1) * 0.09 + hardBonus,
    targetCrystals: 5 + w * 2,
  };
}

function spawnCrystal(kind = 'normal') {
  const pad = 74;
  let x = pad + Math.random() * (WORLD_W - pad * 2);
  let y = pad + Math.random() * (WORLD_H - pad * 2);
  for (let tries = 0; tries < 8; tries += 1) {
    const dx = x - game.player.x;
    const dy = y - game.player.y;
    if (dx * dx + dy * dy > 140 * 140) break;
    x = pad + Math.random() * (WORLD_W - pad * 2);
    y = pad + Math.random() * (WORLD_H - pad * 2);
  }
  game.crystals.push({
    id: game.nextId++,
    x,
    y,
    r: kind === 'overload' ? 16 : kind === 'golden' ? 15 : 13,
    kind,
    pulse: Math.random() * Math.PI * 2,
    age: 0,
  });
}

function spawnPowerup() {
  const types = ['shield', 'slow', 'magnet'];
  const kind = types[Math.floor(Math.random() * types.length)];
  const pad = 95;
  game.powerups.push({
    id: game.nextId++,
    x: pad + Math.random() * (WORLD_W - pad * 2),
    y: pad + Math.random() * (WORLD_H - pad * 2),
    r: 17,
    kind,
    life: 11,
    pulse: 0,
  });
}

function pickEdgeSpawn() {
  const side = Math.floor(Math.random() * 4);
  const margin = 36;
  if (side === 0) return { x: margin + Math.random() * (WORLD_W - margin * 2), y: -24 };
  if (side === 1) return { x: WORLD_W + 24, y: margin + Math.random() * (WORLD_H - margin * 2) };
  if (side === 2) return { x: margin + Math.random() * (WORLD_W - margin * 2), y: WORLD_H + 24 };
  return { x: -24, y: margin + Math.random() * (WORLD_H - margin * 2) };
}

function spawnEnemy(forcedKind = null) {
  const cfg = getWaveParams(game.wave, game.hardMode);
  const pos = pickEdgeSpawn();
  let kind = forcedKind;
  if (!kind) {
    const roll = Math.random();
    if (game.wave === 1) {
      kind = roll < 0.62 ? 'chaser' : 'orbiter';
    } else if (game.wave === 2) {
      kind = roll < 0.4 ? 'chaser' : roll < 0.72 ? 'charger' : 'orbiter';
    } else {
      kind = roll < 0.32 ? 'chaser' : roll < 0.58 ? 'charger' : roll < 0.8 ? 'orbiter' : 'mine';
    }
  }

  if (kind === 'boss') {
    const bossHp = 5 + Math.floor(game.wave / 3) * 2 + (game.hardMode ? 2 : 0);
    game.enemies.push({
      id: game.nextId++,
      kind: 'boss',
      x: WORLD_W * 0.5,
      y: -60,
      vx: 0,
      vy: 0,
      r: 36,
      hp: bossHp,
      maxHp: bossHp,
      rot: 0,
      phase: 'enter',
      phaseTimer: 1.4,
      aimX: game.player.x,
      aimY: game.player.y,
      hitFlash: 0,
      grazed: false,
      koTimer: 0,
      speed: 145 * cfg.speedMult,
    });
    spawnCrystal('overload');
    showWaveBanner(`TO‘LQIN ${String(game.wave).padStart(2, '0')}`, 'KANYON BOSSI KELDI');
    return;
  }

  if (kind === 'mine') {
    const pad = 120;
    const mx = pad + Math.random() * (WORLD_W - pad * 2);
    const my = pad + Math.random() * (WORLD_H - pad * 2);
    game.enemies.push({
      id: game.nextId++,
      kind: 'mine',
      x: mx,
      y: my,
      vx: 0,
      vy: 0,
      r: 17,
      hp: 1,
      maxHp: 1,
      rot: 0,
      phase: 'arming',
      phaseTimer: 2.2,
      hitFlash: 0,
      grazed: false,
      koTimer: 0,
      speed: 0,
    });
    spawnRing(mx, my, 46, '#E8DCC4', 0.45, 2);
    return;
  }

  const baseSpeed = kind === 'chaser' ? 142 : kind === 'charger' ? 128 : 138;
  game.enemies.push({
    id: game.nextId++,
    kind,
    x: pos.x,
    y: pos.y,
    vx: 0,
    vy: 0,
    r: kind === 'charger' ? 16 : 15,
    hp: 1,
    maxHp: 1,
    rot: 0,
    orbitAngle: Math.random() * Math.PI * 2,
    orbitDist: 195 + Math.random() * 55,
    phase: 'seek',
    phaseTimer: 1.5 + Math.random() * 1.4,
    aimX: game.player.x,
    aimY: game.player.y,
    hitFlash: 0,
    grazed: false,
    koTimer: 0,
    speed: baseSpeed * cfg.speedMult,
  });
}

function showWaveBanner(kicker, title) {
  dom.waveBannerKicker.textContent = kicker;
  dom.waveBannerTitle.textContent = title;
  dom.waveBanner.hidden = false;
  game.bannerTimer = 2.4;
}

function initAmbientTitleScene() {
  resetParticles();
  resetRings();
  resetPopups();
  resetTrails();
  game.crystals = [];
  game.powerups = [];
  game.enemies = [];
  game.bolts = [];
  game.lances = [];
  game.player.x = WORLD_W * 0.5;
  game.player.y = WORLD_H * 0.5;
  game.player.vx = 0;
  game.player.vy = 0;
  game.player.angle = 0;
  game.player.shield = false;
  game.player.invuln = 0;
  game.player.dashTimer = 0;
  game.player.scaleX = 1;
  game.player.scaleY = 1;
  for (let i = 0; i < 4; i += 1) spawnCrystal(i === 0 ? 'golden' : 'normal');
  for (let i = 0; i < 4; i += 1) spawnEnemy(i % 2 === 0 ? 'chaser' : 'orbiter');
}

function resetRun() {
  resetParticles();
  resetRings();
  resetPopups();
  resetTrails();
  input.held.clear();
  input.touchDirs.clear();
  input.dashBuffer = 0;
  input.empBuffer = 0;

  game.time = 0;
  game.score = 0;
  game.crystalsCollected = 0;
  game.wave = 1;
  game.waveCrystals = 0;
  game.waveTarget = getWaveParams(1, game.hardMode).targetCrystals;
  game.combo = 0;
  game.comboTimer = 0;
  game.hitstop = 0;
  game.trauma = 0;
  game.defeatDelay = 0;
  game.spawnTimer = 1.1;
  game.powerupTimer = 9.0;
  game.graceTimer = 2.2;

  const p = game.player;
  p.x = WORLD_W * 0.5;
  p.y = WORLD_H * 0.52;
  p.vx = 0;
  p.vy = 0;
  p.angle = 0;
  p.hp = 3;
  p.maxHp = 3;
  p.shield = false;
  p.invuln = 1.2;
  p.dashTimer = 0;
  p.dashCd = 0;
  p.empCharge = 25;
  p.slowTimer = 0;
  p.magnetTimer = 0;
  p.scaleX = 1;
  p.scaleY = 1;
  p.hitFlash = 0;

  game.crystals = [];
  game.powerups = [];
  game.enemies = [];
  game.bolts = [];
  game.lances = [];

  spawnCrystal('normal');
  spawnCrystal('normal');
  spawnCrystal('normal');
  spawnEnemy('chaser');
  spawnEnemy('orbiter');

  hudCache.timer = 0;
  syncHud(true);
  showWaveBanner('TO‘LQIN 01', game.hardMode ? 'QATTIQ REJIM' : 'KANYON OCHILDI');
}

function startRun() {
  if (document.activeElement instanceof HTMLElement) {
    document.activeElement.blur();
  }
  dom.titleOverlay.hidden = true;
  dom.statusOverlay.hidden = true;
  resetRun();
  setAppState('playing');
  sfx.waveUp();
}

function pauseRun() {
  if (game.state !== 'playing') return;
  input.held.clear();
  input.touchDirs.clear();
  setAppState('paused');
  dom.statusKicker.textContent = 'PAUZA';
  dom.statusTitle.textContent = 'Parvoz to‘xtatildi';
  dom.statusDesc.textContent = 'Nafas rostlang va istalgan vaqtda davom eting.';
  dom.ssScore.textContent = formatNum(game.score);
  dom.ssBest.textContent = formatNum(Math.max(bestScore, game.score));
  dom.ssExtraLbl.textContent = 'To‘lqin · Kristall';
  dom.ssExtraVal.textContent = `${String(game.wave).padStart(2, '0')} · ${game.crystalsCollected}`;
  dom.btnStatusPrimary.textContent = 'Davom etish';
  dom.btnStatusSecondary.hidden = false;
  dom.statusOverlay.hidden = false;
}

function resumeRun() {
  if (game.state !== 'paused') return;
  if (document.activeElement instanceof HTMLElement) {
    document.activeElement.blur();
  }
  input.held.clear();
  dom.statusOverlay.hidden = true;
  setAppState('playing');
}

function finishGameOver() {
  const finalScore = Math.round(game.score);
  saveBest(finalScore);
  setAppState('gameover');
  dom.statusKicker.textContent = 'PARVOZ YAKUNLANDI';
  dom.statusTitle.textContent = finalScore >= bestScore && finalScore > 0 ? 'Yangi rekord!' : 'Kanyon sinovi tugadi';
  dom.statusDesc.textContent = `Siz ${game.wave}-to‘lqingacha yetib bordingiz va ${game.crystalsCollected} ta kristal yig‘dingiz.`;
  dom.ssScore.textContent = formatNum(finalScore);
  dom.ssBest.textContent = formatNum(bestScore);
  dom.ssExtraLbl.textContent = 'To‘lqin · Kristall';
  dom.ssExtraVal.textContent = `${String(game.wave).padStart(2, '0')} · ${game.crystalsCollected}`;
  dom.btnStatusPrimary.textContent = 'Qayta o‘ynash';
  dom.btnStatusSecondary.hidden = true;
  dom.statusOverlay.hidden = false;
}

function returnToTitle() {
  dom.statusOverlay.hidden = true;
  dom.titleOverlay.hidden = false;
  dom.bossHud.hidden = true;
  dom.waveBanner.hidden = true;
  initAmbientTitleScene();
  setAppState('title');
}

const hudCache = {
  hp: -1,
  shield: null,
  slow: null,
  magnet: null,
  dashPct: -1,
  empPct: -1,
  empReady: null,
  score: -1,
  best: -1,
  wave: -1,
  combo: -1,
  bossPct: -1,
  bossVisible: null,
  timer: 0,
};

function syncHud(force = false) {
  const p = game.player;

  if (force || hudCache.hp !== p.hp) {
    hudCache.hp = p.hp;
    dom.hpPips.forEach((pip, idx) => {
      const full = idx < p.hp;
      pip.classList.toggle('is-full', full);
      pip.classList.toggle('is-empty', !full);
    });
  }

  const hasShield = Boolean(p.shield);
  if (force || hudCache.shield !== hasShield) {
    hudCache.shield = hasShield;
    dom.shieldTag.hidden = !hasShield;
  }

  const hasSlow = p.slowTimer > 0;
  if (force || hudCache.slow !== hasSlow) {
    hudCache.slow = hasSlow;
    dom.buffSlow.hidden = !hasSlow;
  }

  const hasMagnet = p.magnetTimer > 0;
  if (force || hudCache.magnet !== hasMagnet) {
    hudCache.magnet = hasMagnet;
    dom.buffMagnet.hidden = !hasMagnet;
  }

  const dashPct = Math.round(Math.max(0, Math.min(1, 1 - p.dashCd / p.dashMaxCd)) * 50) * 2;
  if (force || hudCache.dashPct !== dashPct) {
    hudCache.dashPct = dashPct;
    const scale = (dashPct / 100).toFixed(2);
    dom.dashFill.style.transform = `scaleX(${scale})`;
    dom.dashGhost.style.transform = `scaleX(${scale})`;
  }

  const empPct = Math.round(Math.max(0, Math.min(100, p.empCharge)));
  const empReady = empPct >= 100;
  if (force || hudCache.empPct !== empPct || hudCache.empReady !== empReady) {
    hudCache.empPct = empPct;
    hudCache.empReady = empReady;
    dom.empFill.style.transform = `scaleX(${(empPct / 100).toFixed(2)})`;
    dom.empFill.classList.toggle('is-ready', empReady);
    dom.empLabel.classList.toggle('is-ready', empReady);
    dom.empLabel.textContent = empReady ? 'E · IMPULS TAYYOR!' : `E · IMPULS ${empPct}%`;
  }

  const roundedScore = Math.round(game.score);
  if (force || hudCache.score !== roundedScore) {
    hudCache.score = roundedScore;
    dom.hudScore.textContent = formatNum(roundedScore);
  }

  const shownBest = Math.round(Math.max(bestScore, game.score));
  if (force || hudCache.best !== shownBest) {
    hudCache.best = shownBest;
    dom.hudBest.textContent = formatNum(shownBest);
  }

  if (force || hudCache.wave !== game.wave) {
    hudCache.wave = game.wave;
    dom.hudWave.textContent = String(game.wave).padStart(2, '0');
  }

  const comboKey = game.combo >= 2 ? game.combo : 0;
  if (force || hudCache.combo !== comboKey) {
    hudCache.combo = comboKey;
    if (comboKey >= 2) {
      dom.hudComboWrap.hidden = false;
      dom.hudCombo.textContent = `×${comboKey}`;
    } else {
      dom.hudComboWrap.hidden = true;
    }
  }

  const activeBoss = game.enemies.find((e) => e.kind === 'boss' && e.koTimer <= 0);
  const bossVisible = Boolean(activeBoss);
  if (force || hudCache.bossVisible !== bossVisible) {
    hudCache.bossVisible = bossVisible;
    dom.bossHud.hidden = !bossVisible;
  }
  if (activeBoss) {
    const bossPct = Math.round(Math.max(0, activeBoss.hp / activeBoss.maxHp) * 100);
    if (force || hudCache.bossPct !== bossPct) {
      hudCache.bossPct = bossPct;
      const ratioStr = (bossPct / 100).toFixed(2);
      dom.bossBarFill.style.transform = `scaleX(${ratioStr})`;
      dom.bossBarGhost.style.transform = `scaleX(${ratioStr})`;
      dom.bossHpText.textContent = `${bossPct}%`;
    }
  }
}

function triggerDash() {
  const p = game.player;
  if (p.dashCd > 0) return false;
  let dirX = Math.cos(p.angle);
  let dirY = Math.sin(p.angle);
  const move = readMoveIntent();
  if (move.x !== 0 || move.y !== 0) {
    dirX = move.x;
    dirY = move.y;
    p.angle = Math.atan2(dirY, dirX);
  }
  p.dashTimer = 0.24;
  p.dashCd = p.dashMaxCd;
  p.invuln = Math.max(p.invuln, 0.34);
  p.vx = dirX * 790;
  p.vy = dirY * 790;
  p.scaleX = 1.38;
  p.scaleY = 0.72;
  spawnRing(p.x, p.y, 68, '#E8DCC4', 0.28, 2.5);
  spawnParticles(p.x, p.y, 12, '#8B5CF6', 240, 3);
  sfx.dash();
  return true;
}

function triggerEmp() {
  const p = game.player;
  if (p.empCharge < 100) return false;
  p.empCharge = 0;
  p.invuln = Math.max(p.invuln, 0.45);
  game.hitstop = 0.06;
  game.trauma = Math.min(1, game.trauma + 0.65);

  const blastR = 320;
  spawnRing(p.x, p.y, blastR, '#8B5CF6', 0.48, 6);
  spawnRing(p.x, p.y, blastR * 0.72, '#E8DCC4', 0.36, 3);
  spawnParticles(p.x, p.y, 34, '#8B5CF6', 380, 4.2);
  sfx.emp();

  let kills = 0;
  game.enemies.forEach((e) => {
    if (e.koTimer > 0) return;
    const dx = e.x - p.x;
    const dy = e.y - p.y;
    if (dx * dx + dy * dy <= blastR * blastR) {
      if (e.kind === 'boss') {
        damageBoss(e, 2, 'IMPULS ZARBA!');
      } else {
        koEnemy(e, p.x, p.y, 120);
        kills += 1;
      }
    }
  });

  game.bolts = game.bolts.filter((b) => {
    const dx = b.x - p.x;
    const dy = b.y - p.y;
    if (dx * dx + dy * dy <= blastR * blastR) {
      spawnParticles(b.x, b.y, 4, '#C4B0FD', 140, 2);
      return false;
    }
    return true;
  });

  if (kills > 0) {
    spawnPopup(p.x, p.y - 34, `IMPULS ×${kills}!`, '#C4B0FD', 1.25);
  }
  return true;
}

function koEnemy(e, fromX, fromY, pts) {
  if (e.koTimer > 0) return;
  e.koTimer = 0.34;
  const ang = Math.atan2(e.y - fromY, e.x - fromX);
  e.vx = Math.cos(ang) * 320;
  e.vy = Math.sin(ang) * 320;
  e.hitFlash = 0.14;
  game.score += pts;
  spawnParticles(e.x, e.y, 14, '#E8DCC4', 240, 3.2);
  spawnPopup(e.x, e.y - 10, `+${pts}`, '#C4B0FD', 1);
}

function damageBoss(boss, amount, label) {
  if (boss.koTimer > 0) return;
  boss.hp = Math.max(0, boss.hp - amount);
  boss.hitFlash = 0.14;
  game.hitstop = 0.045;
  game.trauma = Math.min(1, game.trauma + 0.4);
  spawnParticles(boss.x, boss.y, 20, '#8B5CF6', 290, 4);
  if (boss.hp <= 0) {
    boss.koTimer = 0.55;
    game.score += 500;
    game.trauma = 0.9;
    spawnRing(boss.x, boss.y, 220, '#E8DCC4', 0.55, 5);
    spawnRing(boss.x, boss.y, 160, '#8B5CF6', 0.45, 4);
    spawnParticles(boss.x, boss.y, 44, '#E8DCC4', 360, 4.5);
    spawnPopup(boss.x, boss.y - 24, 'BOSS MAG‘LUB! +500', '#E8DCC4', 1.35);
    if (game.player.hp < game.player.maxHp) {
      game.player.hp += 1;
      spawnPopup(game.player.x, game.player.y - 26, '+1 JON', '#C4B0FD', 1.15);
    }
    sfx.waveUp();
  } else {
    game.score += 150;
    spawnPopup(boss.x, boss.y - 26, label, '#E8DCC4', 1.1);
    sfx.parry();
  }
}

function hitPlayer(sourceX, sourceY) {
  const p = game.player;
  if (p.invuln > 0 || game.defeatDelay > 0) return;

  if (p.shield) {
    p.shield = false;
    p.invuln = 0.95;
    game.hitstop = 0.045;
    game.trauma = Math.min(1, game.trauma + 0.42);
    spawnRing(p.x, p.y, 110, '#E8DCC4', 0.38, 4);
    spawnParticles(p.x, p.y, 18, '#E8DCC4', 260, 3.5);
    spawnPopup(p.x, p.y - 24, 'QALQON HIMOYALADI', '#E8DCC4', 1.05);
    sfx.shieldBreak();
    return;
  }

  p.hp = Math.max(0, p.hp - 1);
  p.invuln = 1.25;
  p.hitFlash = 0.14;
  game.combo = 0;
  game.comboTimer = 0;
  game.hitstop = 0.055;
  game.trauma = Math.min(1, game.trauma + 0.65);

  const knockAng = Math.atan2(p.y - sourceY, p.x - sourceX);
  p.vx = Math.cos(knockAng) * 360;
  p.vy = Math.sin(knockAng) * 360;

  const pip = dom.hpPips[p.hp];
  if (pip) {
    pip.classList.add('is-hurt');
    setTimeout(() => pip.classList.remove('is-hurt'), 260);
  }

  spawnRing(p.x, p.y, 90, '#8B5CF6', 0.35, 3);
  spawnParticles(p.x, p.y, 24, '#E8DCC4', 280, 3.8);
  sfx.hurt();

  if (p.hp <= 0) {
    game.defeatDelay = 0.55;
    spawnRing(p.x, p.y, 180, '#8B5CF6', 0.55, 5);
    spawnParticles(p.x, p.y, 40, '#8B5CF6', 340, 4.5);
    sfx.defeat();
  }
}

function advanceWave() {
  game.wave += 1;
  game.waveCrystals = 0;
  const cfg = getWaveParams(game.wave, game.hardMode);
  game.waveTarget = cfg.targetCrystals;
  game.score += 180;
  sfx.waveUp();

  if (cfg.isBossWave) {
    spawnEnemy('boss');
  } else {
    showWaveBanner(`TO‘LQIN ${String(game.wave).padStart(2, '0')}`, 'TEZLIK VA DRONLAR OSHDI');
    spawnCrystal('golden');
  }
}

function readMoveIntent() {
  let x = 0;
  let y = 0;
  if (input.held.has('ArrowLeft') || input.held.has('KeyA') || input.touchDirs.has('left')) x -= 1;
  if (input.held.has('ArrowRight') || input.held.has('KeyD') || input.touchDirs.has('right')) x += 1;
  if (input.held.has('ArrowUp') || input.held.has('KeyW') || input.touchDirs.has('up')) y -= 1;
  if (input.held.has('ArrowDown') || input.held.has('KeyS') || input.touchDirs.has('down')) y += 1;
  const len = Math.hypot(x, y);
  if (len > 0) {
    x /= len;
    y /= len;
  }
  return { x, y };
}

function updateAmbientTitle(dt) {
  game.ambientAngle += dt * 0.62;
  const p = game.player;
  const tx = WORLD_W * 0.5 + Math.cos(game.ambientAngle) * 290;
  const ty = WORLD_H * 0.5 + Math.sin(game.ambientAngle * 1.45) * 165;
  const dx = tx - p.x;
  const dy = ty - p.y;
  p.vx += (dx * 3.1 - p.vx) * Math.min(1, dt * 6);
  p.vy += (dy * 3.1 - p.vy) * Math.min(1, dt * 6);
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.angle = Math.atan2(p.vy, p.vx);

  game.crystals.forEach((c) => {
    c.pulse += dt * 3.6;
  });

  game.enemies.forEach((e, idx) => {
    e.rot += dt * 1.8;
    const ang = game.ambientAngle * 0.7 + idx * 1.6;
    const gx = WORLD_W * 0.5 + Math.cos(ang) * (360 + idx * 35);
    const gy = WORLD_H * 0.5 + Math.sin(ang * 1.2) * (200 + idx * 20);
    e.x += (gx - e.x) * Math.min(1, dt * 1.6);
    e.y += (gy - e.y) * Math.min(1, dt * 1.6);
  });
}

function updatePlaying(dt) {
  if (game.bannerTimer > 0) {
    game.bannerTimer -= dt;
    if (game.bannerTimer <= 0) dom.waveBanner.hidden = true;
  }

  if (game.defeatDelay > 0) {
    game.defeatDelay -= dt;
    if (game.defeatDelay <= 0) {
      finishGameOver();
    }
    return;
  }

  const p = game.player;
  game.time += dt;
  game.score += dt * (game.hardMode ? 18 : 12);

  if (game.graceTimer > 0) game.graceTimer = Math.max(0, game.graceTimer - dt);
  if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);
  if (p.dashCd > 0) p.dashCd = Math.max(0, p.dashCd - dt);
  if (p.slowTimer > 0) p.slowTimer = Math.max(0, p.slowTimer - dt);
  if (p.magnetTimer > 0) p.magnetTimer = Math.max(0, p.magnetTimer - dt);
  if (p.hitFlash > 0) p.hitFlash = Math.max(0, p.hitFlash - dt);

  if (game.combo > 0) {
    game.comboTimer -= dt;
    if (game.comboTimer <= 0) {
      game.combo = 0;
    }
  }

  if (input.dashBuffer > 0) {
    input.dashBuffer = Math.max(0, input.dashBuffer - dt);
    if (triggerDash()) input.dashBuffer = 0;
  }
  if (input.empBuffer > 0) {
    input.empBuffer = Math.max(0, input.empBuffer - dt);
    if (triggerEmp()) input.empBuffer = 0;
  }

  const move = readMoveIntent();
  if (p.dashTimer > 0) {
    p.dashTimer -= dt;
    p.ghostTick -= dt;
    if (p.ghostTick <= 0) {
      p.ghostTick = 0.032;
      pushGhost(p.x, p.y, p.angle);
    }
    p.vx *= Math.pow(0.28, dt);
    p.vy *= Math.pow(0.28, dt);
  } else {
    const topSpeed = 355;
    const accel = 1850;
    if (move.x !== 0 || move.y !== 0) {
      p.vx += move.x * accel * dt;
      p.vy += move.y * accel * dt;
      const spd = Math.hypot(p.vx, p.vy);
      if (spd > topSpeed) {
        p.vx = (p.vx / spd) * topSpeed;
        p.vy = (p.vy / spd) * topSpeed;
      }
      const targetAngle = Math.atan2(p.vy, p.vx);
      let diff = targetAngle - p.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      p.angle += diff * Math.min(1, dt * 15);
    } else {
      const drag = Math.pow(0.008, dt);
      p.vx *= drag;
      p.vy *= drag;
    }
  }

  p.scaleX += (1 - p.scaleX) * Math.min(1, dt * 10);
  p.scaleY += (1 - p.scaleY) * Math.min(1, dt * 10);

  p.x = Math.max(26, Math.min(WORLD_W - 26, p.x + p.vx * dt));
  p.y = Math.max(26, Math.min(WORLD_H - 26, p.y + p.vy * dt));

  const enemyTimeScale = p.slowTimer > 0 ? 0.38 : 1;
  const eDt = dt * enemyTimeScale;

  const cfg = getWaveParams(game.wave, game.hardMode);
  const liveEnemies = game.enemies.filter((e) => e.koTimer <= 0).length;
  game.spawnTimer -= dt;
  if (game.spawnTimer <= 0 && liveEnemies < cfg.maxEnemies) {
    spawnEnemy();
    game.spawnTimer = cfg.spawnInterval;
  }

  game.powerupTimer -= dt;
  if (game.powerupTimer <= 0 && game.powerups.length < 2) {
    spawnPowerup();
    game.powerupTimer = 11 + Math.random() * 4;
  }

  for (let i = game.crystals.length - 1; i >= 0; i -= 1) {
    const c = game.crystals[i];
    c.pulse += dt * 4.6;
    c.age += dt;
    const dx = p.x - c.x;
    const dy = p.y - c.y;
    const dist = Math.hypot(dx, dy);

    if (p.magnetTimer > 0 && dist < 440 && dist > 1) {
      c.x += (dx / dist) * 440 * dt;
      c.y += (dy / dist) * 440 * dt;
    }

    if (dist < p.r + c.r + 6) {
      const golden = c.kind === 'golden';
      const overload = c.kind === 'overload';
      game.combo = Math.min(12, game.combo + 1);
      game.comboTimer = 4.2;
      const mult = 1 + (game.combo - 1) * 0.25;
      const pts = Math.round((golden ? 125 : overload ? 100 : 50) * mult);
      game.score += pts;
      game.crystalsCollected += 1;
      game.waveCrystals += 1;
      p.empCharge = Math.min(100, p.empCharge + (golden ? 32 : 18));
      p.scaleX = 1.18;
      p.scaleY = 0.88;

      spawnParticles(c.x, c.y, golden ? 18 : 10, golden ? '#E8DCC4' : '#8B5CF6', 210, 3);
      spawnRing(c.x, c.y, golden ? 64 : 44, golden ? '#E8DCC4' : '#8B5CF6', 0.3, 2);
      spawnPopup(c.x, c.y - 12, game.combo >= 2 ? `+${pts} ×${game.combo}` : `+${pts}`, golden ? '#E8DCC4' : '#C4B0FD', golden ? 1.15 : 1);
      sfx.crystal(game.combo, golden || overload);

      if (overload) {
        const boss = game.enemies.find((e) => e.kind === 'boss' && e.koTimer <= 0);
        if (boss) {
          game.lances.push({ x: c.x, y: c.y, targetId: boss.id, speed: 660 });
        }
      }

      game.crystals.splice(i, 1);

      const hasBoss = game.enemies.some((e) => e.kind === 'boss' && e.koTimer <= 0);
      if (hasBoss) {
        if (!game.crystals.some((item) => item.kind === 'overload')) {
          spawnCrystal('overload');
        }
      } else if (game.waveCrystals >= game.waveTarget) {
        advanceWave();
      }
      if (game.crystals.length < 3) {
        spawnCrystal(Math.random() < 0.16 ? 'golden' : 'normal');
      }
    }
  }

  for (let i = game.powerups.length - 1; i >= 0; i -= 1) {
    const pw = game.powerups[i];
    pw.pulse += dt * 4;
    pw.life -= dt;
    if (pw.life <= 0) {
      game.powerups.splice(i, 1);
      continue;
    }
    const dx = p.x - pw.x;
    const dy = p.y - pw.y;
    const dist = Math.hypot(dx, dy);
    if (p.magnetTimer > 0 && dist < 340 && dist > 1) {
      pw.x += (dx / dist) * 320 * dt;
      pw.y += (dy / dist) * 320 * dt;
    }
    if (dist < p.r + pw.r + 4) {
      if (pw.kind === 'shield') {
        p.shield = true;
        spawnPopup(pw.x, pw.y - 16, 'QALQON FAOLLASHDI', '#E8DCC4', 1.15);
      } else if (pw.kind === 'slow') {
        p.slowTimer = 4.8;
        spawnPopup(pw.x, pw.y - 16, 'VAQT SEKINLASHDI', '#C4B0FD', 1.15);
      } else {
        p.magnetTimer = 6.5;
        spawnPopup(pw.x, pw.y - 16, 'KRISTAL MAGNITI', '#8B5CF6', 1.15);
      }
      spawnRing(pw.x, pw.y, 76, '#E8DCC4', 0.36, 3);
      spawnParticles(pw.x, pw.y, 16, '#E8DCC4', 220, 3.2);
      sfx.powerup();
      game.powerups.splice(i, 1);
    }
  }

  for (let i = game.lances.length - 1; i >= 0; i -= 1) {
    const l = game.lances[i];
    const boss = game.enemies.find((e) => e.id === l.targetId && e.koTimer <= 0);
    if (!boss) {
      game.lances.splice(i, 1);
      continue;
    }
    const dx = boss.x - l.x;
    const dy = boss.y - l.y;
    const d = Math.hypot(dx, dy);
    if (d < boss.r + 12) {
      damageBoss(boss, 1, 'KRISTAL ZARBA!');
      game.lances.splice(i, 1);
    } else {
      l.x += (dx / d) * l.speed * dt;
      l.y += (dy / d) * l.speed * dt;
      spawnParticles(l.x, l.y, 1, '#C4B0FD', 45, 2.2);
    }
  }

  let activeChargers = game.enemies.filter((e) => e.kind === 'charger' && (e.phase === 'windup' || e.phase === 'charge') && e.koTimer <= 0).length;

  for (let i = game.enemies.length - 1; i >= 0; i -= 1) {
    const e = game.enemies[i];
    if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);

    if (e.koTimer > 0) {
      e.koTimer -= dt;
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.rot += dt * 11;
      if (e.koTimer <= 0) {
        game.enemies.splice(i, 1);
      }
      continue;
    }

    if (e.kind === 'chaser') {
      e.rot += eDt * 2.5;
      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const d = Math.max(1, Math.hypot(dx, dy));
      const tvx = (dx / d) * e.speed;
      const tvy = (dy / d) * e.speed;
      e.vx += (tvx - e.vx) * Math.min(1, eDt * 3.4);
      e.vy += (tvy - e.vy) * Math.min(1, eDt * 3.4);
      e.x += e.vx * eDt;
      e.y += e.vy * eDt;
    } else if (e.kind === 'orbiter') {
      e.rot -= eDt * 3.4;
      e.orbitAngle += eDt * 1.9;
      e.orbitDist = Math.max(85, e.orbitDist - eDt * 12);
      const tx = p.x + Math.cos(e.orbitAngle) * e.orbitDist;
      const ty = p.y + Math.sin(e.orbitAngle) * e.orbitDist;
      e.vx += ((tx - e.x) * 2.6 - e.vx) * Math.min(1, eDt * 5);
      e.vy += ((ty - e.y) * 2.6 - e.vy) * Math.min(1, eDt * 5);
      e.x += e.vx * eDt;
      e.y += e.vy * eDt;
    } else if (e.kind === 'charger') {
      e.phaseTimer -= eDt;
      if (e.phase === 'seek') {
        const dx = p.x - e.x;
        const dy = p.y - e.y;
        const d = Math.max(1, Math.hypot(dx, dy));
        e.x += (dx / d) * e.speed * 0.7 * eDt;
        e.y += (dy / d) * e.speed * 0.7 * eDt;
        e.rot = Math.atan2(dy, dx);
        if (e.phaseTimer <= 0 && activeChargers < 2 && e.x > 40 && e.x < WORLD_W - 40 && e.y > 40 && e.y < WORLD_H - 40) {
          e.phase = 'windup';
          e.phaseTimer = 0.58;
          e.aimX = p.x;
          e.aimY = p.y;
          e.rot = Math.atan2(p.y - e.y, p.x - e.x);
          activeChargers += 1;
          sfx.telegraph();
        }
      } else if (e.phase === 'windup') {
        if (e.phaseTimer <= 0) {
          e.phase = 'charge';
          e.phaseTimer = 0.72;
          const ang = e.rot;
          e.vx = Math.cos(ang) * e.speed * 4.2;
          e.vy = Math.sin(ang) * e.speed * 4.2;
          spawnParticles(e.x, e.y, 8, '#8B5CF6', 180, 2.5);
        }
      } else if (e.phase === 'charge') {
        e.x += e.vx * eDt;
        e.y += e.vy * eDt;
        if (e.phaseTimer <= 0 || e.x < 16 || e.x > WORLD_W - 16 || e.y < 16 || e.y > WORLD_H - 16) {
          e.x = Math.max(18, Math.min(WORLD_W - 18, e.x));
          e.y = Math.max(18, Math.min(WORLD_H - 18, e.y));
          e.phase = 'seek';
          e.phaseTimer = 1.6 + Math.random() * 1.1;
        }
      }
    } else if (e.kind === 'mine') {
      e.rot += eDt * 1.6;
      e.phaseTimer -= eDt;
      if (e.phaseTimer <= 0) {
        const base = Math.PI * 0.25;
        for (let k = 0; k < 4; k += 1) {
          const ang = base + k * (Math.PI * 0.5);
          game.bolts.push({
            x: e.x,
            y: e.y,
            vx: Math.cos(ang) * 235,
            vy: Math.sin(ang) * 235,
            r: 7,
            life: 3.4,
          });
        }
        spawnRing(e.x, e.y, 68, '#8B5CF6', 0.34, 2.5);
        spawnParticles(e.x, e.y, 12, '#E8DCC4', 180, 2.6);
        game.enemies.splice(i, 1);
        continue;
      }
    } else if (e.kind === 'boss') {
      e.rot += eDt * 1.2;
      e.phaseTimer -= eDt;
      if (e.phase === 'enter') {
        e.y += (150 - e.y) * Math.min(1, eDt * 2.5);
        if (e.phaseTimer <= 0) {
          e.phase = 'stalk';
          e.phaseTimer = 2.0;
        }
      } else if (e.phase === 'stalk') {
        const dx = p.x - e.x;
        const dy = p.y - e.y;
        const d = Math.max(1, Math.hypot(dx, dy));
        e.x += (dx / d) * e.speed * 0.65 * eDt;
        e.y += (dy / d) * e.speed * 0.65 * eDt;
        if (e.phaseTimer <= 0) {
          e.phase = Math.random() < 0.5 ? 'radial_windup' : 'dash_windup';
          e.phaseTimer = 0.68;
          e.aimX = p.x;
          e.aimY = p.y;
          sfx.telegraph();
        }
      } else if (e.phase === 'radial_windup') {
        if (e.phaseTimer <= 0) {
          for (let k = 0; k < 8; k += 1) {
            const ang = (k / 8) * Math.PI * 2 + e.rot;
            game.bolts.push({
              x: e.x,
              y: e.y,
              vx: Math.cos(ang) * 250,
              vy: Math.sin(ang) * 250,
              r: 8,
              life: 3.8,
            });
          }
          spawnRing(e.x, e.y, 120, '#8B5CF6', 0.4, 4);
          e.phase = 'stalk';
          e.phaseTimer = 2.1;
        }
      } else if (e.phase === 'dash_windup') {
        if (e.phaseTimer <= 0) {
          const ang = Math.atan2(e.aimY - e.y, e.aimX - e.x);
          e.vx = Math.cos(ang) * 520;
          e.vy = Math.sin(ang) * 520;
          e.phase = 'dash_active';
          e.phaseTimer = 0.65;
        }
      } else if (e.phase === 'dash_active') {
        e.x = Math.max(48, Math.min(WORLD_W - 48, e.x + e.vx * eDt));
        e.y = Math.max(48, Math.min(WORLD_H - 48, e.y + e.vy * eDt));
        if (e.phaseTimer <= 0) {
          e.phase = 'stalk';
          e.phaseTimer = 1.9;
        }
      }
    }

    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const dist = Math.hypot(dx, dy);
    const hitDist = p.r + e.r - 3;

    if (dist < hitDist) {
      if (p.dashTimer > 0 && e.kind !== 'boss') {
        koEnemy(e, p.x, p.y, 90);
        p.empCharge = Math.min(100, p.empCharge + 16);
        game.hitstop = 0.04;
        game.trauma = Math.min(1, game.trauma + 0.25);
        spawnPopup(e.x, e.y - 22, 'KESIB O‘TISH! +90', '#E8DCC4', 1.05);
        sfx.parry();
      } else if (game.graceTimer <= 0) {
        hitPlayer(e.x, e.y);
      }
    } else if (!e.grazed && dist < hitDist + 34 && game.graceTimer <= 0) {
      e.grazed = true;
      game.score += 40;
      p.empCharge = Math.min(100, p.empCharge + 12);
      spawnParticles((p.x + e.x) * 0.5, (p.y + e.y) * 0.5, 6, '#E8DCC4', 150, 2.2);
      spawnPopup(p.x, p.y - 22, 'YAQIN O‘TISH! +40', '#E8DCC4', 0.92);
      sfx.graze();
    } else if (e.grazed && dist > hitDist + 76) {
      e.grazed = false;
    }
  }

  for (let i = game.bolts.length - 1; i >= 0; i -= 1) {
    const b = game.bolts[i];
    b.life -= eDt;
    b.x += b.vx * eDt;
    b.y += b.vy * eDt;
    if (b.life <= 0 || b.x < -20 || b.x > WORLD_W + 20 || b.y < -20 || b.y > WORLD_H + 20) {
      game.bolts.splice(i, 1);
      continue;
    }
    const dist = Math.hypot(p.x - b.x, p.y - b.y);
    if (dist < p.r + b.r - 2) {
      if (p.dashTimer <= 0 && game.graceTimer <= 0) {
        hitPlayer(b.x, b.y);
      }
      game.bolts.splice(i, 1);
    }
  }

  if (game.score > bestScore) {
    bestScore = Math.round(game.score);
  }
  hudCache.timer += dt;
  if (hudCache.timer >= 0.18) {
    hudCache.timer = 0;
    syncHud(false);
  }
}

function updateFx(dt) {
  if (game.trauma > 0) game.trauma = Math.max(0, game.trauma - dt * 1.9);

  for (let i = 0; i < PARTICLE_CAP; i += 1) {
    const p = particles[i];
    if (!p.active) continue;
    p.life -= dt;
    if (p.life <= 0) {
      p.active = false;
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= Math.pow(0.08, dt);
    p.vy *= Math.pow(0.08, dt);
  }

  for (let i = 0; i < RING_CAP; i += 1) {
    const r = rings[i];
    if (!r.active) continue;
    r.life -= dt;
    if (r.life <= 0) {
      r.active = false;
      continue;
    }
    const progress = 1 - r.life / r.maxLife;
    r.r = 12 + (r.maxR - 12) * (1 - Math.pow(1 - progress, 3));
  }

  for (let i = 0; i < POPUP_CAP; i += 1) {
    const pop = popups[i];
    if (!pop.active) continue;
    pop.life -= dt;
    pop.y -= 38 * dt;
    if (pop.life <= 0) pop.active = false;
  }

  for (let i = 0; i < TRAIL_CAP; i += 1) {
    const g = ghostTrail[i];
    if (!g.active) continue;
    g.alpha -= dt * 3.1;
    if (g.alpha <= 0) g.active = false;
  }
}

function renderArena() {
  ctx.save();

  ctx.fillStyle = '#102117';
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);

  if (game.player.slowTimer > 0 && game.state === 'playing') {
    ctx.fillStyle = 'rgba(139, 92, 246, 0.08)';
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  }

  if (game.trauma > 0) {
    const shake = game.trauma * game.trauma * 16;
    const sx = (Math.random() - 0.5) * 2 * shake;
    const sy = (Math.random() - 0.5) * 2 * shake;
    ctx.translate(sx, sy);
  }

  ctx.strokeStyle = 'rgba(232, 220, 196, 0.065)';
  ctx.lineWidth = 1;
  const step = 64;
  ctx.beginPath();
  for (let x = step; x < WORLD_W; x += step) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, WORLD_H);
  }
  for (let y = step; y < WORLD_H; y += step) {
    ctx.moveTo(0, y);
    ctx.lineTo(WORLD_W, y);
  }
  ctx.stroke();

  ctx.strokeStyle = 'rgba(139, 92, 246, 0.12)';
  ctx.beginPath();
  ctx.arc(WORLD_W * 0.5, WORLD_H * 0.5, 110, 0, Math.PI * 2);
  ctx.stroke();

  for (let i = 0; i < RING_CAP; i += 1) {
    const r = rings[i];
    if (!r.active) continue;
    const alpha = Math.max(0, r.life / r.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha * 0.85;
    ctx.strokeStyle = r.color;
    ctx.lineWidth = r.width;
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  game.crystals.forEach((c) => {
    const glowR = c.r + 11 + Math.sin(c.pulse) * 3.5;
    const isGold = c.kind === 'golden';
    const isOverload = c.kind === 'overload';
    ctx.save();
    ctx.translate(c.x, c.y);

    ctx.fillStyle = isGold ? 'rgba(232, 220, 196, 0.2)' : isOverload ? 'rgba(196, 176, 253, 0.26)' : 'rgba(139, 92, 246, 0.24)';
    ctx.beginPath();
    ctx.arc(0, 0, glowR, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(c.pulse * 0.55);
    const sz = c.r * 0.78;
    ctx.fillStyle = isGold ? '#E8DCC4' : '#8B5CF6';
    ctx.strokeStyle = isGold ? '#8B5CF6' : '#E8DCC4';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.rect(-sz, -sz, sz * 2, sz * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  });

  game.powerups.forEach((pw) => {
    const pulse = 1 + Math.sin(pw.pulse) * 0.08;
    ctx.save();
    ctx.translate(pw.x, pw.y);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = 'rgba(31, 61, 43, 0.92)';
    ctx.strokeStyle = pw.kind === 'shield' ? '#E8DCC4' : pw.kind === 'slow' ? '#C4B0FD' : '#8B5CF6';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (let k = 0; k < 6; k += 1) {
      const a = (k / 6) * Math.PI * 2 - Math.PI / 6;
      const px = Math.cos(a) * pw.r;
      const py = Math.sin(a) * pw.r;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#E8DCC4';
    ctx.font = '700 12px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(pw.kind === 'shield' ? 'Q' : pw.kind === 'slow' ? 'V' : 'M', 0, 1);
    ctx.restore();
  });

  game.lances.forEach((l) => {
    ctx.save();
    ctx.fillStyle = '#E8DCC4';
    ctx.shadowColor = '#8B5CF6';
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(l.x, l.y, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  game.bolts.forEach((b) => {
    ctx.save();
    ctx.fillStyle = '#8B5CF6';
    ctx.strokeStyle = '#E8DCC4';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  });

  game.enemies.forEach((e) => {
    ctx.save();
    if (e.koTimer > 0) {
      const ratio = Math.max(0, e.koTimer / (e.kind === 'boss' ? 0.55 : 0.34));
      ctx.globalAlpha = ratio;
    }

    if ((e.kind === 'charger' && e.phase === 'windup') || (e.kind === 'boss' && e.phase === 'dash_windup')) {
      ctx.save();
      ctx.strokeStyle = 'rgba(139, 92, 246, 0.72)';
      ctx.setLineDash([10, 8]);
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(e.x, e.y);
      const ang = e.kind === 'boss' ? Math.atan2(e.aimY - e.y, e.aimX - e.x) : e.rot;
      ctx.lineTo(e.x + Math.cos(ang) * 900, e.y + Math.sin(ang) * 900);
      ctx.stroke();
      ctx.restore();
    }

    if (e.kind === 'boss' && e.phase === 'radial_windup') {
      ctx.save();
      ctx.strokeStyle = 'rgba(232, 220, 196, 0.7)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r + 24 * (1 - e.phaseTimer / 0.68), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.translate(e.x, e.y);
    const hitWhite = e.hitFlash > 0;

    if (e.kind === 'chaser') {
      ctx.rotate(e.rot);
      ctx.fillStyle = hitWhite ? '#FFFFFF' : '#E8DCC4';
      ctx.strokeStyle = '#8B5CF6';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.rect(-e.r * 0.88, -e.r * 0.88, e.r * 1.76, e.r * 1.76);
      ctx.fill();
      ctx.stroke();
    } else if (e.kind === 'orbiter') {
      ctx.strokeStyle = hitWhite ? '#FFFFFF' : '#8B5CF6';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, e.r + 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(139, 92, 246, 0.2)';
      ctx.fill();
      ctx.fillStyle = '#C4B0FD';
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.kind === 'charger') {
      ctx.rotate(e.rot);
      ctx.fillStyle = hitWhite ? '#FFFFFF' : e.phase === 'windup' ? '#E8DCC4' : '#8B5CF6';
      ctx.strokeStyle = '#E8DCC4';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(e.r + 6, 0);
      ctx.lineTo(-e.r, -e.r * 0.85);
      ctx.lineTo(-e.r * 0.45, 0);
      ctx.lineTo(-e.r, e.r * 0.85);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (e.kind === 'mine') {
      const blink = Math.sin(e.phaseTimer * 18) > 0;
      ctx.rotate(e.rot);
      ctx.fillStyle = hitWhite ? '#FFFFFF' : blink ? '#8B5CF6' : '#1F3D2B';
      ctx.strokeStyle = '#E8DCC4';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (let k = 0; k < 8; k += 1) {
        const a = (k / 8) * Math.PI * 2;
        const rad = k % 2 === 0 ? e.r : e.r * 0.62;
        if (k === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (e.kind === 'boss') {
      ctx.rotate(e.rot);
      ctx.fillStyle = hitWhite ? '#FFFFFF' : '#1F3D2B';
      ctx.strokeStyle = '#8B5CF6';
      ctx.lineWidth = 4;
      ctx.beginPath();
      for (let k = 0; k < 8; k += 1) {
        const a = (k / 8) * Math.PI * 2;
        if (k === 0) ctx.moveTo(Math.cos(a) * e.r, Math.sin(a) * e.r);
        else ctx.lineTo(Math.cos(a) * e.r, Math.sin(a) * e.r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.rotate(-e.rot * 2);
      ctx.fillStyle = '#E8DCC4';
      ctx.strokeStyle = '#8B5CF6';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.rect(-13, -13, 26, 26);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  });

  for (let i = 0; i < TRAIL_CAP; i += 1) {
    const g = ghostTrail[i];
    if (!g.active) continue;
    ctx.save();
    ctx.translate(g.x, g.y);
    ctx.rotate(g.angle);
    ctx.globalAlpha = Math.max(0, g.alpha * 0.55);
    ctx.fillStyle = '#8B5CF6';
    ctx.beginPath();
    ctx.moveTo(22, 0);
    ctx.lineTo(-14, -12);
    ctx.lineTo(-7, 0);
    ctx.lineTo(-14, 12);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  const p = game.player;
  if (game.defeatDelay <= 0) {
    ctx.save();
    ctx.translate(p.x, p.y);

    if (p.shield) {
      ctx.strokeStyle = 'rgba(232, 220, 196, 0.85)';
      ctx.fillStyle = 'rgba(232, 220, 196, 0.08)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let k = 0; k < 6; k += 1) {
        const a = (k / 6) * Math.PI * 2 + game.time * 1.4;
        const rx = Math.cos(a) * 28;
        const ry = Math.sin(a) * 28;
        if (k === 0) ctx.moveTo(rx, ry);
        else ctx.lineTo(rx, ry);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    if (p.empCharge >= 100 && game.state === 'playing') {
      ctx.strokeStyle = 'rgba(139, 92, 246, 0.65)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, 26 + Math.sin(game.time * 8) * 3, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.rotate(p.angle);
    ctx.scale(p.scaleX, p.scaleY);

    const flicker = p.invuln > 0 && Math.floor(p.invuln * 22) % 2 === 0 && p.dashTimer <= 0;
    if (flicker) ctx.globalAlpha = 0.45;

    const speedRatio = Math.min(1, Math.hypot(p.vx, p.vy) / 360);
    if (speedRatio > 0.1 || p.dashTimer > 0) {
      ctx.fillStyle = p.dashTimer > 0 ? '#C4B0FD' : '#8B5CF6';
      ctx.beginPath();
      ctx.moveTo(-10, -5);
      ctx.lineTo(-22 - speedRatio * 14 - (p.dashTimer > 0 ? 12 : 0), 0);
      ctx.lineTo(-10, 5);
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = p.hitFlash > 0 ? '#FFFFFF' : '#E8DCC4';
    ctx.strokeStyle = '#8B5CF6';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(23, 0);
    ctx.lineTo(-14, -13);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-14, 13);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  for (let i = 0; i < PARTICLE_CAP; i += 1) {
    const pt = particles[i];
    if (!pt.active) continue;
    const alpha = Math.max(0, pt.life / pt.maxLife);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size * alpha, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  for (let i = 0; i < POPUP_CAP; i += 1) {
    const pop = popups[i];
    if (!pop.active) continue;
    const alpha = Math.max(0, pop.life / pop.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `800 ${Math.round(16 * pop.scale)}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(16, 33, 23, 0.9)';
    ctx.strokeText(pop.text, pop.x, pop.y);
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, pop.x, pop.y);
    ctx.restore();
  }

  if (game.state === 'playing' && p.hp === 1) {
    ctx.save();
    ctx.globalAlpha = 0.22 + Math.sin(game.time * 7) * 0.08;
    ctx.fillStyle = lowHpGrad;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    ctx.restore();
  }

  ctx.restore();
}

const lowHpGrad = ctx.createRadialGradient(
  WORLD_W * 0.5,
  WORLD_H * 0.5,
  WORLD_H * 0.32,
  WORLD_W * 0.5,
  WORLD_H * 0.5,
  WORLD_W * 0.62,
);
lowHpGrad.addColorStop(0, 'rgba(139, 92, 246, 0)');
lowHpGrad.addColorStop(1, 'rgba(139, 92, 246, 1)');

let lastFrame = 0;

function mainLoop(ts) {
  if (!lastFrame) lastFrame = ts;
  const rawDt = (ts - lastFrame) / 1000;
  lastFrame = ts;
  const dt = Math.min(Math.max(rawDt, 0), 0.05);

  if (game.state === 'title') {
    updateAmbientTitle(dt);
    updateFx(dt);
  } else if (game.state === 'playing') {
    updateFx(dt);
    if (game.hitstop > 0) {
      game.hitstop = Math.max(0, game.hitstop - dt);
    } else {
      updatePlaying(dt);
    }
  } else if (game.state === 'gameover') {
    updateFx(dt);
  }

  renderArena();
  requestAnimationFrame(mainLoop);
}

function setDifficultyMode(hard) {
  game.hardMode = hard;
  dom.modeStandard.classList.toggle('active', !hard);
  dom.modeStandard.setAttribute('aria-checked', String(!hard));
  dom.modeHard.classList.toggle('active', hard);
  dom.modeHard.setAttribute('aria-checked', String(hard));
}

function bindEvents() {
  dom.btnStart.addEventListener('click', startRun);

  dom.modeStandard.addEventListener('click', () => setDifficultyMode(false));
  dom.modeHard.addEventListener('click', () => setDifficultyMode(true));

  dom.btnStatusPrimary.addEventListener('click', () => {
    if (game.state === 'paused') resumeRun();
    else startRun();
  });

  dom.btnStatusSecondary.addEventListener('click', startRun);
  dom.btnStatusMenu.addEventListener('click', returnToTitle);

  dom.btnSound.addEventListener('click', (e) => {
    e.currentTarget.blur();
    sfx.enabled = !sfx.enabled;
    dom.iconSoundOn.hidden = !sfx.enabled;
    dom.iconSoundOff.hidden = sfx.enabled;
  });

  dom.btnPause.addEventListener('click', (e) => {
    e.currentTarget.blur();
    if (game.state === 'playing') pauseRun();
    else if (game.state === 'paused') resumeRun();
  });

  dom.btnRestart.addEventListener('click', (e) => {
    e.currentTarget.blur();
    startRun();
  });

  dom.touchBtns.forEach((btn) => {
    const dir = btn.dataset.dir;
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      input.touchDirs.add(dir);
    });
    const clear = () => input.touchDirs.delete(dir);
    btn.addEventListener('pointerup', clear);
    btn.addEventListener('pointerleave', clear);
    btn.addEventListener('pointercancel', clear);
  });

  dom.touchDash.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (game.state === 'playing') input.dashBuffer = 0.14;
  });

  dom.touchEmp.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (game.state === 'playing') input.empBuffer = 0.14;
  });

  dom.canvas.addEventListener('pointerdown', (e) => {
    if (game.state !== 'playing') return;
    const pt = screenToWorld(e.clientX, e.clientY);
    game.player.angle = Math.atan2(pt.y - game.player.y, pt.x - game.player.x);
  });

  window.addEventListener('pointerdown', () => {
    sfx.unlock();
  }, { passive: true });

  window.addEventListener('keydown', (e) => {
    sfx.unlock();
    if (e.code === 'ArrowUp' || e.code === 'ArrowDown' || e.code === 'ArrowLeft' || e.code === 'ArrowRight' || e.code === 'Space') {
      e.preventDefault();
    }

    if (game.state === 'title') {
      if (e.code === 'Enter' || e.code === 'Space') {
        startRun();
      }
      return;
    }

    if (game.state === 'gameover') {
      if (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyR') {
        startRun();
      }
      return;
    }

    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (!e.repeat) {
        if (game.state === 'playing') pauseRun();
        else if (game.state === 'paused') resumeRun();
      }
      return;
    }

    if (e.code === 'KeyR' && !e.repeat) {
      startRun();
      return;
    }

    if (e.code === 'KeyM' && !e.repeat) {
      sfx.enabled = !sfx.enabled;
      dom.iconSoundOn.hidden = !sfx.enabled;
      dom.iconSoundOff.hidden = sfx.enabled;
      return;
    }

    if (game.state !== 'playing') return;

    if (e.code === 'Space' && !e.repeat) {
      input.dashBuffer = 0.14;
      return;
    }

    if ((e.code === 'KeyE' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') && !e.repeat) {
      input.empBuffer = 0.14;
      return;
    }

    input.held.add(e.code);
  });

  window.addEventListener('keyup', (e) => {
    input.held.delete(e.code);
  });

  window.addEventListener('blur', () => {
    input.held.clear();
    input.touchDirs.clear();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      input.held.clear();
      input.touchDirs.clear();
    }
  });

  if ('ResizeObserver' in window) {
    const ro = new ResizeObserver(updateCanvasBounds);
    ro.observe(dom.canvas);
  }
  window.addEventListener('resize', updateCanvasBounds);
  updateCanvasBounds();
}

saveBest(bestScore);
bindEvents();
initAmbientTitleScene();

const params = new URLSearchParams(window.location.search);
if (params.get('autostart') === '1') {
  startRun();
}

requestAnimationFrame(mainLoop);

})();