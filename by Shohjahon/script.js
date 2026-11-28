(function () {
  var MOVES = ["rock", "paper", "scissors"];
  var NAMES = { rock: "Tosh", paper: "Qog'oz", scissors: "Qaychi" };
  var BEATS = { rock: "scissors", paper: "rock", scissors: "paper" };
  var COUNTER = { rock: "paper", paper: "scissors", scissors: "rock" };
  var MODES = {
    classic: { rounds: 5, timer: 0, lives: 0 },
    fast: { rounds: 5, timer: 3, lives: 0 },
    survival: { rounds: 0, timer: 0, lives: 3 }
  };
  var DIFF_BONUS = { easy: 1, mid: 1.5, hard: 2 };
  var DIFF_NAMES = { easy: "Oson", mid: "O'rta", hard: "Qiyin" };
  var MODE_NAMES = { classic: "Klassik", fast: "Tezkor", survival: "Omon qolish" };
  var SETTINGS_KEY = "rps_settings_v2";
  var BOARD_KEY = "rps_board_v2";
  var RING_LENGTH = 119.4;

  var ICONS = {
    win: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#2bf5a0" fill-opacity=".18" stroke="#2bf5a0" stroke-width="2"/><path d="M7.500 12.500l3 3 6-6.500" fill="none" stroke="#2bf5a0" stroke-width="2.400" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    lose: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#ff4d8d" fill-opacity=".18" stroke="#ff4d8d" stroke-width="2"/><path d="M8.500 8.500l7 7M15.500 8.500l-7 7" fill="none" stroke="#ff4d8d" stroke-width="2.400" stroke-linecap="round"/></svg>',
    draw: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#ffc83d" fill-opacity=".18" stroke="#ffc83d" stroke-width="2"/><path d="M7.500 10h9M7.500 14h9" fill="none" stroke="#ffc83d" stroke-width="2.400" stroke-linecap="round"/></svg>',
    wait: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="none" stroke="#22e0ff" stroke-width="2" stroke-dasharray="4 4"/></svg>',
    trophy: '<svg viewBox="0 0 24 24"><path d="M7 4h10v5a5 5 0 0 1-10 0zM7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3M12 14v4M8 20h8" fill="#ffc83d" fill-opacity=".2" stroke="#ffc83d" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };

  var $ = function (id) { return document.getElementById(id); };
  var screenStart = $("screenStart"), screenGame = $("screenGame");
  var playerHand = $("playerHand"), botHand = $("botHand");
  var sideYou = $("sideYou"), sideBot = $("sideBot");
  var resultEl = $("result"), resultText = $("resultText"), resultIcon = $("resultIcon");
  var pipsEl = $("pips"), historyEl = $("history");
  var timerWrap = $("timerWrap"), timerRing = $("timerRing"), timerText = $("timerText");
  var modal = $("resultModal");
  var choiceButtons = Array.prototype.slice.call(document.querySelectorAll(".choice"));
  var soundBtn = $("soundBtn"), snowBtn = $("snowBtn"), homeBtn = $("homeBtn"), nameInput = $("nameInput");
  var DIFF_NOTES = {
    easy: "Kompyuter tasodifiy tanlaydi. Mashq qilish uchun qulay.",
    mid: "Eng ko'p tanlagan yurishingizni payqab, unga qarshi o'ynaydi. Ball 1.5 baravar.",
    hard: "Yurishlar ketma-ketligingizni o'rganib, sizni oldindan taxmin qiladi. Ball 2 baravar."
  };

  var settings = { name: "", mode: "classic", diff: "easy", sound: true, snow: true };
  var g = null;
  var runId = 0;
  var timerId = null;
  var audioCtx = null;
  var table1 = {}, table2 = {};
  var lastEntryId = 0;

  function loadJson(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function saveJson(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {}
  }

  function wait(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
  }

  function restartAnim(el, cls) {
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
  }

  function useIcon(id) {
    return '<svg><use href="#i-' + id + '"/></svg>';
  }

  function setHand(el, id) {
    el.innerHTML = useIcon(id);
  }

  function randomMove() {
    return MOVES[Math.floor(Math.random() * 3)];
  }

  function tone(freq, duration, type, delay, volume) {
    if (!settings.sound) return;
    try {
      if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      }
      if (audioCtx.state === "suspended") audioCtx.resume();
      var osc = audioCtx.createOscillator();
      var gain = audioCtx.createGain();
      var start = audioCtx.currentTime + (delay || 0);
      osc.type = type || "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(volume || 0.08, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(start);
      osc.stop(start + duration + 0.02);
    } catch (e) {}
  }

  function sfx(name) {
    if (name === "click") tone(520, 0.07, "triangle");
    if (name === "tick") tone(280 + Math.random() * 120, 0.04, "square", 0, 0.03);
    if (name === "win") { tone(523, 0.14, "triangle", 0); tone(659, 0.14, "triangle", 0.1); tone(784, 0.22, "triangle", 0.2); }
    if (name === "lose") { tone(330, 0.18, "sawtooth", 0, 0.05); tone(247, 0.28, "sawtooth", 0.14, 0.05); }
    if (name === "draw") { tone(392, 0.12, "sine"); tone(392, 0.12, "sine", 0.14); }
    if (name === "fanfare") { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, 0.25, "triangle", i * 0.12); }); }
    if (name === "over") { [392, 330, 262].forEach(function (f, i) { tone(f, 0.3, "sawtooth", i * 0.16, 0.05); }); }
  }

  function buzz(pattern) {
    try { if (navigator.vibrate) navigator.vibrate(pattern); } catch (e) {}
  }

  function updateSoundIcon() {
    soundBtn.innerHTML = useIcon(settings.sound ? "sound" : "mute");
  }

  function saveSettings() {
    saveJson(SETTINGS_KEY, settings);
  }

  function setActiveChip(containerId, attr, value) {
    var chips = document.querySelectorAll("#" + containerId + " .chip");
    for (var i = 0; i < chips.length; i++) {
      chips[i].classList.toggle("active", chips[i].getAttribute(attr) === value);
    }
  }

  function loadBoard() {
    var list = loadJson(BOARD_KEY, []);
    return Array.isArray(list) ? list : [];
  }

  function renderBoard() {
    var list = loadBoard().slice(0, 5);
    var box = $("board");
    box.innerHTML = "";
    if (!list.length) {
      var none = document.createElement("li");
      none.className = "empty-li";
      none.innerHTML = '<span class="none"><svg><use href="#i-trophy"/></svg>Hali natija yo\'q. Birinchi bo\'ling!</span>';
      box.appendChild(none);
      return;
    }
    list.forEach(function (item, index) {
      var li = document.createElement("li");
      if (item.id === lastEntryId) li.className = "me";
      var n = document.createElement("span");
      n.className = "n";
      n.textContent = index + 1;
      var nm = document.createElement("span");
      nm.className = "nm";
      nm.textContent = item.name;
      var small = document.createElement("small");
      small.textContent = MODE_NAMES[item.mode] + " · " + DIFF_NAMES[item.diff];
      nm.appendChild(small);
      var sc = document.createElement("span");
      sc.className = "sc";
      sc.textContent = item.score;
      li.appendChild(n);
      li.appendChild(nm);
      li.appendChild(sc);
      box.appendChild(li);
    });
  }

  function addToBoard(score) {
    var list = loadBoard();
    var entry = {
      id: Date.now(),
      name: settings.name || "Mehmon",
      score: score,
      mode: settings.mode,
      diff: settings.diff
    };
    list.push(entry);
    list.sort(function (a, b) { return b.score - a.score; });
    list = list.slice(0, 10);
    saveJson(BOARD_KEY, list);
    lastEntryId = entry.id;
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === entry.id) return i + 1;
    }
    return 0;
  }

  function learn(move) {
    var h = g.moves;
    if (h.length >= 1) {
      var k1 = h[h.length - 1];
      table1[k1] = table1[k1] || { rock: 0, paper: 0, scissors: 0 };
      table1[k1][move]++;
    }
    if (h.length >= 2) {
      var k2 = h[h.length - 2] + "," + h[h.length - 1];
      table2[k2] = table2[k2] || { rock: 0, paper: 0, scissors: 0 };
      table2[k2][move]++;
    }
  }

  function bestOf(counts) {
    var best = null, top = 0;
    MOVES.forEach(function (m) {
      if (counts[m] > top) { top = counts[m]; best = m; }
    });
    return best;
  }

  function predictPlayer() {
    var h = g.moves;
    if (h.length >= 2) {
      var c2 = table2[h[h.length - 2] + "," + h[h.length - 1]];
      if (c2 && bestOf(c2)) return bestOf(c2);
    }
    if (h.length >= 1) {
      var c1 = table1[h[h.length - 1]];
      if (c1 && bestOf(c1)) return bestOf(c1);
    }
    return null;
  }

  function frequentMove() {
    var counts = { rock: 0, paper: 0, scissors: 0 };
    g.moves.forEach(function (m) { counts[m]++; });
    return bestOf(counts);
  }

  function botPick() {
    if (settings.diff === "mid" && g.moves.length >= 2 && Math.random() < 0.55) {
      var f = frequentMove();
      if (f) return COUNTER[f];
    }
    if (settings.diff === "hard" && Math.random() < 0.75) {
      var p = predictPlayer();
      if (p) return COUNTER[p];
    }
    return randomMove();
  }

  function multiplier() {
    return Math.min(3, 1 + 0.5 * Math.max(0, g.streak - 1));
  }

  function showScreen(name) {
    screenStart.classList.toggle("active", name === "start");
    screenGame.classList.toggle("active", name === "game");
    homeBtn.classList.toggle("hidden", name !== "game");
  }

  function setResult(text, kind, iconName) {
    resultText.textContent = text;
    resultEl.className = "result " + (kind || "");
    if (iconName) {
      resultIcon.innerHTML = ICONS[iconName];
      resultIcon.className = "r-ico on";
    } else {
      resultIcon.innerHTML = "";
      resultIcon.className = "r-ico";
    }
    restartAnim(resultEl, "anim");
  }

  function renderHud() {
    var cfg = MODES[settings.mode];
    $("scoreVal").textContent = g.score;
    $("playerScore").textContent = g.wins;
    $("botScore").textContent = g.losses;
    $("streakVal").textContent = g.streak;
    $("multVal").textContent = "x" + multiplier().toFixed(1);
    pipsEl.innerHTML = "";

    if (cfg.lives) {
      $("roundLabel").textContent = "Jonlar";
      $("roundVal").textContent = "Raund " + (g.played + 1);
      for (var l = 0; l < cfg.lives; l++) {
        var life = document.createElement("span");
        life.innerHTML = '<svg class="life' + (l < g.lives ? "" : " lost") + '"><use href="#i-heart"/></svg>';
        pipsEl.appendChild(life.firstChild);
      }
    } else {
      $("roundLabel").textContent = "Raund";
      $("roundVal").textContent = Math.min(g.played + 1, cfg.rounds) + "/" + cfg.rounds;
      for (var i = 0; i < cfg.rounds; i++) {
        var pip = document.createElement("i");
        pip.className = "pip" + (g.results[i] ? " " + g.results[i] : "");
        pipsEl.appendChild(pip);
      }
    }
  }

  function addHistory(move, outcome) {
    var item = document.createElement("div");
    item.className = "h-item " + outcome;
    item.innerHTML = useIcon(move || "timeout");
    historyEl.appendChild(item);
    while (historyEl.children.length > 10) historyEl.removeChild(historyEl.firstChild);
  }

  function stopTimer() {
    clearInterval(timerId);
    timerId = null;
    timerWrap.classList.remove("on", "urgent");
    timerText.textContent = "";
    timerRing.style.strokeDashoffset = 0;
  }

  function startTimer(seconds, id) {
    stopTimer();
    var startedAt = Date.now();
    timerWrap.classList.add("on");
    timerId = setInterval(function () {
      if (id !== runId) { stopTimer(); return; }
      var left = seconds - (Date.now() - startedAt) / 1000;
      if (left <= 0) {
        stopTimer();
        resolveRound(null, id);
        return;
      }
      timerText.textContent = Math.ceil(left);
      timerRing.style.strokeDashoffset = RING_LENGTH * (1 - left / seconds);
      timerWrap.classList.toggle("urgent", left <= 1);
    }, 80);
  }

  function setChoicesEnabled(enabled) {
    choiceButtons.forEach(function (b) {
      b.disabled = !enabled;
      if (enabled) b.classList.remove("picked");
    });
  }

  function startGame() {
    var cfg = MODES[settings.mode];
    runId++;
    stopTimer();
    closeModal();
    g = {
      score: 0, wins: 0, losses: 0, draws: 0, streak: 0, bestStreak: 0,
      played: 0, lives: cfg.lives, results: [], moves: [], busy: false, over: false
    };
    historyEl.innerHTML = "";
    setHand(playerHand, "ready");
    setHand(botHand, "ready");
    botHand.classList.remove("spinning", "swap");
    sideYou.className = "side you";
    sideBot.className = "side bot";
    showScreen("game");
    renderHud();
    setResult("Tanlang va jangni boshlang", "", null);
    beginRound();
  }

  function beginRound() {
    var cfg = MODES[settings.mode];
    setChoicesEnabled(true);
    if (cfg.timer) startTimer(cfg.timer, runId);
  }

  function choose(move) {
    if (!g || g.busy || g.over) return;
    stopTimer();
    sfx("click");
    var btn = document.querySelector('.choice[data-choice="' + move + '"]');
    setChoicesEnabled(false);
    btn.classList.add("picked");
    resolveRound(move, runId);
  }

  async function spinBot(finalMove, id) {
    var index = Math.floor(Math.random() * 3);
    var delay = 60;
    botHand.classList.add("spinning");
    for (var step = 0; step < 14; step++) {
      if (id !== runId) return false;
      index = (index + 1) % 3;
      setHand(botHand, MOVES[index]);
      restartAnim(botHand, "swap");
      sfx("tick");
      await wait(delay);
      delay += 14;
    }
    botHand.classList.remove("spinning", "swap");
    setHand(botHand, finalMove);
    restartAnim(botHand, "reveal");
    return true;
  }

  async function resolveRound(move, id) {
    if (!g || g.busy || g.over) return;
    g.busy = true;
    setChoicesEnabled(false);
    sideYou.className = "side you";
    sideBot.className = "side bot";

    var timedOut = move === null;
    var botMove = botPick();
    if (timedOut) botMove = randomMove();

    if (timedOut) {
      setHand(playerHand, "timeout");
      setResult("Vaqt tugadi", "lose", "lose");
    } else {
      setHand(playerHand, move);
      setResult("Kompyuter tanlayapti", "", "wait");
    }
    restartAnim(playerHand, "reveal");

    var ok = timedOut ? (setHand(botHand, botMove), restartAnim(botHand, "reveal"), true) : await spinBot(botMove, id);
    if (!ok || id !== runId) return;

    var outcome;
    if (timedOut) outcome = "lose";
    else if (move === botMove) outcome = "draw";
    else if (BEATS[move] === botMove) outcome = "win";
    else outcome = "lose";

    if (!timedOut) {
      learn(move);
      g.moves.push(move);
    }

    var bonus = DIFF_BONUS[settings.diff];
    if (outcome === "win") {
      g.wins++;
      g.streak++;
      g.bestStreak = Math.max(g.bestStreak, g.streak);
      g.score += Math.round(100 * multiplier() * bonus);
      sideYou.classList.add("winner");
      sideBot.classList.add("loser");
      if (!timedOut) setResult(NAMES[move] + " " + NAMES[botMove] + "ni yengdi. Siz yutdingiz", "win", "win");
      sfx("win");
      buzz(40);
      restartAnim($("playerScore"), "pop");
    } else if (outcome === "lose") {
      g.losses++;
      g.streak = 0;
      if (MODES[settings.mode].lives) g.lives--;
      sideBot.classList.add("winner");
      sideYou.classList.add("loser");
      if (!timedOut) setResult(NAMES[botMove] + " " + NAMES[move] + "ni yengdi. Kompyuter yutdi", "lose", "lose");
      sfx("lose");
      buzz([60, 40, 60]);
      restartAnim($("botScore"), "pop");
    } else {
      g.draws++;
      g.score += Math.round(25 * bonus);
      sideYou.classList.add("drawn");
      sideBot.classList.add("drawn");
      setResult("Durang. Ikkalangiz bir xil tanladingiz", "draw", "draw");
      sfx("draw");
    }

    g.results[g.played] = outcome;
    g.played++;
    addHistory(timedOut ? null : move, outcome);
    renderHud();
    restartAnim($("scoreVal"), "pop");

    if (isFinished()) {
      g.over = true;
      await wait(1300);
      if (id !== runId) return;
      endGame();
      return;
    }

    await wait(500);
    if (id !== runId) return;
    g.busy = false;
    beginRound();
  }

  function isFinished() {
    var cfg = MODES[settings.mode];
    if (cfg.lives) return g.lives <= 0;
    var target = Math.ceil(cfg.rounds / 2);
    return g.wins >= target || g.losses >= target || g.played >= cfg.rounds;
  }

  function stat(value, label) {
    return '<div class="stat"><b>' + value + "</b><span>" + label + "</span></div>";
  }

  function openModal() {
    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");
    $("againBtn").focus();
  }

  function closeModal() {
    modal.classList.remove("open");
    modal.setAttribute("aria-hidden", "true");
  }

  function endGame() {
    var cfg = MODES[settings.mode];
    var place = addToBoard(g.score);
    var won = !cfg.lives && g.wins > g.losses;
    var drawn = !cfg.lives && g.wins === g.losses;
    var title, sub, iconColor;

    if (cfg.lives) {
      title = "O'yin tugadi";
      sub = "Siz " + g.played + " raund davomida omon qoldingiz";
      iconColor = "var(--cyan)";
    } else if (won) {
      title = "G'alaba";
      sub = "Kompyuterni " + g.wins + " : " + g.losses + " hisobida yengdingiz";
      iconColor = "var(--gold)";
    } else if (drawn) {
      title = "Durang";
      sub = "Hisob " + g.wins + " : " + g.losses;
      iconColor = "var(--gold)";
    } else {
      title = "Mag'lubiyat";
      sub = "Hisob " + g.wins + " : " + g.losses + ". Qayta urinib ko'ring";
      iconColor = "var(--pink)";
    }

    var rate = g.played ? Math.round((g.wins / g.played) * 100) : 0;
    $("modalIcon").innerHTML = '<svg style="color:' + iconColor + '"><use href="#i-trophy"/></svg>';
    $("modalTitle").textContent = title;
    $("modalSub").textContent = sub;
    $("modalStats").innerHTML =
      stat(g.score, "Ball") + stat(g.wins, "G'alaba") + stat(g.draws, "Durang") +
      stat(g.losses, "Mag'lubiyat") + stat(g.bestStreak, "Eng uzun seriya") + stat(rate + "%", "Yutish");
    $("modalRank").textContent = place && g.score > 0 ? "Reytingda " + place + "-o'rin" : "";

    if (won || (cfg.lives && g.wins >= 3)) {
      sfx("fanfare");
      confetti();
    } else {
      sfx("over");
    }
    openModal();
  }

  function goToStart() {
    runId++;
    stopTimer();
    closeModal();
    g = null;
    renderBoard();
    showScreen("start");
  }

  function updateDiffUi() {
    $("diffChips").setAttribute("data-level", settings.diff);
    $("diffNote").textContent = DIFF_NOTES[settings.diff];
  }

  function pickSetting(event, attr, key, containerId) {
    var chip = event.target.closest(".chip");
    if (!chip) return;
    settings[key] = chip.getAttribute(attr);
    setActiveChip(containerId, attr, settings[key]);
    updateDiffUi();
    saveSettings();
    sfx("click");
  }

  $("modeChips").addEventListener("click", function (e) { pickSetting(e, "data-mode", "mode", "modeChips"); });
  $("diffChips").addEventListener("click", function (e) { pickSetting(e, "data-diff", "diff", "diffChips"); });

  nameInput.addEventListener("input", function () {
    settings.name = nameInput.value.trim();
    saveSettings();
  });

  $("startBtn").addEventListener("click", function () {
    sfx("click");
    startGame();
  });

  choiceButtons.forEach(function (b) {
    b.addEventListener("click", function () { choose(b.getAttribute("data-choice")); });
  });

  $("againBtn").addEventListener("click", startGame);
  $("menuBtn").addEventListener("click", goToStart);
  homeBtn.addEventListener("click", goToStart);

  var fx = $("fx");
  var fctx = fx.getContext("2d");
  var flakes = [];
  var stars = [];
  var fxRunning = false;

  function buildFx() {
    fx.width = innerWidth;
    fx.height = innerHeight;
    var count = innerWidth < 600 ? 45 : 90;
    flakes = [];
    stars = [];
    for (var i = 0; i < count; i++) {
      flakes.push({
        x: Math.random() * fx.width, y: Math.random() * fx.height,
        r: 1 + Math.random() * 2.8, s: 0.4 + Math.random() * 1.1,
        d: Math.random() * Math.PI * 2, o: 0.35 + Math.random() * 0.55
      });
    }
    for (var k = 0; k < 40; k++) {
      stars.push({ x: Math.random() * fx.width, y: Math.random() * fx.height * 0.7, r: 0.5 + Math.random() * 1.1, p: Math.random() * 6.28 });
    }
  }

  function drawFx(t) {
    if (!settings.snow) {
      fctx.clearRect(0, 0, fx.width, fx.height);
      fxRunning = false;
      return;
    }
    fctx.clearRect(0, 0, fx.width, fx.height);
    stars.forEach(function (s) {
      fctx.globalAlpha = 0.25 + 0.5 * Math.abs(Math.sin(t / 900 + s.p));
      fctx.fillStyle = "#cfe0ff";
      fctx.beginPath();
      fctx.arc(s.x, s.y, s.r, 0, 6.283);
      fctx.fill();
    });
    fctx.fillStyle = "#ffffff";
    flakes.forEach(function (f) {
      f.y += f.s;
      f.x += Math.sin(f.d + t / 1500) * 0.4 + 0.12;
      if (f.y > fx.height + 6) { f.y = -6; f.x = Math.random() * fx.width; }
      if (f.x > fx.width + 6) f.x = -6;
      fctx.globalAlpha = f.o;
      fctx.beginPath();
      fctx.arc(f.x, f.y, f.r, 0, 6.283);
      fctx.fill();
    });
    fctx.globalAlpha = 1;
    requestAnimationFrame(drawFx);
  }

  function startFx() {
    if (fxRunning || !settings.snow) return;
    fxRunning = true;
    requestAnimationFrame(drawFx);
  }

  function updateSnowBtn() {
    snowBtn.classList.toggle("on", settings.snow);
  }

  snowBtn.addEventListener("click", function () {
    settings.snow = !settings.snow;
    saveSettings();
    updateSnowBtn();
    startFx();
    sfx("click");
  });

  window.addEventListener("resize", buildFx);

  soundBtn.addEventListener("click", function () {
    settings.sound = !settings.sound;
    saveSettings();
    updateSoundIcon();
    sfx("click");
  });

  document.addEventListener("keydown", function (e) {
    var modalOpen = modal.classList.contains("open");
    var inGame = screenGame.classList.contains("active");

    if (e.key === "Escape") {
      if (inGame) goToStart();
      return;
    }
    if (e.key === "Enter") {
      if (e.target.tagName === "BUTTON") return;
      if (modalOpen) startGame();
      else if (!inGame) startGame();
      return;
    }
    if (inGame && !modalOpen) {
      if (e.key === "1") choose("rock");
      if (e.key === "2") choose("paper");
      if (e.key === "3") choose("scissors");
    }
  });

  var cv = $("confetti");
  var ctx = cv.getContext("2d");

  function confetti() {
    cv.width = innerWidth;
    cv.height = innerHeight;
    var colors = ["#2F6BFF", "#22e0ff", "#2bf5a0", "#ff4d8d", "#ffc83d"];
    var parts = [];
    for (var i = 0; i < 140; i++) {
      parts.push({
        x: innerWidth / 2, y: innerHeight * 0.4,
        vx: (Math.random() - 0.5) * 16, vy: -Math.random() * 15 - 4,
        s: Math.random() * 8 + 4, c: colors[Math.floor(Math.random() * colors.length)],
        r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4
      });
    }
    var frames = 0;
    function tick() {
      ctx.clearRect(0, 0, cv.width, cv.height);
      parts.forEach(function (p) {
        p.vy += 0.35; p.x += p.vx; p.y += p.vy; p.r += p.vr;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.r);
        ctx.fillStyle = p.c;
        ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
        ctx.restore();
      });
      frames++;
      if (frames < 200) requestAnimationFrame(tick);
      else ctx.clearRect(0, 0, cv.width, cv.height);
    }
    tick();
  }

  var saved = loadJson(SETTINGS_KEY, null);
  if (saved && typeof saved === "object") {
    if (MODES[saved.mode]) settings.mode = saved.mode;
    if (DIFF_BONUS[saved.diff]) settings.diff = saved.diff;
    if (typeof saved.name === "string") settings.name = saved.name;
    if (typeof saved.sound === "boolean") settings.sound = saved.sound;
    if (typeof saved.snow === "boolean") settings.snow = saved.snow;
  }
  nameInput.value = settings.name;
  setActiveChip("modeChips", "data-mode", settings.mode);
  setActiveChip("diffChips", "data-diff", settings.diff);
  updateSoundIcon();
  updateSnowBtn();
  updateDiffUi();
  renderBoard();
  buildFx();
  startFx();
})();
