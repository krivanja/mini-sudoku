// Mini Sudoku 6x6 Implementation
// Rules: Fill digits 1-6 so each row, each column, and each 2x3 box contains all digits 1-6 exactly once.

// Configuration
const SIZE = 6;
const SUB_ROWS = 2;
const SUB_COLS = 3;
const ALL_DIGITS = ["1","2","3","4","5","6"];

// UI Elements
const boardEl = document.getElementById("board");
const newGameBtn = document.getElementById("newGameBtn");
const resetBtn = document.getElementById("resetBtn");
const checkBtn = document.getElementById("checkBtn");
const solveBtn = document.getElementById("solveBtn");
const hintBtn = document.getElementById("hintBtn");
const difficultySel = document.getElementById("difficulty");
const notesModeCheckbox = document.getElementById("notesMode");
const timerEl = document.getElementById("timer");
const numberPad = document.getElementById("numberPad");

// Game State
let solutionBoard = createEmptyBoard();
let puzzleBoard = createEmptyBoard();
let currentBoard = createEmptyBoard();
let clueMask = createBoolBoard(false);
let selectedCell = null;
let timerInterval = null;
let startTime = null;
let gameActive = false;
let noteMode = false;
let notesData = initNotes(); // Map of cell => Set of candidate digits

// Helpers to create structures
function createEmptyBoard() {
  return Array.from({ length: SIZE }, () => Array(SIZE).fill(""));
}
function createBoolBoard(val) {
  return Array.from({ length: SIZE }, () => Array(SIZE).fill(val));
}
function cloneBoard(b) {
  return b.map(row => row.slice());
}
function initNotes() {
  return Array.from({ length: SIZE }, () => Array.from({ length: SIZE }, () => new Set()));
}

// Board Generation Logic
function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function findEmptyCell(board) {
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      if (board[r][c] === "") {
        return [r, c];
      }
    }
  }
  return null;
}

function isSafe(board, row, col, val) {
  // Row
  for (let x = 0; x < SIZE; x++) if (board[row][x] === val) return false;
  // Col
  for (let y = 0; y < SIZE; y++) if (board[y][col] === val) return false;
  // Box
  const boxRow = Math.floor(row / SUB_ROWS) * SUB_ROWS;
  const boxCol = Math.floor(col / SUB_COLS) * SUB_COLS;
  for (let r = 0; r < SUB_ROWS; r++) {
    for (let c = 0; c < SUB_COLS; c++) {
      if (board[boxRow + r][boxCol + c] === val) return false;
    }
  }
  return true;
}

function generateFullSolution(board = createEmptyBoard()) {
  const empty = findEmptyCell(board);
  if (!empty) return true;
  const [r, c] = empty;
  const digits = shuffle(ALL_DIGITS.slice());
  for (const d of digits) {
    if (isSafe(board, r, c, d)) {
      board[r][c] = d;
      if (generateFullSolution(board)) return board;
      board[r][c] = "";
    }
  }
  return false;
}

function countSolutions(board, limit = 2) {
  const empty = findEmptyCell(board);
  if (!empty) return 1;
  let count = 0;
  const [r, c] = empty;
  for (const d of ALL_DIGITS) {
    if (isSafe(board, r, c, d)) {
      board[r][c] = d;
      count += countSolutions(board, limit);
      if (count >= limit) {
        board[r][c] = "";
        return count;
      }
      board[r][c] = "";
    }
  }
  return count;
}

// Remove cells while preserving unique solution.
function makePuzzle(fullBoard, difficulty) {
  const difficultyClues = {
    easy: 26,
    medium: 22,
    hard: 18
  };
  const cluesTarget = difficultyClues[difficulty] ?? 22;
  const cellIndices = shuffle(
    Array.from({ length: SIZE * SIZE }, (_, i) => i)
  );
  const puzzle = cloneBoard(fullBoard);
  let removed = 0;
  const totalCells = SIZE * SIZE;
  const minClues = cluesTarget;
  for (const idx of cellIndices) {
    const r = Math.floor(idx / SIZE);
    const c = idx % SIZE;
    if (puzzle[r][c] === "") continue;
    const backup = puzzle[r][c];
    puzzle[r][c] = "";
    const testBoard = cloneBoard(puzzle);
    const solCount = countSolutions(testBoard, 2);
    if (solCount !== 1) {
      puzzle[r][c] = backup; // revert if not unique
    } else {
      removed++;
      // If we have at most minClues left, stop removing.
      const filled = totalCells - removed;
      if (filled <= minClues) break;
    }
  }
  return puzzle;
}

// UI Construction
function buildBoardUI() {
  boardEl.innerHTML = "";
  boardEl.style.setProperty("--size", SIZE);
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      const cell = document.createElement("div");
      cell.className = "cell";
      cell.setAttribute("role", "gridcell");
      cell.setAttribute("tabindex", "0");
      cell.dataset.row = r;
      cell.dataset.col = c;
      cell.addEventListener("click", () => selectCell(r, c));
      cell.addEventListener("keydown", handleCellKey);
      boardEl.appendChild(cell);
    }
  }
  // Add subgrid lines
  addSubgridGuides();
}

function addSubgridGuides() {
  // Clear existing custom lines (if game regenerates)
  const existingLines = boardEl.querySelectorAll(".subRowLine,.subColLine");
  existingLines.forEach(el => el.remove());
  for (let sr = 1; sr < SIZE / SUB_ROWS; sr++) {
    const line = document.createElement("div");
    line.className = "subRowLine";
    const percent = (sr * 100) / SIZE;
    line.style.top = `calc(${percent}% - 1px)`;
    boardEl.appendChild(line);
  }
  for (let sc = 1; sc < SIZE / SUB_COLS; sc++) {
    const line = document.createElement("div");
    line.className = "subColLine";
    const percent = (sc * 100) / SIZE;
    line.style.left = `calc(${percent}% - 1px)`;
    boardEl.appendChild(line);
  }
}

function renderBoard() {
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      const val = currentBoard[r][c];
      const cell = getCellEl(r, c);
      cell.classList.remove("clue","conflict","peer","same-value","selected");
      cell.innerHTML = "";
      // Clue?
      if (clueMask[r][c]) {
        cell.classList.add("clue");
        cell.textContent = val;
      } else if (val !== "") {
        const span = document.createElement("span");
        span.textContent = val;
        cell.appendChild(span);
      } else {
        // If empty but notes exist
        const notesSet = notesData[r][c];
        if (notesSet.size > 0) {
          const notesDiv = document.createElement("div");
            notesDiv.className = "notes";
          for (let i = 1; i <= SIZE; i++) {
            const d = String(i);
            const small = document.createElement("div");
            small.textContent = notesSet.has(d) ? d : "";
            notesDiv.appendChild(small);
          }
          cell.appendChild(notesDiv);
        }
      }
    }
  }
  updateHighlights();
}

function getCellEl(r, c) {
  return boardEl.querySelector(`.cell[data-row="${r}"][data-col="${c}"]`);
}

function selectCell(r, c) {
  if (!gameActive) return;
  const cell = getCellEl(r, c);
  if (clueMask[r][c]) {
    // Allow selecting clue for highlight but can't edit
  }
  selectedCell = [r, c];
  updateHighlights();
  cell.focus();
}

function updateHighlights() {
  const allCells = boardEl.querySelectorAll(".cell");
  allCells.forEach(cell => {
    cell.classList.remove("selected","peer","same-value","conflict");
  });
  if (!selectedCell) return;
  const [sr, sc] = selectedCell;
  const selectedValue = currentBoard[sr][sc];

  // Mark selected
  getCellEl(sr, sc).classList.add("selected");
  // Row/col peers
  for (let i = 0; i < SIZE; i++) {
    if (i !== sc) getCellEl(sr, i).classList.add("peer");
    if (i !== sr) getCellEl(i, sc).classList.add("peer");
  }
  // Box peers
  const boxRow = Math.floor(sr / SUB_ROWS) * SUB_ROWS;
  const boxCol = Math.floor(sc / SUB_COLS) * SUB_COLS;
  for (let r = 0; r < SUB_ROWS; r++) {
    for (let c = 0; c < SUB_COLS; c++) {
      const rr = boxRow + r;
      const cc = boxCol + c;
      if (rr === sr && cc === sc) continue;
      getCellEl(rr, cc).classList.add("peer");
    }
  }
  // Same value highlight
  if (selectedValue !== "") {
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        if (currentBoard[r][c] === selectedValue && !(r === sr && c === sc)) {
          getCellEl(r, c).classList.add("same-value");
        }
      }
    }
  }
  // Conflicts
  markConflicts();
}

function markConflicts() {
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      if (clueMask[r][c]) continue;
      const val = currentBoard[r][c];
      if (val === "") continue;
      if (!isSafeForBoard(currentBoard, r, c, val)) {
        getCellEl(r, c).classList.add("conflict");
      }
    }
  }
}

function isSafeForBoard(board, row, col, val) {
  for (let x = 0; x < SIZE; x++) {
    if (x !== col && board[row][x] === val) return false;
  }
  for (let y = 0; y < SIZE; y++) {
    if (y !== row && board[y][col] === val) return false;
  }
  const boxRow = Math.floor(row / SUB_ROWS) * SUB_ROWS;
  const boxCol = Math.floor(col / SUB_COLS) * SUB_COLS;
  for (let r = 0; r < SUB_ROWS; r++) {
    for (let c = 0; c < SUB_COLS; c++) {
      const rr = boxRow + r;
      const cc = boxCol + c;
      if ((rr !== row || cc !== col) && board[rr][cc] === val) {
        return false;
      }
    }
  }
  return true;
}

// Timer
function startTimer() {
  stopTimer();
  startTime = Date.now();
  timerInterval = setInterval(() => {
    const diff = Date.now() - startTime;
    timerEl.textContent = formatTime(diff);
  }, 1000);
  timerEl.textContent = "00:00";
}
function stopTimer() {
  if (timerInterval) clearInterval(timerInterval);
  timerInterval = null;
}
function formatTime(ms) {
  const s = Math.floor(ms / 1000);
  const mm = String(Math.floor(s / 60)).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}

// Input Handling
function placeDigit(digit) {
  if (!gameActive || !selectedCell) return;
  const [r, c] = selectedCell;
  if (clueMask[r][c]) return;
  if (noteMode) {
    toggleNote(r, c, digit);
  } else {
    notesData[r][c].clear();
    currentBoard[r][c] = digit;
  }
  renderBoard();
  checkCompletion();
}

function eraseCell() {
  if (!gameActive || !selectedCell) return;
  const [r, c] = selectedCell;
  if (clueMask[r][c]) return;
  if (noteMode) {
    notesData[r][c].clear();
  }
  currentBoard[r][c] = "";
  renderBoard();
}

function toggleNote(r, c, digit) {
  const set = notesData[r][c];
  if (currentBoard[r][c] !== "") return; // no notes if value placed
  if (set.has(digit)) {
    set.delete(digit);
  } else {
    // Optionally remove conflicting digits
    set.add(digit);
  }
}

function handleNumberPadClick(e) {
  const btn = e.target.closest("button");
  if (!btn) return;
  const num = btn.dataset.num;
  if (num) placeDigit(num);
  else if (btn.dataset.action === "erase") eraseCell();
}

function handleCellKey(e) {
  if (!gameActive) return;
  const key = e.key;
  const [r, c] = [parseInt(this.dataset.row), parseInt(this.dataset.col)];
  switch (key) {
    case "ArrowUp":
      e.preventDefault();
      selectCell((r - 1 + SIZE) % SIZE, c);
      break;
    case "ArrowDown":
      e.preventDefault();
      selectCell((r + 1) % SIZE, c);
      break;
    case "ArrowLeft":
      e.preventDefault();
      selectCell(r, (c - 1 + SIZE) % SIZE);
      break;
    case "ArrowRight":
      e.preventDefault();
      selectCell(r, (c + 1) % SIZE);
      break;
    case "Backspace":
    case "Delete":
      eraseCell();
      break;
    default:
      if (/^[1-6]$/.test(key)) {
        placeDigit(key);
      }
  }
}

document.addEventListener("keydown", (e) => {
  if (!gameActive) return;
  if (e.key === "n" && e.ctrlKey) {
    e.preventDefault();
    notesModeCheckbox.checked = !notesModeCheckbox.checked;
    noteMode = notesModeCheckbox.checked;
  }
});

// Buttons
newGameBtn.addEventListener("click", () => {
  startNewGame(difficultySel.value);
});

resetBtn.addEventListener("click", () => {
  resetToPuzzle();
});

checkBtn.addEventListener("click", () => {
  checkBoard();
});

solveBtn.addEventListener("click", () => {
  solvePuzzle();
});

hintBtn.addEventListener("click", () => {
  giveHint();
});

notesModeCheckbox.addEventListener("change", (e) => {
  noteMode = e.target.checked;
});

// Game Control
function startNewGame(diff) {
  gameActive = false;
  stopTimer();
  solutionBoard = createEmptyBoard();
  generateFullSolution(solutionBoard);
  puzzleBoard = makePuzzle(solutionBoard, diff);
  currentBoard = cloneBoard(puzzleBoard);
  clueMask = puzzleBoard.map(row => row.map(v => v !== ""));
  notesData = initNotes();
  buildBoardUI();
  renderBoard();
  selectedCell = null;
  enableGameButtons(true);
  startTimer();
  gameActive = true;
}

function resetToPuzzle() {
  currentBoard = cloneBoard(puzzleBoard);
  notesData = initNotes();
  selectedCell = null;
  renderBoard();
}

function enableGameButtons(enable) {
  resetBtn.disabled = !enable;
  checkBtn.disabled = !enable;
  solveBtn.disabled = !enable;
  hintBtn.disabled = !enable;
}

function checkBoard() {
  // Mark conflicts already shown, just provide feedback
  const conflicts = boardEl.querySelectorAll(".cell.conflict");
  if (conflicts.length > 0) {
    flashMessage("There are conflicts!", "error");
    return;
  }
  // If no conflicts but incomplete
  if (!isComplete()) {
    flashMessage("Looks good so far!", "info");
  } else {
    if (isSolved()) {
      onPuzzleSolved();
    } else {
      flashMessage("Something's off despite no direct conflicts.", "warning");
    }
  }
}

function isComplete() {
  for (let r = 0; r < SIZE; r++)
    for (let c = 0; c < SIZE; c++)
      if (currentBoard[r][c] === "") return false;
  return true;
}

function isSolved() {
  for (let r = 0; r < SIZE; r++)
    for (let c = 0; c < SIZE; c++)
      if (currentBoard[r][c] !== solutionBoard[r][c]) return false;
  return true;
}

function onPuzzleSolved() {
  stopTimer();
  gameActive = false;
  flashMessage("Solved! Time: " + timerEl.textContent, "success", 4000);
}

function flashMessage(text, type, duration = 2000) {
  const msg = document.createElement("div");
  msg.textContent = text;
  msg.className = "flash-msg " + type;
  Object.assign(msg.style, {
    position: "fixed",
    top: "1rem",
    right: "1rem",
    background: type === "success" ? "#1b4d34"
      : type === "error" ? "#5a2333"
      : type === "warning" ? "#66501e"
      : "#203142",
    color: "#fff",
    padding: "0.75rem 1rem",
    borderRadius: "8px",
    fontSize: ".9rem",
    boxShadow: "0 4px 14px -4px #000",
    zIndex: 9999,
    opacity: "0",
    transform: "translateY(-10px)",
    transition: "opacity .25s, transform .3s"
  });
  document.body.appendChild(msg);
  requestAnimationFrame(() => {
    msg.style.opacity = "1";
    msg.style.transform = "translateY(0)";
  });
  setTimeout(() => {
    msg.style.opacity = "0";
    msg.style.transform = "translateY(-8px)";
    setTimeout(() => msg.remove(), 350);
  }, duration);
}

// Check if board solved after each placement
function checkCompletion() {
  if (isComplete()) {
    if (isSolved()) {
      onPuzzleSolved();
    } else {
      flashMessage("Board filled but incorrect.", "warning");
    }
  }
}

function solvePuzzle() {
  currentBoard = cloneBoard(solutionBoard);
  renderBoard();
  onPuzzleSolved();
}

function giveHint() {
  // find a random unsolved non-clue cell
  const unsolved = [];
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      if (!clueMask[r][c] && currentBoard[r][c] !== solutionBoard[r][c]) {
        unsolved.push([r, c]);
      }
    }
  }
  if (unsolved.length === 0) {
    flashMessage("No hints available.", "info");
    return;
  }
  const [r, c] = unsolved[(Math.random() * unsolved.length) | 0];
  currentBoard[r][c] = solutionBoard[r][c];
  notesData[r][c].clear();
  renderBoard();
  selectCell(r, c);
  flashMessage("Hint filled.", "info");
  checkCompletion();
}

// Number pad
numberPad.addEventListener("click", handleNumberPadClick);

// Global keyboard for number entry without selecting cell? We keep cell-based.


// Initialization
startNewGame(difficultySel.value);

// Additional styling injection for flash messages (to keep CSS file simpler)
const style = document.createElement("style");
style.textContent = `
.flash-msg.success { border:1px solid #28d77e; }
.flash-msg.error { border:1px solid #ff4d61; }
.flash-msg.warning { border:1px solid #ffb347; }
.flash-msg.info { border:1px solid #4da3ff; }
`;
document.head.appendChild(style);