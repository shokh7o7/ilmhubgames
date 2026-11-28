var games = window.GAMES || [];
var groupName = window.GROUP_NAME || "IlmHub";
var storageKey = "ilmhub_votes_v1";

var votes = { counts: {}, mine: {} };
var storageWorks = true;
var sortMode = "votes";
var searchText = "";
var gridAnimated = false;
var gameCloseTimer = null;
var toastTimer = null;

var featuredBox = document.querySelector("#featured");
var featuredInner = document.querySelector("#featuredInner");
var podiumBox = document.querySelector("#podium");
var grid = document.querySelector("#grid");
var resultCount = document.querySelector("#resultCount");
var searchInput = document.querySelector("#search");
var gameView = document.querySelector("#gameView");
var gameFrame = document.querySelector("#gameFrame");
var dialogWrap = document.querySelector("#dialogWrap");
var drawerWrap = document.querySelector("#drawerWrap");
var burger = document.querySelector("#burger");
var toast = document.querySelector("#toast");

var icons = {
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z" fill="currentColor"/></svg>',
  heart: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-9.4-9.3C1.400 8.100 3.500 5 6.800 5c2 0 3.600 1.100 5.200 3 1.600-1.900 3.200-3 5.200-3 3.300 0 5.400 3.100 4.200 6.200-1.900 4.700-9.400 9.300-9.400 9.300z"/></svg>',
  lock: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 10.500V8a4 4 0 0 1 8 0v2.500" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="15.500" r="1.400" fill="currentColor"/></svg>',
  rank: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 20V11M12 20V4M18 20v-6" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round"/></svg>'
};

var medalColors = {
  1: ["#f7d774", "#c99a1e", "#8a6508"],
  2: ["#e8edf6", "#9aa5b8", "#5d6881"],
  3: ["#e8ad82", "#a8683a", "#6b3f1f"]
};

function medalSvg(place) {
  var c = medalColors[place];
  return '<svg class="medal" viewBox="0 0 52 64" aria-hidden="true">' +
    '<path d="M12 1h11l6 20H17z" fill="#3f55d6"/>' +
    '<path d="M40 1H29l-6 20h12z" fill="#8b7cff"/>' +
    '<circle cx="26" cy="40" r="20" fill="' + c[0] + '" stroke="' + c[1] + '" stroke-width="3"/>' +
    '<circle cx="26" cy="40" r="14.500" fill="none" stroke="' + c[1] + '" stroke-width="1.600" stroke-opacity=".7"/>' +
    '<text x="26" y="47" text-anchor="middle" font-family="Chakra Petch, Segoe UI, sans-serif" font-size="20" font-weight="700" fill="' + c[2] + '">' + place + '</text>' +
    '</svg>';
}

function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, function (ch) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
  });
}

function assetUrl(path) {
  return escapeHtml(encodeURI(path));
}

function loadVotes() {
  try {
    var raw = localStorage.getItem(storageKey);
    if (raw) {
      var saved = JSON.parse(raw);
      if (saved && saved.counts && saved.mine) {
        votes = saved;
      }
    }
  } catch (error) {
    storageWorks = false;
  }
}

function saveVotes() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(votes));
  } catch (error) {
    storageWorks = false;
  }
}

function voteCount(id) {
  return votes.counts[id] || 0;
}

function findGame(id) {
  return games.filter(function (game) {
    return game.id === id;
  })[0];
}

function rankedGames() {
  return games
    .filter(function (game) {
      return voteCount(game.id) > 0;
    })
    .sort(function (a, b) {
      return voteCount(b.id) - voteCount(a.id) || a.title.localeCompare(b.title);
    });
}

function placeOf(id) {
  var list = rankedGames();
  for (var i = 0; i < list.length; i++) {
    if (list[i].id === id) {
      return i + 1;
    }
  }
  return 0;
}

function renderFeatured() {
  var ranked = rankedGames();
  var game = ranked[0] || games[0];

  if (!game) {
    featuredBox.hidden = true;
    return;
  }

  var count = voteCount(game.id);
  var place = placeOf(game.id);
  var voted = votes.mine[game.id];
  var label = count > 0 ? "Eng ko'p ovoz olgan o'yin" : "Tanlangan o'yin";
  var rankChip = place ? '<span class="meta-chip rank">' + icons.rank + "Reytingda " + place + "-o'rin</span>" : "";

  featuredBox.hidden = false;
  featuredBox.classList.toggle("ready", featuredInner.innerHTML !== "");
  featuredInner.innerHTML =
      '<div class="hero-copy">' +
        '<span class="eyebrow">' + label + "</span>" +
        "<h1>" + escapeHtml(game.title) + "</h1>" +
        '<p class="hero-author">Muallif: <b>' + escapeHtml(game.author) + "</b></p>" +
        '<div class="meta-row">' +
          '<span class="meta-chip votes">' + icons.heart.replace("<svg", '<svg fill="currentColor"') + count + " ovoz</span>" +
          rankChip +
        "</div>" +
        '<div class="btn-row">' +
          '<button class="btn primary" type="button" data-play="' + escapeHtml(game.id) + '">' + icons.play + "O'ynash</button>" +
          '<button class="btn' + (voted ? " vote-on" : "") + '" type="button" data-vote="' + escapeHtml(game.id) + '" aria-pressed="' + (voted ? "true" : "false") + '">' +
            icons.heart.replace("<svg", '<svg fill="none" stroke="currentColor" stroke-width="2"') + (voted ? "Ovoz berilgan" : "Ovoz berish") +
          "</button>" +
        "</div>" +
      "</div>" +
      '<div class="hero-art"><img src="' + assetUrl(game.icon) + '" alt="' + escapeHtml(game.title) + '"></div>';
}

function renderPodium() {
  var ranked = rankedGames();
  var html = "";

  for (var place = 1; place <= 3; place++) {
    var game = ranked[place - 1];
    if (game) {
      html +=
        '<article class="place p' + place + '">' +
          medalSvg(place) +
          '<img class="place-art" src="' + assetUrl(game.icon) + '" alt="">' +
          '<div class="place-text"><b>' + escapeHtml(game.title) + "</b>" +
          "<span>" + escapeHtml(game.author) + "</span>" +
          '<span class="count">' + voteCount(game.id) + " ovoz</span></div>" +
        "</article>";
    } else {
      html +=
        '<article class="place p' + place + ' empty">' +
          medalSvg(place) +
          '<div class="place-text"><b>Bo\'sh o\'rin</b><span>Ovoz berib, o\'yinni shu yerga chiqaring</span></div>' +
        "</article>";
    }
  }

  podiumBox.innerHTML = html;
}

function visibleGames() {
  var query = searchText.trim().toLowerCase();

  var list = games.filter(function (game) {
    return !query || (game.title + " " + game.author).toLowerCase().indexOf(query) > -1;
  });

  list.sort(function (a, b) {
    if (!!a.pinned !== !!b.pinned) {
      return a.pinned ? -1 : 1;
    }
    if (sortMode === "votes") {
      return voteCount(b.id) - voteCount(a.id) || a.title.localeCompare(b.title);
    }
    return a.title.localeCompare(b.title);
  });

  return list;
}

function cardHtml(game, index) {
  var enter = gridAnimated ? "" : " enter";
  var style = ' style="--i:' + index + '"';
  var cover =
    '<img class="cover-bg" src="' + assetUrl(game.icon) + '" alt="">' +
    '<img class="cover-icon" src="' + assetUrl(game.icon) + '" alt="' + escapeHtml(game.title) + '">';

  var place = placeOf(game.id);
  var voted = votes.mine[game.id];
  var badge = place && place <= 3 ? '<span class="rank-badge r' + place + '">#' + place + "</span>" : place ? '<span class="rank-badge">#' + place + "</span>" : "";

  return (
    '<article class="card' + enter + '"' + style + ">" +
      '<div class="cover" data-play="' + escapeHtml(game.id) + '">' +
        cover + badge +
        '<button class="play-btn" type="button" data-play="' + escapeHtml(game.id) + '">' + icons.play + "O'ynash</button>" +
      "</div>" +
      '<div class="card-body">' +
        '<div class="card-text"><h3>' + escapeHtml(game.title) + "</h3><p>by " + escapeHtml(game.author) + "</p></div>" +
        '<button class="vote-btn' + (voted ? " on" : "") + '" type="button" data-vote="' + escapeHtml(game.id) + '" aria-pressed="' + (voted ? "true" : "false") + '" aria-label="Ovoz berish">' +
          icons.heart + "<span>" + voteCount(game.id) + "</span>" +
        "</button>" +
      "</div>" +
    "</article>"
  );
}

function renderGrid() {
  var list = visibleGames();

  resultCount.textContent = list.length + " ta o'yin topildi";

  if (!list.length) {
    grid.innerHTML = '<div class="empty-state"><b>Hech narsa topilmadi</b><span>Qidiruv so\'zini o\'zgartirib ko\'ring.</span></div>';
    return;
  }

  grid.innerHTML = list.map(cardHtml).join("");
  gridAnimated = true;
}

function renderAll() {
  renderFeatured();
  renderPodium();
  renderGrid();
}

function pulseVote(id) {
  var buttons = document.querySelectorAll("[data-vote]");
  for (var i = 0; i < buttons.length; i++) {
    if (buttons[i].getAttribute("data-vote") === id) {
      buttons[i].classList.add("pulse");
    }
  }
}

function toggleVote(id) {
  var game = findGame(id);
  if (!game) {
    return;
  }

  if (votes.mine[id]) {
    delete votes.mine[id];
    votes.counts[id] = Math.max(0, voteCount(id) - 1);
    showToast("Ovozingiz qaytarib olindi");
  } else {
    votes.mine[id] = true;
    votes.counts[id] = voteCount(id) + 1;
    showToast(game.title + " uchun ovoz berildi");
  }

  saveVotes();
  renderAll();
  pulseVote(id);

  if (!storageWorks) {
    showDialog("Ovoz saqlanmadi", "Brauzer ovozlarni saqlashga ruxsat bermayapti. Sahifani yopsangiz, ovozlar yo'qoladi.", "lock");
  }
}

function showToast(text) {
  toast.textContent = text;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () {
    toast.classList.remove("show");
  }, 2200);
}

function showDialog(title, text, iconName) {
  document.querySelector("#dialogTitle").textContent = title;
  document.querySelector("#dialogText").textContent = text;
  document.querySelector("#dialogIcon").innerHTML = icons[iconName || "lock"];
  dialogWrap.classList.add("open");
  dialogWrap.setAttribute("aria-hidden", "false");
  document.querySelector("#dialogOk").focus();
}

function closeDialog() {
  dialogWrap.classList.remove("open");
  dialogWrap.setAttribute("aria-hidden", "true");
}

function updateScrollLock() {
  var locked = gameView.classList.contains("open") || drawerWrap.classList.contains("open");
  document.body.classList.toggle("locked", locked);
}

function openGame(id) {
  var game = findGame(id);
  if (!game) {
    return;
  }

  clearTimeout(gameCloseTimer);
  document.querySelector("#gameTitle").textContent = game.title;
  document.querySelector("#gameAuthor").textContent = "Muallif: " + game.author;
  document.querySelector("#gameTab").setAttribute("href", encodeURI(game.path));
  gameFrame.src = encodeURI(game.path);
  gameView.classList.add("open");
  gameView.setAttribute("aria-hidden", "false");
  updateScrollLock();
  document.querySelector("#gameClose").focus();
}

function closeGame() {
  gameView.classList.remove("open");
  gameView.setAttribute("aria-hidden", "true");
  updateScrollLock();
  gameCloseTimer = setTimeout(function () {
    gameFrame.src = "about:blank";
  }, 450);
}

function openDrawer() {
  drawerWrap.classList.add("open");
  drawerWrap.setAttribute("aria-hidden", "false");
  burger.setAttribute("aria-expanded", "true");
  updateScrollLock();
}

function closeDrawer() {
  drawerWrap.classList.remove("open");
  drawerWrap.setAttribute("aria-hidden", "true");
  burger.setAttribute("aria-expanded", "false");
  updateScrollLock();
}

function setActiveChip(groupId, button) {
  var chips = document.querySelectorAll("#" + groupId + " .chip");
  for (var i = 0; i < chips.length; i++) {
    var active = chips[i] === button;
    chips[i].classList.toggle("active", active);
    chips[i].setAttribute("aria-pressed", active ? "true" : "false");
  }
}

document.addEventListener("click", function (event) {
  var playTarget = event.target.closest("[data-play]");
  var voteTarget = event.target.closest("[data-vote]");

  if (voteTarget) {
    toggleVote(voteTarget.getAttribute("data-vote"));
  } else if (playTarget) {
    openGame(playTarget.getAttribute("data-play"));
  }
});

document.addEventListener("keydown", function (event) {
  if (event.key !== "Escape") {
    return;
  }

  if (dialogWrap.classList.contains("open")) {
    closeDialog();
  } else if (gameView.classList.contains("open")) {
    closeGame();
  } else if (drawerWrap.classList.contains("open")) {
    closeDrawer();
  }
});

document.querySelector("#sortChips").addEventListener("click", function (event) {
  var button = event.target.closest("[data-sort]");
  if (!button) {
    return;
  }
  sortMode = button.getAttribute("data-sort");
  setActiveChip("sortChips", button);
  renderGrid();
});

searchInput.addEventListener("input", function () {
  searchText = searchInput.value;
  renderGrid();
});

document.querySelector("#gameClose").addEventListener("click", closeGame);
document.querySelector("#dialogOk").addEventListener("click", closeDialog);
dialogWrap.addEventListener("click", function (event) {
  if (event.target === dialogWrap) {
    closeDialog();
  }
});

burger.addEventListener("click", openDrawer);
document.querySelector("#drawerClose").addEventListener("click", closeDrawer);
document.querySelector("#drawerShade").addEventListener("click", closeDrawer);
drawerWrap.addEventListener("click", function (event) {
  if (event.target.closest("a")) {
    closeDrawer();
  }
});

document.querySelector("#groupName").textContent = groupName;
document.querySelector("#drawerGroup").textContent = groupName;

loadVotes();
renderAll();
