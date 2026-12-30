// Konfigurasi: isi dengan alamat API Wispbyte setelah backend dibuat.
const API_BASE = "https://ambadavid.wispbyte.app";
const params = new URLSearchParams(window.location.search);
const sessionId = params.get("session");
const sessionToken = params.get("token");

const notice = document.getElementById("notice");
const gameSection = document.getElementById("game");
const statusText = document.getElementById("status");
const boardElement = document.getElementById("board");
const cells = [...document.querySelectorAll(".cell")];
const restartButton = document.getElementById("restart");

let board = Array(9).fill(null);
let gameOver = false;
let busy = false;
let claimToken = null;

const wins = [
  [0,1,2], [3,4,5], [6,7,8],
  [0,3,6], [1,4,7], [2,5,8],
  [0,4,8], [2,4,6]
];

function showNotice(title, message) {
  gameSection.hidden = true;
  notice.hidden = false;
  notice.innerHTML = `<h2>${escapeHtml(title)}</h2><p>${escapeHtml(message)}</p>`;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;",
    '"': "&quot;", "'": "&#39;"
  })[char]);
}

async function claimSession() {
  if (!sessionId || !sessionToken) {
    showNotice("Link tidak valid", "Link pertandingan ini tidak lengkap atau sudah kedaluwarsa.");
    return false;
  }
  if (!API_BASE) {
    showNotice("Server belum terhubung", "Alamat API Wispbyte belum dipasang pada konfigurasi game.");
    return false;
  }

  try {
    const response = await fetch(`${API_BASE}/api/games/ttt/claim`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId, token: sessionToken })
    });
    const data = await response.json();

    if (response.status === 409 || data.status === "claimed") {
      showNotice("Link sudah dipakai orang lain", "Satu link pertandingan hanya bisa digunakan oleh satu orang.");
      return false;
    }
    if (!response.ok || data.status !== "ok") {
      showNotice("Link tidak tersedia", data.error || data.message || "Link pertandingan tidak valid atau sudah kedaluwarsa.");
      return false;
    }

    if (!data.claimToken) {
      showNotice("Respons server tidak lengkap", "Server tidak mengirim token klaim pertandingan.");
      return false;
    }

    claimToken = data.claimToken;
    notice.hidden = true;
    gameSection.hidden = false;
    return true;
  } catch {
    showNotice("Tidak bisa terhubung", "Server pertandingan sedang tidak dapat dihubungi. Coba lagi nanti.");
    return false;
  }
}

function winnerOf(position) {
  for (const line of wins) {
    if (position[line[0]] && line.every(index => position[index] === position[line[0]])) {
      return { winner: position[line[0]], line };
    }
  }
  return position.every(Boolean) ? { winner: "draw", line: [] } : null;
}

// Minimax: X adalah pemain, O adalah Vermeil.
function minimax(position, isBotTurn, depth = 0) {
  const result = winnerOf(position);
  if (result?.winner === "O") return 10 - depth;
  if (result?.winner === "X") return depth - 10;
  if (result?.winner === "draw") return 0;

  if (isBotTurn) {
    let best = -Infinity;
    for (let i = 0; i < 9; i++) {
      if (position[i]) continue;
      position[i] = "O";
      best = Math.max(best, minimax(position, false, depth + 1));
      position[i] = null;
    }
    return best;
  }

  let best = Infinity;
  for (let i = 0; i < 9; i++) {
    if (position[i]) continue;
    position[i] = "X";
    best = Math.min(best, minimax(position, true, depth + 1));
    position[i] = null;
  }
  return best;
}

function chooseBotMove() {
  let bestScore = -Infinity;
  let bestMoves = [];
  for (let i = 0; i < 9; i++) {
    if (board[i]) continue;
    board[i] = "O";
    const score = minimax(board, false);
    board[i] = null;

    if (score > bestScore) {
      bestScore = score;
      bestMoves = [i];
    } else if (score === bestScore) {
      bestMoves.push(i);
    }
  }
  // Memilih acak hanya di antara langkah-langkah yang sama-sama optimal.
  return bestMoves[Math.floor(Math.random() * bestMoves.length)];
}

function render(winningLine = []) {
  cells.forEach((cell, index) => {
    const value = board[index];
    cell.textContent = value || "";
    cell.className = "cell" + (value ? ` ${value.toLowerCase()}` : "");
    if (winningLine.includes(index)) cell.classList.add("winner");
    cell.disabled = Boolean(value) || gameOver || busy;
    cell.setAttribute("aria-label", `Kotak ${index + 1}${value ? `, ${value}` : ""}`);
  });
}

async function finishSession(result) {
  if (!API_BASE || !sessionId || !sessionToken) return;
  try {
    await fetch(`${API_BASE}/api/games/ttt/finish`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sessionId,
        token: sessionToken,
        claimToken,
        result
      }),
      keepalive: true
    });
  } catch (error) {
    // Wispbyte juga perlu memiliki mekanisme kedaluwarsa sebagai cadangan.
    console.warn("Notifikasi penyelesaian sesi gagal dikirim.", error);
  }
}

function endGame(result, line) {
  gameOver = true;
  render(line);
  const messages = {
    X: "Kamu menang. Pertandingan selesai.",
    O: "Vermeil menang. Pertandingan selesai.",
    draw: "Hasilnya seri. Pertandingan selesai."
  };
  statusText.textContent = messages[result];
  restartButton.hidden = false;
  finishSession(result);
}

function onCellClick(event) {
  const index = Number(event.currentTarget.dataset.cell);
  if (gameOver || busy || board[index]) return;

  board[index] = "X";
  let result = winnerOf(board);
  if (result) {
    endGame(result.winner, result.line);
    return;
  }

  busy = true;
  statusText.textContent = "Vermeil sedang berpikir...";
  render();

  // Beri browser kesempatan menggambar status sebelum Minimax berjalan.
  window.setTimeout(() => {
    const botMove = chooseBotMove();
    if (botMove !== undefined) board[botMove] = "O";
    busy = false;

    result = winnerOf(board);
    if (result) {
      endGame(result.winner, result.line);
    } else {
      statusText.textContent = "Giliranmu.";
      render();
    }
  }, 180);
}

function resetGame() {
  board = Array(9).fill(null);
  gameOver = false;
  busy = false;
  statusText.textContent = "Giliranmu.";
  restartButton.hidden = true;
  render();
}

cells.forEach(cell => cell.addEventListener("click", onCellClick));
restartButton.addEventListener("click", resetGame);

claimSession().then(allowed => {
  if (allowed) render();
});
