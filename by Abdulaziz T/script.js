const nicknameInput = document.getElementById("nicknameInput");
const timeButtons = document.querySelectorAll(".time-btn");
const mainClickBtn = document.getElementById("mainClickBtn");
const cursorGraphic = document.getElementById("cursorGraphic");
const centerBigNumber = document.getElementById("centerBigNumber");
const btnMainText = document.getElementById("btnMainText");

const timerDisplay = document.getElementById("timerDisplay");
const selectedDurationLabel = document.getElementById("selectedDurationLabel");
const scoreDisplay = document.getElementById("scoreDisplay");
const cpsDisplay = document.getElementById("cpsDisplay");
const statusMessage = document.getElementById("statusMessage");
const leaderboardList = document.getElementById("leaderboardList");

const resultModal = document.getElementById("resultModal");
const resultPlayerName = document.getElementById("resultPlayerName");
const finalScoreText = document.getElementById("finalScoreText");
const finalCpsText = document.getElementById("finalCpsText");
const replayBtn = document.getElementById("replayBtn");

const STORAGE_KEY = "click_challenge_scores_v3";

const rivals = [
  { name: "Do‘st", score: 87, isPlayer: false },
  { name: "Sardor", score: 84, isPlayer: false },
  { name: "Javohir", score: 80, isPlayer: false },
  { name: "Behzod", score: 76, isPlayer: false }
];

let selectedDuration = 10;
let timeLeft = 10.0;
let score = 0;
let gameState = "idle";
let countdownInterval = null;
let gameInterval = null;

function getSavedBestScore() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved !== null) {
    return Number(saved);
  }
  return 0;
}

function getCurrentPlayerName() {
  const entered = nicknameInput.value.trim();
  if (entered !== "") {
    return entered;
  }
  return "You";
}

function renderLeaderboard(activeScore) {
  const playerName = getCurrentPlayerName();
  const list = [];

  for (let i = 0; i < rivals.length; i++) {
    list.push({
      name: rivals[i].name,
      score: rivals[i].score,
      isPlayer: false
    });
  }

  list.push({
    name: playerName,
    score: activeScore,
    isPlayer: true
  });

  list.sort(function (a, b) {
    if (b.score !== a.score) {
      return b.score - a.score;
    }
    if (a.isPlayer) {
      return 1;
    }
    if (b.isPlayer) {
      return -1;
    }
    return 0;
  });

  leaderboardList.innerHTML = "";

  for (let i = 0; i < list.length; i++) {
    const entry = list[i];
    const li = document.createElement("li");
    li.classList.add("lb-item");

    if (entry.isPlayer) {
      li.classList.add("top-1");
    }

    let rankHTML = "";
    if (i === 0) {
      rankHTML = '<span class="rank-badge crown-gold">👑</span>';
    } else if (i === 1) {
      rankHTML = '<span class="rank-badge crown-silver">👑</span>';
    } else if (i === 2) {
      rankHTML = '<span class="rank-badge crown-bronze">👑</span>';
    } else {
      rankHTML = '<span class="rank-badge">' + (i + 1) + "</span>";
    }

    li.innerHTML =
      '<div class="lb-left">' +
      rankHTML +
      '<span class="lb-name">' + entry.name + "</span>" +
      "</div>" +
      '<span class="lb-score">' + entry.score + "</span>";

    leaderboardList.appendChild(li);
  }
}

nicknameInput.addEventListener("input", function () {
  if (gameState === "idle") {
    renderLeaderboard(getSavedBestScore());
  }
});

for (let i = 0; i < timeButtons.length; i++) {
  timeButtons[i].addEventListener("click", function () {
    if (gameState !== "idle") {
      return;
    }

    for (let j = 0; j < timeButtons.length; j++) {
      timeButtons[j].classList.remove("active");
    }

    this.classList.add("active");
    selectedDuration = Number(this.getAttribute("data-time"));
    timeLeft = selectedDuration;

    timerDisplay.textContent = selectedDuration.toFixed(1);
    selectedDurationLabel.textContent = "Tanlangan: " + selectedDuration + "s";
  });
}

function setTimeButtonsDisabled(disabledState) {
  for (let i = 0; i < timeButtons.length; i++) {
    timeButtons[i].disabled = disabledState;
  }
}

function startCountdown() {
  gameState = "countdown";
  score = 0;
  scoreDisplay.textContent = "0";
  cpsDisplay.textContent = "0.0";
  setTimeButtonsDisabled(true);
  nicknameInput.disabled = true;

  renderLeaderboard(0);

  let prepSeconds = 3;
  cursorGraphic.classList.add("hidden");
  centerBigNumber.classList.remove("hidden");
  centerBigNumber.textContent = prepSeconds;
  btnMainText.textContent = "Tayyorlaning...";
  statusMessage.textContent = "O‘yin boshlanishiga: " + prepSeconds + "s";

  countdownInterval = setInterval(function () {
    prepSeconds = prepSeconds - 1;

    if (prepSeconds > 0) {
      centerBigNumber.textContent = prepSeconds;
      statusMessage.textContent = "O‘yin boshlanishiga: " + prepSeconds + "s";
    } else {
      clearInterval(countdownInterval);
      startPlaying();
    }
  }, 1000);
}

function startPlaying() {
  gameState = "playing";
  timeLeft = selectedDuration;
  score = 0;

  centerBigNumber.textContent = "0";
  btnMainText.textContent = "Bosing!";
  statusMessage.textContent = "Tezroq bosing!";
  mainClickBtn.classList.add("active-playing");

  gameInterval = setInterval(function () {
    timeLeft = timeLeft - 0.1;

    if (timeLeft <= 0) {
      timeLeft = 0;
      timerDisplay.textContent = "0.0";
      finishGame();
    } else {
      timerDisplay.textContent = timeLeft.toFixed(1);
      const elapsed = selectedDuration - timeLeft;
      if (elapsed > 0) {
        const currentCps = score / elapsed;
        cpsDisplay.textContent = currentCps.toFixed(1);
      }
    }
  }, 100);
}

function finishGame() {
  clearInterval(gameInterval);
  gameState = "finished";
  mainClickBtn.classList.remove("active-playing");

  const finalCps = (score / selectedDuration).toFixed(1);
  cpsDisplay.textContent = finalCps;
  statusMessage.textContent = "Vaqt tugadi!";

  const bestScore = getSavedBestScore();
  if (score > bestScore) {
    localStorage.setItem(STORAGE_KEY, String(score));
  }

  renderLeaderboard(Math.max(score, bestScore));

  resultPlayerName.textContent = getCurrentPlayerName();
  finalScoreText.textContent = score;
  finalCpsText.textContent = finalCps;
  resultModal.classList.remove("hidden");
}

function resetGame() {
  clearInterval(countdownInterval);
  clearInterval(gameInterval);

  gameState = "idle";
  score = 0;
  timeLeft = selectedDuration;

  scoreDisplay.textContent = "0";
  cpsDisplay.textContent = "0.0";
  timerDisplay.textContent = selectedDuration.toFixed(1);
  statusMessage.textContent = "Vaqtni tanlang va bosing";

  centerBigNumber.classList.add("hidden");
  cursorGraphic.classList.remove("hidden");
  btnMainText.textContent = "Boshing!";
  mainClickBtn.classList.remove("active-playing");

  setTimeButtonsDisabled(false);
  nicknameInput.disabled = false;
  resultModal.classList.add("hidden");

  renderLeaderboard(getSavedBestScore());
}

mainClickBtn.addEventListener("click", function () {
  if (gameState === "idle") {
    startCountdown();
  } else if (gameState === "playing") {
    score = score + 1;
    scoreDisplay.textContent = score;
    centerBigNumber.textContent = score;

    renderLeaderboard(score);

    mainClickBtn.classList.add("clicked");
    setTimeout(function () {
      mainClickBtn.classList.remove("clicked");
    }, 60);
  }
});

replayBtn.addEventListener("click", function () {
  resetGame();
});

renderLeaderboard(getSavedBestScore());