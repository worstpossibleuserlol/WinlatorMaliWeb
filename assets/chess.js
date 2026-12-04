(function () {
  "use strict";

  const root = document.getElementById("lab-chess");
  if (!root) return;

  const $ = (id) => document.getElementById(id);
  const ui = {
    board: $("chess-board"),
    status: $("chess-game-status"),
    engine: $("chess-engine-status"),
    botElo: $("chess-bot-elo"),
    color: $("chess-player-color"),
    clockMode: $("chess-time-control"),
    newGame: $("chess-new-game"),
    undo: $("chess-undo"),
    hint: $("chess-hint"),
    flip: $("chess-flip"),
    resign: $("chess-resign"),
    claimDraw: $("chess-claim-draw"),
    copyPgn: $("chess-copy-pgn"),
    downloadPgn: $("chess-download-pgn"),
    showLegal: $("chess-show-legal"),
    sound: $("chess-sound"),
    promotion: $("chess-promotion"),
    moves: $("chess-moves"),
    moveCount: $("chess-move-count"),
    botName: $("chess-bot-name"),
    botRating: $("chess-bot-rating"),
    botClock: $("chess-bot-clock"),
    userName: $("chess-user-name"),
    userAvatar: $("chess-user-avatar"),
    profileAvatar: $("chess-user-avatar-profile"),
    userRating: $("chess-user-rating"),
    profileRating: $("chess-profile-rating"),
    userClock: $("chess-user-clock"),
    bestRating: $("chess-best-rating"),
    games: $("chess-games-played"),
    record: $("chess-record"),
    result: $("chess-match-result"),
    matchHistory: $("chess-match-history"),
    profileName: $("chess-profile-name"),
    resetRating: $("chess-reset-rating")
  };

  const storageKey = "winlator-mali-chess-profile-v1";
  const botOptions = {
    100: { title: "Beginner", multi: 6, weights: [0.04, 0.06, 0.10, 0.16, 0.24, 0.40], depth: 6 },
    400: { title: "Casual", multi: 6, weights: [0.18, 0.20, 0.19, 0.17, 0.14, 0.12], depth: 7 },
    600: { title: "Rookie", multi: 5, weights: [0.35, 0.25, 0.18, 0.13, 0.07, 0.02], depth: 8 },
    800: { title: "Club", multi: 4, weights: [0.54, 0.25, 0.12, 0.06, 0.02, 0.01], depth: 9 },
    1400: { title: "Intermediate", multi: 1 },
    1800: { title: "Advanced", multi: 1 },
    2200: { title: "Expert", multi: 1 },
    2600: { title: "Master", multi: 1 },
    3000: { title: "Elite", multi: 1 }
  };
  const pieces = {
    w: { k: "♔", q: "♕", r: "♖", b: "♗", n: "♘", p: "♙" },
    b: { k: "♚", q: "♛", r: "♜", b: "♝", n: "♞", p: "♟︎" }
  };
  const pieceNames = { k: "king", q: "queen", r: "rook", b: "bishop", n: "knight", p: "pawn" };

  let Chess = null;
  let game = null;
  let humanColor = "w";
  let selectedSquare = null;
  let pendingPromotion = null;
  let boardFlipped = false;
  let gameToken = 0;
  let gameActive = false;
  let gameFinished = false;
  let activeBotElo = 400;
  let engine = null;
  let engineReady = false;
  let enginePromise = null;
  let engineBusy = false;
  let pendingSearch = null;
  let engineInitResolve = null;
  let engineInitReject = null;
  let readyWaiters = [];
  let clockTimer = null;
  let clockLastTick = 0;
  let clockRemaining = { w: 600, b: 600 };
  let clockConfig = { seconds: 600, increment: 0 };
  let profile = {
    name: "You",
    rating: 400,
    bestRating: 400,
    games: 0,
    wins: 0,
    losses: 0,
    draws: 0,
    history: []
  };

  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || "null");
    if (saved && typeof saved === "object") {
      profile = {
        ...profile,
        name: typeof saved.name === "string" ? saved.name.slice(0, 20) : "You",
        rating: Number.isFinite(saved.rating) ? Math.max(100, Math.round(saved.rating)) : 400,
        bestRating: Number.isFinite(saved.bestRating) ? Math.max(100, Math.round(saved.bestRating)) : 400,
        games: Number.isFinite(saved.games) ? Math.max(0, saved.games) : 0,
        wins: Number.isFinite(saved.wins) ? Math.max(0, saved.wins) : 0,
        losses: Number.isFinite(saved.losses) ? Math.max(0, saved.losses) : 0,
        draws: Number.isFinite(saved.draws) ? Math.max(0, saved.draws) : 0,
        history: Array.isArray(saved.history) ? saved.history.slice(0, 8) : []
      };
    }
  } catch {
    // Keep a usable in-memory profile when browser storage is unavailable.
  }

  function saveProfile() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(profile));
      return true;
    } catch {
      return false;
    }
  }

  function setText(node, value) {
    if (node) node.textContent = String(value);
  }

  function botElo() {
    return Number(ui.botElo.value) || 400;
  }

  function botTitle(elo) {
    return (botOptions[elo] || botOptions[400]).title;
  }

  function renderProfile() {
    setText(ui.userName, profile.name || "You");
    setText(ui.userRating, profile.rating);
    setText(ui.profileRating, profile.rating);
    setText(ui.bestRating, profile.bestRating);
    setText(ui.games, profile.games);
    setText(ui.record, profile.wins + "-" + profile.losses + "-" + profile.draws);
    const initial = (profile.name || "Y").trim().charAt(0).toUpperCase() || "Y";
    setText(ui.userAvatar, initial);
    setText(ui.profileAvatar, initial);
    setText(ui.profileName, profile.name || "You");
    const elo = gameActive && !gameFinished ? activeBotElo : botElo();
    setText(ui.botName, "Stockfish · " + botTitle(elo));
    setText(ui.botRating, elo + " ELO");
    renderMatchHistory();
  }

  function renderMatchHistory() {
    if (!ui.matchHistory) return;
    ui.matchHistory.replaceChildren();
    if (!profile.history.length) {
      const empty = document.createElement("p");
      empty.className = "chess-empty-history";
      empty.textContent = "Your completed games will appear here.";
      ui.matchHistory.append(empty);
      return;
    }
    profile.history.slice(0, 5).forEach((match) => {
      const row = document.createElement("div");
      row.className = "chess-history-row";
      const left = document.createElement("div");
      const title = document.createElement("strong");
      title.textContent = match.result === "win" ? "Win" : match.result === "loss" ? "Loss" : "Draw";
      const detail = document.createElement("span");
      detail.textContent = "Stockfish " + match.botElo + " · " + new Date(match.date).toLocaleDateString();
      left.append(title, detail);
      const delta = document.createElement("b");
      delta.className = match.delta >= 0 ? "is-up" : "is-down";
      delta.textContent = (match.delta > 0 ? "+" : "") + match.delta;
      row.append(left, delta);
      ui.matchHistory.append(row);
    });
  }

  function updateBotProfile() {
    const elo = gameActive && !gameFinished ? activeBotElo : botElo();
    setText(ui.botName, "Stockfish · " + botTitle(elo));
    setText(ui.botRating, elo + " ELO");
    if (gameActive && !gameFinished && botElo() !== activeBotElo) {
      setStatus("Opponent changed. Start a new game to apply the new rating.");
    }
  }

  function setStatus(message, kind) {
    setText(ui.status, message);
    if (ui.status) {
      ui.status.classList.toggle("is-warning", kind === "warning");
      ui.status.classList.toggle("is-result", kind === "result");
    }
  }

  function formatClock(seconds) {
    const safe = Math.max(0, Math.ceil(seconds));
    const minutes = Math.floor(safe / 60);
    const remainder = safe % 60;
    return minutes + ":" + String(remainder).padStart(2, "0");
  }

  function renderClocks() {
    const botColor = humanColor === "w" ? "b" : "w";
    setText(ui.userClock, clockConfig.seconds ? formatClock(clockRemaining[humanColor]) : "—:—");
    setText(ui.botClock, clockConfig.seconds ? formatClock(clockRemaining[botColor]) : "—:—");
    if (ui.userClock) ui.userClock.classList.toggle("is-low", clockConfig.seconds > 0 && clockRemaining[humanColor] <= 20);
    if (ui.botClock) ui.botClock.classList.toggle("is-low", clockConfig.seconds > 0 && clockRemaining[botColor] <= 20);
  }

  function stopClock() {
    if (clockTimer !== null) window.clearInterval(clockTimer);
    clockTimer = null;
    clockLastTick = 0;
  }

  function tickClock() {
    if (!game || gameFinished || !clockConfig.seconds || !clockLastTick) return;
    const now = Date.now();
    const elapsed = Math.max(0, (now - clockLastTick) / 1000);
    clockLastTick = now;
    const active = game.turn();
    clockRemaining[active] = Math.max(0, clockRemaining[active] - elapsed);
    if (clockRemaining[active] <= 0) {
      const loser = active;
      stopClock();
      finishMatch(loser === humanColor ? "loss" : "win", "Time expired.");
      return;
    }
    renderClocks();
  }

  function startClock() {
    stopClock();
    if (!clockConfig.seconds) {
      renderClocks();
      return;
    }
    clockLastTick = Date.now();
    clockTimer = window.setInterval(tickClock, 200);
    renderClocks();
  }

  function syncClockAfterMove(movedColor) {
    if (clockConfig.seconds) {
      clockRemaining[movedColor] += clockConfig.increment;
      clockLastTick = Date.now();
    }
    renderClocks();
  }

  function readClockConfig() {
    const parts = String(ui.clockMode.value || "600+0").split("+").map(Number);
    return {
      seconds: Math.max(0, parts[0] || 0),
      increment: Math.max(0, parts[1] || 0)
    };
  }

  function squareOrder() {
    const squares = [];
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const rank = boardFlipped ? row + 1 : 8 - row;
        const file = boardFlipped ? 7 - col : col;
        squares.push("abcdefgh"[file] + rank);
      }
    }
    return squares;
  }

  function squarePiece(square) {
    const file = "abcdefgh".indexOf(square.charAt(0));
    const rank = Number(square.charAt(1));
    return game.board()[8 - rank][file];
  }

  function lastMoveSquares() {
    const history = game.history({ verbose: true });
    if (!history.length) return [];
    const last = history[history.length - 1];
    return [last.from, last.to];
  }

  function checkedKingSquare() {
    if (!game.isCheck()) return null;
    const current = game.turn();
    const rows = game.board();
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const piece = rows[row][col];
        if (piece && piece.type === "k" && piece.color === current) {
          return "abcdefgh"[col] + (8 - row);
        }
      }
    }
    return null;
  }

  function renderBoard() {
    const last = lastMoveSquares();
    const checkSquare = checkedKingSquare();
    const legal = selectedSquare ? game.moves({ square: selectedSquare, verbose: true }) : [];
    const legalTargets = new Set(legal.map((move) => move.to));
    const legalCaptures = new Set(legal.filter((move) => move.captured).map((move) => move.to));
    ui.board.replaceChildren();

    squareOrder().forEach((square) => {
      const piece = squarePiece(square);
      const file = "abcdefgh".indexOf(square.charAt(0));
      const rank = Number(square.charAt(1));
      const isLight = (file + (8 - rank)) % 2 === 0;
      const cell = document.createElement("button");
      cell.type = "button";
      cell.className = "chess-square " + (isLight ? "is-light" : "is-dark");
      cell.dataset.square = square;
      cell.setAttribute("role", "gridcell");
      cell.setAttribute("aria-label", square + (piece ? ", " + (piece.color === "w" ? "white " : "black ") + pieceNames[piece.type] : ", empty"));
      if (last.includes(square)) cell.classList.add("is-last-move");
      if (selectedSquare === square) cell.classList.add("is-selected");
      if (legalTargets.has(square) && ui.showLegal.checked) cell.classList.add(legalCaptures.has(square) ? "is-legal-capture" : "is-legal");
      if (checkSquare === square) cell.classList.add("is-checked");
      const isPlayerPiece = gameActive && piece && piece.color === humanColor && game.turn() === humanColor && !gameFinished && !engineBusy;
      cell.draggable = Boolean(isPlayerPiece);
      if (piece) {
        const glyph = document.createElement("span");
        glyph.className = "chess-piece " + (piece.color === "w" ? "piece-white" : "piece-black");
        glyph.textContent = pieces[piece.color][piece.type];
        glyph.setAttribute("aria-hidden", "true");
        cell.append(glyph);
      }
      if (file === (boardFlipped ? 7 : 0)) {
        const rankLabel = document.createElement("span");
        rankLabel.className = "chess-coordinate chess-rank";
        rankLabel.textContent = String(rank);
        cell.append(rankLabel);
      }
      if (rank === (boardFlipped ? 8 : 1)) {
        const fileLabel = document.createElement("span");
        fileLabel.className = "chess-coordinate chess-file";
        fileLabel.textContent = square.charAt(0);
        cell.append(fileLabel);
      }
      cell.addEventListener("click", () => onSquareClick(square));
      cell.addEventListener("dragstart", (event) => {
        if (!isPlayerPiece) {
          event.preventDefault();
          return;
        }
        selectedSquare = square;
        event.dataTransfer.setData("text/plain", square);
        event.dataTransfer.effectAllowed = "move";
        renderBoard();
      });
      cell.addEventListener("dragover", (event) => event.preventDefault());
      cell.addEventListener("drop", (event) => {
        event.preventDefault();
        const from = event.dataTransfer.getData("text/plain") || selectedSquare;
        if (from) tryMove(from, square);
      });
      ui.board.append(cell);
    });
  }

  function renderMoves() {
    const history = game.history({ verbose: true });
    ui.moves.replaceChildren();
    for (let index = 0; index < history.length; index += 2) {
      const row = document.createElement("div");
      row.className = "chess-move-row";
      const number = document.createElement("span");
      number.className = "chess-move-number";
      number.textContent = (Math.floor(index / 2) + 1) + ".";
      const white = document.createElement("span");
      white.className = "chess-move-san";
      white.textContent = history[index].san;
      const black = document.createElement("span");
      black.className = "chess-move-san";
      black.textContent = history[index + 1] ? history[index + 1].san : "…";
      if (index + 1 === history.length) black.classList.add("is-current");
      else if (index === history.length - 1) white.classList.add("is-current");
      row.append(number, white, black);
      ui.moves.append(row);
    }
    setText(ui.moveCount, history.length + (history.length === 1 ? " ply" : " plies"));
    setText($("chess-move-count-side"), history.length ? "LIVE GAME" : "START POSITION");
    ui.moves.scrollTop = ui.moves.scrollHeight;
  }

  function canClaimDraw() {
    return Boolean(
      game &&
      (game.isThreefoldRepetition() || (typeof game.isDrawByFiftyMoves === "function" && game.isDrawByFiftyMoves()))
    );
  }

  function renderGame() {
    renderBoard();
    renderMoves();
    renderClocks();
    const playerTurn = game.turn() === humanColor;
    const statusText = !gameActive
      ? "Choose your settings and start a game."
      : gameFinished
        ? (ui.result.textContent || "Game finished.")
        : game.isCheck()
        ? (playerTurn ? "Your king is in check." : "Stockfish is in check.")
        : engineBusy
          ? "Stockfish is thinking…"
          : playerTurn
            ? "Your move."
            : "Stockfish to move.";
    if (!gameFinished) setStatus(statusText, game.isCheck() ? "warning" : "");
    ui.undo.disabled = !gameActive || gameFinished || game.history().length === 0 || engineBusy;
    ui.hint.disabled = !gameActive || gameFinished || engineBusy || !playerTurn;
    ui.resign.disabled = !gameActive || gameFinished || game.history().length === 0;
    ui.claimDraw.disabled = !gameActive || gameFinished || engineBusy || game.turn() !== humanColor || !canClaimDraw();
    ui.copyPgn.disabled = !gameActive || game.history().length === 0;
    ui.downloadPgn.disabled = !gameActive || game.history().length === 0;
    ui.board.classList.toggle("is-locked", !gameActive || gameFinished || !playerTurn || engineBusy);
  }

  function playSound(capture) {
    if (!ui.sound.checked) return;
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      const context = new AudioContextClass();
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = "sine";
      oscillator.frequency.value = capture ? 240 : 520;
      gain.gain.value = 0.035;
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start();
      oscillator.stop(context.currentTime + 0.055);
      oscillator.onended = () => context.close();
    } catch {
      // Audio is optional.
    }
  }

  function handleGameEndAfterMove() {
    if (game.isCheckmate()) {
      const winner = game.turn() === "w" ? "b" : "w";
      finishMatch(winner === humanColor ? "win" : "loss", "Checkmate.");
      return true;
    }
    if (game.isDraw()) {
      const reason = game.isStalemate() ? "Stalemate." :
        game.isThreefoldRepetition() ? "Draw by repetition." :
        (typeof game.isDrawByFiftyMoves === "function" && game.isDrawByFiftyMoves()) ? "Draw by the 50-move rule." :
        game.isInsufficientMaterial() ? "Draw by insufficient material." : "Draw.";
      finishMatch("draw", reason);
      return true;
    }
    return false;
  }

  function finishMatch(result, reason) {
    if (!gameActive || gameFinished) return;
    gameFinished = true;
    stopClock();
    const opponent = activeBotElo;
    const before = profile.rating;
    const expected = 1 / (1 + Math.pow(10, (opponent - before) / 400));
    const score = result === "win" ? 1 : result === "draw" ? 0.5 : 0;
    const delta = Math.round(32 * (score - expected));
    profile.rating = Math.max(100, before + delta);
    profile.bestRating = Math.max(profile.bestRating, profile.rating);
    profile.games += 1;
    if (result === "win") profile.wins += 1;
    else if (result === "loss") profile.losses += 1;
    else profile.draws += 1;
    profile.history.unshift({
      date: new Date().toISOString(),
      botElo: opponent,
      color: humanColor === "w" ? "White" : "Black",
      result,
      delta
    });
    profile.history = profile.history.slice(0, 8);
    saveProfile();
    setText(ui.result, reason + " Rating " + (delta >= 0 ? "+" : "") + delta + " → " + profile.rating + ".");
    setStatus(result === "win" ? "You won! " + reason : result === "draw" ? "Game drawn. " + reason : "Stockfish won. " + reason, "result");
    renderProfile();
    renderGame();
    if (engineBusy && engine) {
      engine.postMessage("stop");
      pendingSearch = null;
      engineBusy = false;
    }
  }

  function onSquareClick(square) {
    if (!gameActive || gameFinished || engineBusy || game.turn() !== humanColor || pendingPromotion) return;
    const piece = squarePiece(square);
    if (selectedSquare) {
      const candidate = game.moves({ square: selectedSquare, verbose: true }).find((move) => move.to === square);
      if (candidate) {
        if (candidate.promotion) {
          showPromotion(selectedSquare, square);
          return;
        }
        tryMove(selectedSquare, square);
        return;
      }
    }
    if (piece && piece.color === humanColor) {
      selectedSquare = selectedSquare === square ? null : square;
      renderBoard();
    } else {
      selectedSquare = null;
      renderBoard();
    }
  }

  function showPromotion(from, to) {
    pendingPromotion = { from, to };
    ui.promotion.replaceChildren();
    const title = document.createElement("span");
    title.className = "chess-promotion-title";
    title.textContent = "Choose your promotion";
    ui.promotion.append(title);
    ["q", "r", "b", "n"].forEach((type) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "chess-promotion-choice";
      button.setAttribute("aria-label", "Promote to " + pieceNames[type]);
      button.textContent = pieces[humanColor][type];
      button.addEventListener("click", () => {
        const move = pendingPromotion;
        pendingPromotion = null;
        ui.promotion.hidden = true;
        makeHumanMove(move.from, move.to, type);
      });
      ui.promotion.append(button);
    });
    const cancel = document.createElement("button");
    cancel.type = "button";
    cancel.className = "chess-promotion-cancel";
    cancel.textContent = "Cancel";
    cancel.addEventListener("click", () => {
      pendingPromotion = null;
      ui.promotion.hidden = true;
      renderBoard();
    });
    ui.promotion.append(cancel);
    ui.promotion.hidden = false;
    ui.promotion.querySelector("button").focus();
  }

  function tryMove(from, to) {
    if (!gameActive || !from || !to || gameFinished || engineBusy || game.turn() !== humanColor) return;
    const move = game.moves({ square: from, verbose: true }).find((item) => item.to === to);
    if (!move) {
      selectedSquare = null;
      renderBoard();
      return;
    }
    if (move.promotion) {
      showPromotion(from, to);
      return;
    }
    makeHumanMove(from, to, "q");
  }

  function makeHumanMove(from, to, promotion) {
    if (!gameActive || gameFinished) return;
    if (clockConfig.seconds) tickClock();
    if (gameFinished) return;
    try {
      const move = game.move({ from, to, promotion });
      if (!move) return;
      selectedSquare = null;
      pendingPromotion = null;
      syncClockAfterMove(humanColor);
      playSound(Boolean(move.captured));
      renderGame();
      if (handleGameEndAfterMove()) return;
      requestBotMove();
    } catch (error) {
      setStatus("That move is not legal. Choose a highlighted square.", "warning");
      renderBoard();
    }
  }

  function selectWeightedCandidate(candidates, elo) {
    const setting = botOptions[elo];
    if (!setting || elo >= 1400 || candidates.length < 2) return candidates[0] || null;
    const weights = setting.weights.slice(0, candidates.length);
    const total = weights.reduce((sum, value) => sum + value, 0);
    let roll = Math.random() * total;
    for (let index = 0; index < candidates.length; index++) {
      roll -= weights[index] || 0;
      if (roll <= 0) return candidates[index];
    }
    return candidates[0];
  }

  function parseUciMove(uci) {
    if (!uci || uci === "(none)" || uci === "0000") return null;
    return {
      from: uci.slice(0, 2),
      to: uci.slice(2, 4),
      promotion: uci.length > 4 ? uci.charAt(4) : undefined
    };
  }

  function handleEngineLine(line) {
    if (line === "uciok") {
      if (engine) engine.postMessage("isready");
      return;
    }
    if (line === "readyok") {
      engineReady = true;
      if (engineInitResolve) {
        engineInitResolve();
        engineInitResolve = null;
        engineInitReject = null;
      }
      const waiters = readyWaiters.splice(0);
      waiters.forEach((resolve) => resolve());
      return;
    }
    if (line.startsWith("info ") && pendingSearch) {
      const match = line.match(/\bmultipv\s+(\d+)\b.*?\bpv\s+([a-h][1-8][a-h][1-8][qrbn]?)(?:\s|$)/);
      if (match) pendingSearch.candidates.set(Number(match[1]), match[2]);
      return;
    }
    if (line.startsWith("bestmove ")) {
      const search = pendingSearch;
      pendingSearch = null;
      engineBusy = false;
      if (!search || search.token !== gameToken || gameFinished) {
        renderGame();
        return;
      }
      const best = line.split(/\s+/)[1];
      if (search.action === "hint") {
        const chosen = parseUciMove(best);
        if (chosen) {
          const candidates = [...search.candidates.entries()].sort((a, b) => a[0] - b[0]);
          const bestMove = parseUciMove(candidates.length ? candidates[0][1] : best) || chosen;
          selectedSquare = null;
          renderBoard();
          const san = game.moves({ square: bestMove.from, verbose: true }).find((move) => move.to === bestMove.to);
          setStatus("Hint: " + bestMove.from + " → " + bestMove.to + (san ? " · " + san.san : "") + ". The move is highlighted.", "");
          document.querySelectorAll("#chess-board [data-square]").forEach((cell) => {
            if (cell.dataset.square === bestMove.from || cell.dataset.square === bestMove.to) cell.classList.add("is-hint");
          });
        }
        renderGameControlsOnly();
        return;
      }
      const setting = botOptions[search.elo] || botOptions[400];
      const candidates = [...search.candidates.entries()]
        .sort((a, b) => a[0] - b[0])
        .map((entry) => entry[1]);
      if (best && best !== "(none)" && !candidates.includes(best)) candidates.unshift(best);
      const chosen = search.elo < 1400
        ? selectWeightedCandidate(candidates, search.elo)
        : best;
      const move = parseUciMove(chosen || best);
      if (!move) {
        handleGameEndAfterMove();
        renderGame();
        return;
      }
      try {
        const played = game.move(move);
        if (!played) throw new Error("Stockfish returned a move that the rules engine rejected.");
        syncClockAfterMove(humanColor === "w" ? "b" : "w");
        playSound(Boolean(played.captured));
        renderGame();
        if (!handleGameEndAfterMove() && game.turn() === humanColor) setStatus("Your move.", "");
      } catch (error) {
        setStatus("The engine returned an invalid move. Start a new game or reload the Lab.", "warning");
      }
      return;
    }
    if (line.startsWith("error ")) {
      const error = new Error(line.slice(6));
      setText(ui.engine, "Engine error: " + error.message);
      engineReady = false;
      enginePromise = null;
      pendingSearch = null;
      engineBusy = false;
      if (engine) {
        engine.terminate();
        engine = null;
      }
      if (engineInitReject) {
        engineInitReject(error);
        engineInitReject = null;
      }
      readyWaiters.splice(0).forEach((resolve) => resolve());
      if (game) renderGame();
      setStatus("Stockfish stopped. Press Start new game to retry.", "warning");
    }
  }

  function ensureEngine() {
    if (engineReady) return Promise.resolve();
    if (enginePromise) return enginePromise;
    setText(ui.engine, "Loading Stockfish 19 WebAssembly engine…");
    enginePromise = new Promise((resolve, reject) => {
      engineInitResolve = resolve;
      engineInitReject = reject;
      try {
        engine = new Worker("./assets/stockfish-worker.js");
      } catch (error) {
        enginePromise = null;
        reject(error);
        return;
      }
      const timeout = window.setTimeout(() => {
        if (!engineReady) {
          engineInitReject = null;
          reject(new Error("Stockfish did not respond. Check the connection and reload the Lab."));
          setText(ui.engine, "Engine did not start. Check the connection and retry.");
          enginePromise = null;
          if (engine) {
            engine.terminate();
            engine = null;
          }
        }
      }, 30000);
      engine.onmessage = (event) => {
        const line = String(event.data || "");
        handleEngineLine(line);
        if (line === "readyok" || line.startsWith("error ")) window.clearTimeout(timeout);
      };
      engine.onerror = (event) => {
        window.clearTimeout(timeout);
        const error = new Error(event.message || "The Stockfish worker could not load.");
        setText(ui.engine, error.message);
        if (engineInitReject) {
          engineInitReject(error);
          engineInitReject = null;
        }
        enginePromise = null;
        engineReady = false;
        if (engine) {
          engine.terminate();
          engine = null;
        }
      };
      engine.postMessage("uci");
    });
    return enginePromise;
  }

  function waitUntilReady() {
    if (!engine) return Promise.reject(new Error("Engine has not been created."));
    return new Promise((resolve) => {
      readyWaiters.push(resolve);
      engine.postMessage("isready");
    });
  }

  async function requestBotMove() {
    if (!gameActive || gameFinished) return;
    const token = gameToken;
    const elo = activeBotElo;
    engineBusy = true;
    selectedSquare = null;
    renderGame();
    try {
      await ensureEngine();
      if (token !== gameToken || gameFinished) return;
      if (engineBusy && pendingSearch) {
        engine.postMessage("stop");
        pendingSearch = null;
        await waitUntilReady();
      } else if (pendingSearch) {
        pendingSearch = null;
        await waitUntilReady();
      }
      const setting = botOptions[elo] || botOptions[400];
      const lowLevel = elo < 1400;
      const multi = lowLevel ? setting.multi : 1;
      engine.postMessage("setoption name UCI_LimitStrength value " + (lowLevel ? "false" : "true"));
      engine.postMessage("setoption name UCI_Elo value " + (lowLevel ? "1400" : String(elo)));
      engine.postMessage("setoption name Skill Level value " + (lowLevel ? "0" : "20"));
      engine.postMessage("setoption name MultiPV value " + multi);
      engine.postMessage("position fen " + game.fen());
      pendingSearch = { action: "move", token, elo, candidates: new Map() };
      engineBusy = true;
      engine.postMessage(lowLevel ? "go depth " + setting.depth : "go movetime " + (elo >= 2600 ? 1500 : 900));
      renderGame();
      setText(ui.engine, "Stockfish 19 · " + elo + " ELO preset");
    } catch (error) {
      engineBusy = false;
      pendingSearch = null;
      setText(ui.engine, "Engine unavailable: " + error.message);
      setStatus("Stockfish could not start. Check your connection, then press Start new game to retry.", "warning");
      renderGame();
    }
  }

  async function requestHint() {
    if (!gameActive || gameFinished || engineBusy || game.turn() !== humanColor) return;
    const token = gameToken;
    engineBusy = true;
    renderGame();
    try {
      await ensureEngine();
      if (token !== gameToken || gameFinished) return;
      engine.postMessage("setoption name UCI_LimitStrength value false");
      engine.postMessage("setoption name Skill Level value 20");
      engine.postMessage("setoption name MultiPV value 1");
      engine.postMessage("position fen " + game.fen());
      pendingSearch = { action: "hint", token, elo: 3000, candidates: new Map() };
      engineBusy = true;
      engine.postMessage("go depth 12");
      setText(ui.engine, "Finding a move hint…");
      renderGame();
    } catch (error) {
      engineBusy = false;
      setText(ui.engine, "Hint engine unavailable: " + error.message);
      setStatus("Could not calculate a hint. Check the connection.", "warning");
      renderGame();
    }
  }

  function renderGameControlsOnly() {
    ui.hint.disabled = !gameActive || gameFinished || engineBusy || game.turn() !== humanColor;
    ui.undo.disabled = !gameActive || gameFinished || game.history().length === 0 || engineBusy;
    ui.resign.disabled = !gameActive || gameFinished || game.history().length === 0;
    ui.claimDraw.disabled = !gameActive || gameFinished || engineBusy || game.turn() !== humanColor || !canClaimDraw();
    ui.copyPgn.disabled = !gameActive || game.history().length === 0;
    ui.downloadPgn.disabled = !gameActive || game.history().length === 0;
  }

  async function startNewGame(askFirst) {
    if (askFirst && gameActive && !gameFinished && game.history().length &&
        !window.confirm("Start a new game? The current game will end without a rating change.")) return;
    const token = ++gameToken;
    ui.newGame.disabled = true;
    if (engine && engineBusy) {
      engine.postMessage("stop");
      pendingSearch = null;
      engineBusy = false;
      try { await waitUntilReady(); } catch {}
    }
    stopClock();
    game = new Chess();
    gameActive = true;
    gameFinished = false;
    activeBotElo = botElo();
    selectedSquare = null;
    pendingPromotion = null;
    ui.promotion.hidden = true;
    ui.promotion.replaceChildren();
    humanColor = ui.color.value === "black" ? "b" : "w";
    boardFlipped = humanColor === "b";
    clockConfig = readClockConfig();
    clockRemaining = { w: clockConfig.seconds, b: clockConfig.seconds };
    setText(ui.result, "No rated result yet.");
    setStatus(humanColor === "w" ? "Your move. Good luck." : "Stockfish will open as White.");
    setText(ui.engine, "Starting Stockfish 19…");
    updateBotProfile();
    engineBusy = true;
    renderGame();
    try {
      await ensureEngine();
      if (token !== gameToken || gameFinished) return;
      engineBusy = false;
      ui.newGame.disabled = false;
      setText(ui.engine, "Stockfish 19 ready · single-threaded WASM");
      renderGame();
      startClock();
      if (game.turn() !== humanColor) requestBotMove();
    } catch (error) {
      if (token !== gameToken) return;
      engineBusy = false;
      gameActive = false;
      ui.newGame.disabled = false;
      stopClock();
      setText(ui.engine, "Engine unavailable: " + error.message);
      setStatus("Stockfish could not load. Check your connection, then press Start new game to retry.", "warning");
      renderGame();
    }
  }

  function undoTurn() {
    if (!gameActive || !game || engineBusy || !game.history().length || gameFinished) return;
    stopClock();
    const plies = game.turn() === humanColor ? 2 : 1;
    for (let i = 0; i < plies; i++) {
      if (!game.history().length) break;
      game.undo();
    }
    selectedSquare = null;
    pendingPromotion = null;
    ui.promotion.hidden = true;
    gameFinished = false;
    setText(ui.result, "Last turn taken back. No rating change.");
    renderGame();
    if (game.turn() !== humanColor) {
      startClock();
      requestBotMove();
    } else {
      startClock();
    }
  }

  function resignGame() {
    if (!gameActive || gameFinished || !game.history().length) return;
    if (!window.confirm("Resign this game? It will count as a loss.")) return;
    finishMatch("loss", "You resigned.");
  }

  function claimDraw() {
    if (!gameActive || gameFinished || !canClaimDraw()) return;
    finishMatch("draw", game.isThreefoldRepetition() ? "Draw claimed by repetition." : "Draw claimed by the 50-move rule.");
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      const area = document.createElement("textarea");
      area.value = text;
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.append(area);
      area.select();
      let copied = false;
      try { copied = document.execCommand("copy"); } catch {}
      area.remove();
      return copied;
    }
  }

  async function copyPgn() {
    if (!gameActive) return;
    const pgn = game.pgn() || "";
    if (!pgn) return;
    const ok = await copyText(pgn);
    setStatus(ok ? "PGN copied to your clipboard." : "Clipboard access was blocked. Use Download PGN instead.", ok ? "" : "warning");
  }

  function downloadPgn() {
    if (!gameActive) return;
    const pgn = game.pgn() || "";
    if (!pgn) return;
    const blob = new Blob([pgn], { type: "application/x-chess-pgn;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "winlator-lab-game.pgn";
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  ui.newGame.disabled = true;
  ui.newGame.addEventListener("click", () => startNewGame(true));
  ui.botElo.addEventListener("change", updateBotProfile);
  ui.color.addEventListener("change", () => setStatus("Color changed. Start a new game to apply it."));
  ui.clockMode.addEventListener("change", () => setStatus("Time control changed. Start a new game to apply it."));
  ui.undo.addEventListener("click", undoTurn);
  ui.hint.addEventListener("click", requestHint);
  ui.flip.addEventListener("click", () => {
    boardFlipped = !boardFlipped;
    renderBoard();
  });
  ui.resign.addEventListener("click", resignGame);
  ui.claimDraw.addEventListener("click", claimDraw);
  ui.copyPgn.addEventListener("click", copyPgn);
  ui.downloadPgn.addEventListener("click", downloadPgn);
  ui.showLegal.addEventListener("change", renderBoard);
  ui.resetRating.addEventListener("click", () => {
    if (!window.confirm("Reset your local chess rating and match record to 400?")) return;
    profile = { name: profile.name || "You", rating: 400, bestRating: 400, games: 0, wins: 0, losses: 0, draws: 0, history: [] };
    saveProfile();
    renderProfile();
    setText(ui.result, "Rating reset to 400.");
  });
  ui.profileName.addEventListener("change", () => {
    profile.name = ui.profileName.value.trim().slice(0, 20) || "You";
    saveProfile();
    renderProfile();
  });
  ui.profileName.value = profile.name || "You";
  ui.sound.checked = true;
  renderProfile();
  updateBotProfile();

  (async function loadChessRules() {
    try {
      setStatus("Loading chess rules and board…");
      const module = await import("https://cdn.jsdelivr.net/npm/chess.js@1.4.0/+esm");
      Chess = module.Chess;
      game = new Chess();
      ui.newGame.disabled = false;
      gameActive = false;
      humanColor = "w";
      clockConfig = readClockConfig();
      clockRemaining = { w: clockConfig.seconds, b: clockConfig.seconds };
      setText(ui.engine, "Stockfish 19 loads when you start a match.");
      setStatus("Choose your settings and start a game.");
      renderGame();
    } catch (error) {
      setStatus("The chess rules library could not load. Check your connection and reload the Lab.", "warning");
      setText(ui.engine, "Chess library unavailable.");
      ui.newGame.disabled = true;
    }
  })();
})();