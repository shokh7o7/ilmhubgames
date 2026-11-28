const introOverlay = document.getElementById('intro-overlay');
const appContainer = document.getElementById('app');
const arena = document.getElementById('arena');
const startScreen = document.getElementById('start-screen');
const endScreen = document.getElementById('end-screen');
const startBtn = document.getElementById('start-btn');
const restartBtn = document.getElementById('restart-btn');
const menuBtn = document.getElementById('menu-btn');
const homeBtn = document.getElementById('home-btn');
const brandHome = document.getElementById('brand-home');
const soundToggle = document.getElementById('sound-toggle');
const soundOnIcon = document.getElementById('sound-on-icon');
const soundOffIcon = document.getElementById('sound-off-icon');
const modeButtons = document.querySelectorAll('.mode-btn');
const timePresetButtons = document.querySelectorAll('.time-preset-btn');
const customTimeInput = document.getElementById('custom-time-input');
const modeDesc = document.getElementById('mode-desc');
const activeModeTag = document.getElementById('active-mode-tag');
const rankBadgeEl = document.getElementById('rank-badge');

const scoreEl = document.getElementById('score-val');
const comboEl = document.getElementById('combo-val');
const accuracyEl = document.getElementById('accuracy-val');
const timeEl = document.getElementById('time-val');
const timeBarEl = document.getElementById('time-progress-bar');

const totalXpEl = document.getElementById('total-xp');
const bestScoreEl = document.getElementById('best-score');
const finalScoreEl = document.getElementById('final-score');
const earnedXpEl = document.getElementById('earned-xp');
const finalAccuracyEl = document.getElementById('final-accuracy');
const finalComboEl = document.getElementById('final-combo');
const finalReactionEl = document.getElementById('final-reaction');

const MODES = {
    classic: {
        label: "Klassik",
        size: 48,
        moving: false,
        shrinking: false,
        desc: "Tanlangan vaqt ichida paydo bo'ladigan nishonlarni iloji boricha tez va aniq nishonga oling."
    },
    speed: {
        label: "Tezkor",
        size: 36,
        moving: false,
        shrinking: false,
        desc: "Kichikroq nishonlar va yuqori aniqlik talabi. Haqiqiy merganlar uchun!"
    },
    moving: {
        label: "Harakatli",
        size: 46,
        moving: true,
        shrinking: false,
        desc: "Nishonlar arena bo'ylab harakatlanadi. Harakatdagi nishonni tuting!"
    },
    hardcore: {
        label: "Ekstremal",
        size: 50,
        moving: true,
        shrinking: true,
        desc: "Nishonlar ham harakatlanadi, ham kichrayib boradi. Maksimal reaksiya sinovi!"
    }
};

let selectedDuration = 20;
let currentMode = 'classic';
let isPlaying = false;
let score = 0;
let combo = 1;
let maxCombo = 1;
let clicks = 0;
let hits = 0;
let timeLeft = selectedDuration;
let timerInterval = null;
let moveFrameId = null;
let bombTimeoutId = null;
let activeTargets = [];
let soundEnabled = true;
let audioCtx = null;
let lastSpawnTime = 0;
let reactionTimes = [];

let savedXp = Number(localStorage.getItem('hah_xp')) || 0;
let savedBest = Number(localStorage.getItem('hah_best')) || 0;

function getRankTitle(xp) {
    if (xp >= 5000) return "Afsonaviy Snayper";
    if (xp >= 2500) return "Kiber Ovchi";
    if (xp >= 1000) return "Usta Mergan";
    if (xp >= 300) return "Tezkor O'qchi";
    return "Yangi Mergan";
}

function refreshProfileUI() {
    totalXpEl.textContent = savedXp;
    bestScoreEl.textContent = savedBest;
    rankBadgeEl.textContent = getRankTitle(savedXp);
}

refreshProfileUI();

window.addEventListener('DOMContentLoaded', () => {
    setTimeout(() => {
        introOverlay.classList.add('fade-out');
        appContainer.classList.remove('hidden-app');
        appContainer.classList.add('visible-app');
    }, 1850);
});

function sanitizeDuration(val) {
    const parsed = parseInt(val, 10);
    if (isNaN(parsed)) return 20;
    return Math.min(300, Math.max(5, parsed));
}

function syncPresetHighlight(seconds) {
    timePresetButtons.forEach((btn) => {
        btn.classList.toggle('active', Number(btn.dataset.time) === seconds);
    });
}

timePresetButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
        selectedDuration = Number(btn.dataset.time);
        customTimeInput.value = selectedDuration;
        timeLeft = selectedDuration;
        timeEl.textContent = `${selectedDuration}s`;
        syncPresetHighlight(selectedDuration);
    });
});

customTimeInput.addEventListener('input', () => {
    const raw = parseInt(customTimeInput.value, 10);
    if (!isNaN(raw) && raw >= 5 && raw <= 300) {
        selectedDuration = raw;
        timeLeft = selectedDuration;
        timeEl.textContent = `${selectedDuration}s`;
        syncPresetHighlight(selectedDuration);
    } else {
        syncPresetHighlight(-1);
    }
});

customTimeInput.addEventListener('blur', () => {
    selectedDuration = sanitizeDuration(customTimeInput.value);
    customTimeInput.value = selectedDuration;
    timeLeft = selectedDuration;
    timeEl.textContent = `${selectedDuration}s`;
    syncPresetHighlight(selectedDuration);
});

function playTone(freq, type, duration, gainVal = 0.12) {
    if (!soundEnabled) return;
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === 'suspended') {
        audioCtx.resume();
    }
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    gain.gain.setValueAtTime(gainVal, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
}

function playHitSound(type) {
    if (type === 'bonus') {
        playTone(820, 'sine', 0.16, 0.15);
    } else if (type === 'time') {
        playTone(660, 'triangle', 0.18, 0.15);
    } else if (type === 'bomb') {
        playTone(110, 'sawtooth', 0.25, 0.16);
    } else {
        const baseFreq = 520 + Math.min(combo * 35, 380);
        playTone(baseFreq, 'sine', 0.14, 0.14);
    }
}

function playMissSound() {
    playTone(150, 'sawtooth', 0.16, 0.1);
}

function playEndSound() {
    playTone(440, 'triangle', 0.15, 0.12);
    setTimeout(() => playTone(587, 'triangle', 0.25, 0.12), 130);
}

function vibrateDevice(pattern) {
    if (navigator.vibrate) {
        navigator.vibrate(pattern);
    }
}

soundToggle.addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    soundOnIcon.classList.toggle('hidden', !soundEnabled);
    soundOffIcon.classList.toggle('hidden', soundEnabled);
});

modeButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
        modeButtons.forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        currentMode = btn.dataset.mode;
        modeDesc.textContent = MODES[currentMode].desc;
    });
});

function updateStatsUI() {
    scoreEl.textContent = score;
    comboEl.textContent = `x${combo}`;
    const acc = clicks === 0 ? 100 : Math.round((hits / clicks) * 100);
    accuracyEl.textContent = `${acc}%`;
}

function spawnEffect(x, y, text, variant = 'normal') {
    if (variant !== 'miss' && variant !== 'bomb') {
        const ripple = document.createElement('div');
        ripple.className = 'hit-ripple';
        ripple.style.left = `${x}px`;
        ripple.style.top = `${y}px`;
        arena.appendChild(ripple);
        setTimeout(() => ripple.remove(), 460);
    }

    const label = document.createElement('div');
    label.className = `floating-text ${variant}`;
    label.textContent = text;
    label.style.left = `${x}px`;
    label.style.top = `${y}px`;
    arena.appendChild(label);
    setTimeout(() => label.remove(), 660);
}

function clearAllTargets() {
    activeTargets.forEach((item) => item.el.remove());
    activeTargets = [];
    if (moveFrameId) {
        cancelAnimationFrame(moveFrameId);
        moveFrameId = null;
    }
    if (bombTimeoutId) {
        clearTimeout(bombTimeoutId);
        bombTimeoutId = null;
    }
}

function returnToMainMenu() {
    isPlaying = false;
    clearInterval(timerInterval);
    clearAllTargets();
    homeBtn.classList.add('hidden');
    activeModeTag.classList.add('hidden');
    endScreen.classList.add('hidden');
    startScreen.classList.remove('hidden');

    score = 0;
    combo = 1;
    clicks = 0;
    hits = 0;
    selectedDuration = sanitizeDuration(customTimeInput.value);
    customTimeInput.value = selectedDuration;
    timeLeft = selectedDuration;
    timeEl.textContent = `${selectedDuration}s`;
    timeBarEl.style.width = '100%';
    updateStatsUI();
}

homeBtn.addEventListener('click', returnToMainMenu);
menuBtn.addEventListener('click', returnToMainMenu);
brandHome.addEventListener('click', () => {
    if (!startScreen.classList.contains('hidden')) return;
    returnToMainMenu();
});

function getRandomPosition(size) {
    const isMobile = window.innerWidth <= 640;
    const effectiveSize = isMobile ? Math.max(size, 44) : size;
    const margin = effectiveSize / 2 + 16;
    const minX = margin;
    const maxX = Math.max(margin + 10, arena.clientWidth - margin);
    const minY = margin + 18;
    const maxY = Math.max(minY + 10, arena.clientHeight - margin);

    const x = Math.floor(Math.random() * (maxX - minX + 1)) + minX;
    const y = Math.floor(Math.random() * (maxY - minY + 1)) + minY;
    return { x, y, effectiveSize, margin };
}

function createTargetEntity(type) {
    const config = MODES[currentMode];
    const { x, y, effectiveSize, margin } = getRandomPosition(config.size);

    const target = document.createElement('div');
    target.className = type === 'normal' ? 'target' : `target ${type}`;
    target.style.width = `${effectiveSize}px`;
    target.style.height = `${effectiveSize}px`;
    target.style.left = `${x}px`;
    target.style.top = `${y}px`;

    const speed = (isMobileDevice() ? 2.0 : 2.5) + Math.min(score * 0.07, 2.8);
    const angle = Math.random() * Math.PI * 2;

    const entity = {
        el: target,
        type,
        x,
        y,
        size: effectiveSize,
        margin,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed
    };

    target.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        if (!isPlaying) return;

        const rect = arena.getBoundingClientRect();
        const hitX = e.clientX - rect.left;
        const hitY = e.clientY - rect.top;

        if (type === 'bomb') {
            clicks++;
            score = Math.max(0, score - 3);
            combo = 1;
            playHitSound('bomb');
            vibrateDevice([60, 40, 60]);
            arena.classList.remove('miss-flash');
            void arena.offsetWidth;
            arena.classList.add('miss-flash');
            spawnEffect(hitX, hitY, '-3 BOMBA', 'miss');
            updateStatsUI();
            spawnWave();
            return;
        }

        const reaction = Math.min(2500, Math.round(performance.now() - lastSpawnTime));
        reactionTimes.push(reaction);

        clicks++;
        hits++;
        combo++;
        if (combo > maxCombo) maxCombo = combo;

        if (type === 'bonus') {
            score += 2;
            playHitSound('bonus');
            vibrateDevice(25);
            spawnEffect(hitX, hitY, '+2 BONUS', 'bonus');
        } else if (type === 'time') {
            score += 1;
            timeLeft = Math.min(selectedDuration + 15, timeLeft + 2);
            timeEl.textContent = `${timeLeft}s`;
            timeBarEl.style.width = `${Math.min(100, (timeLeft / selectedDuration) * 100)}%`;
            playHitSound('time');
            vibrateDevice(25);
            spawnEffect(hitX, hitY, '+2s VAQT', 'time');
        } else {
            score += 1;
            playHitSound('normal');
            vibrateDevice(15);
            spawnEffect(hitX, hitY, '+1', 'normal');
        }

        arena.classList.remove('hit-flash');
        void arena.offsetWidth;
        arena.classList.add('hit-flash');

        updateStatsUI();
        spawnWave();
    });

    arena.appendChild(target);
    activeTargets.push(entity);
}

function isMobileDevice() {
    return window.innerWidth <= 640;
}

function spawnWave() {
    clearAllTargets();
    if (!isPlaying) return;

    lastSpawnTime = performance.now();
    const roll = Math.random();
    let mainType = 'normal';

    if (roll < 0.14) {
        mainType = 'bonus';
    } else if (roll < 0.24) {
        mainType = 'time';
    }

    createTargetEntity(mainType);

    if (score >= 4 && Math.random() < 0.32) {
        createTargetEntity('bomb');
        bombTimeoutId = setTimeout(() => {
            if (isPlaying && activeTargets.some((t) => t.type === 'bomb')) {
                spawnWave();
            }
        }, 2200);
    }

    const config = MODES[currentMode];
    if (config.moving || config.shrinking) {
        startTargetLoop();
    }
}

function startTargetLoop() {
    const config = MODES[currentMode];

    function step() {
        if (!isPlaying || activeTargets.length === 0) return;

        for (let i = activeTargets.length - 1; i >= 0; i--) {
            const item = activeTargets[i];

            if (config.moving) {
                item.x += item.vx;
                item.y += item.vy;

                const rightBound = arena.clientWidth - item.margin;
                const bottomBound = arena.clientHeight - item.margin;

                if (item.x <= item.margin || item.x >= rightBound) {
                    item.vx *= -1;
                    item.x = Math.max(item.margin, Math.min(item.x, rightBound));
                }
                if (item.y <= item.margin + 16 || item.y >= bottomBound) {
                    item.vy *= -1;
                    item.y = Math.max(item.margin + 16, Math.min(item.y, bottomBound));
                }

                item.el.style.left = `${item.x}px`;
                item.el.style.top = `${item.y}px`;
            }

            if (config.shrinking && item.type !== 'bomb') {
                item.size -= 0.18;
                if (item.size <= 16) {
                    spawnWave();
                    return;
                }
                item.el.style.width = `${item.size}px`;
                item.el.style.height = `${item.size}px`;
            }
        }

        moveFrameId = requestAnimationFrame(step);
    }

    moveFrameId = requestAnimationFrame(step);
}

arena.addEventListener('pointerdown', (e) => {
    if (!isPlaying) return;
    if (e.target === arena) {
        clicks++;
        combo = 1;
        playMissSound();
        vibrateDevice(30);
        arena.classList.remove('miss-flash');
        void arena.offsetWidth;
        arena.classList.add('miss-flash');

        const rect = arena.getBoundingClientRect();
        spawnEffect(e.clientX - rect.left, e.clientY - rect.top, 'XATO', 'miss');
        updateStatsUI();
    }
});

function startGame() {
    selectedDuration = sanitizeDuration(customTimeInput.value);
    customTimeInput.value = selectedDuration;
    syncPresetHighlight(selectedDuration);

    isPlaying = true;
    score = 0;
    combo = 1;
    maxCombo = 1;
    clicks = 0;
    hits = 0;
    reactionTimes = [];
    timeLeft = selectedDuration;

    startScreen.classList.add('hidden');
    endScreen.classList.add('hidden');
    homeBtn.classList.remove('hidden');
    activeModeTag.textContent = MODES[currentMode].label;
    activeModeTag.classList.remove('hidden');

    timeEl.textContent = `${timeLeft}s`;
    timeBarEl.style.width = '100%';
    updateStatsUI();
    spawnWave();

    clearInterval(timerInterval);
    timerInterval = setInterval(() => {
        timeLeft--;
        timeEl.textContent = `${timeLeft}s`;
        timeBarEl.style.width = `${Math.min(100, (timeLeft / selectedDuration) * 100)}%`;

        if (timeLeft <= 0) {
            endGame();
        }
    }, 1000);
}

function endGame() {
    isPlaying = false;
    clearInterval(timerInterval);
    clearAllTargets();
    playEndSound();
    activeModeTag.classList.add('hidden');

    const earnedXp = score * 20;
    const accuracy = clicks === 0 ? 0 : Math.round((hits / clicks) * 100);
    const avgReaction = reactionTimes.length === 0
        ? 0
        : Math.round(reactionTimes.reduce((a, b) => a + b, 0) / reactionTimes.length);

    savedXp += earnedXp;
    localStorage.setItem('hah_xp', savedXp);

    if (score > savedBest) {
        savedBest = score;
        localStorage.setItem('hah_best', savedBest);
    }

    refreshProfileUI();

    finalScoreEl.textContent = score;
    earnedXpEl.textContent = `+${earnedXp} XP`;
    finalAccuracyEl.textContent = `${accuracy}%`;
    finalComboEl.textContent = `x${maxCombo}`;
    finalReactionEl.textContent = `${avgReaction} ms`;

    endScreen.classList.remove('hidden');
}

startBtn.addEventListener('click', startGame);
restartBtn.addEventListener('click', startGame);
