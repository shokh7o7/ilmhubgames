var icons = ["fa-rocket", "fa-bolt", "fa-ghost", "fa-gem", "fa-dragon", "fa-cat", "fa-crown", "fa-fire"];
var first = null;
var lock = false;
var moves = 0;
var matched = 0;
var best = 0;

function updateStats() {
  document.getElementById("moves").textContent = moves;
  document.getElementById("pairs").textContent = matched + " / 8";
  document.getElementById("best").textContent = best === 0 ? "-" : best;
}

function startGame() {
  var deck = icons.concat(icons);
  deck.sort(function () {
    return Math.random() - 0.5;
  });
  var board = document.getElementById("board");
  board.innerHTML = "";
  for (var i = 0; i < deck.length; i++) {
    var card = document.createElement("button");
    card.className = "memory-card";
    card.setAttribute("data-icon", deck[i]);
    card.setAttribute("onclick", "flipCard(this)");
    card.innerHTML = '<span class="face front"><i class="fa-solid fa-question"></i></span><span class="face back"><i class="fa-solid ' + deck[i] + '"></i></span>';
    board.appendChild(card);
  }
  first = null;
  lock = false;
  moves = 0;
  matched = 0;
  document.getElementById("status").textContent = "Juftliklarni toping";
  updateStats();
}

function checkPair(a, b) {
  if (a.getAttribute("data-icon") === b.getAttribute("data-icon")) {
    a.classList.add("matched");
    b.classList.add("matched");
    matched = matched + 1;
    if (matched === 8) {
      if (best === 0 || moves < best) {
        best = moves;
      }
      document.getElementById("status").textContent = "Tabriklaymiz! " + moves + " yurishda yutdingiz";
    }
    return;
  }
  lock = true;
  setTimeout(function () {
    a.classList.remove("flipped");
    b.classList.remove("flipped");
    lock = false;
  }, 800);
}

function flipCard(card) {
  if (lock || card.classList.contains("flipped")) {
    return;
  }
  card.classList.add("flipped");
  if (first === null) {
    first = card;
    return;
  }
  moves = moves + 1;
  var second = first;
  first = null;
  checkPair(second, card);
  updateStats();
}

startGame();