const els = {
  sizePreset: document.getElementById("sizePreset"),
  customSize: document.getElementById("customSize"),
  itemsInput: document.getElementById("itemsInput"),
  generateBtn: document.getElementById("generateBtn"),
  resetChecksBtn: document.getElementById("resetChecksBtn"),
  board: document.getElementById("board"),
  minItemsLabel: document.getElementById("minItemsLabel"),
  linesChip: document.getElementById("linesChip"),
  winChip: document.getElementById("winChip"),
  boardMeta: document.getElementById("boardMeta"),
  toast: document.getElementById("toast"),
  exportBtn: document.getElementById("exportBtn"),
  importInput: document.getElementById("importInput"),
  nukeBtn: document.getElementById("nukeBtn"),
  randomFillDemoBtn: document.getElementById("randomFillDemoBtn"),
  saveStatus: document.getElementById("saveStatus"),
};

const STORAGE_KEY = "elden-bingo-v1";

let state = {
  size: 5,
  itemsRaw: "",
  boardItems: [],
  checked: {},
  lastGeneratedAt: null,
};

function toast(msg) {
  els.toast.textContent = msg;
  els.toast.classList.add("show");
  setTimeout(() => els.toast.classList.remove("show"), 1500);
}

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    els.saveStatus.textContent = "auto";
    // pomaga overlayowi łapać update szybciej
    window.dispatchEvent(new Event("storage"));
  } catch {
    els.saveStatus.textContent = "off";
  }
}

function load() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return;
  try {
    state = { ...state, ...JSON.parse(raw) };
  } catch {}
}

function clamp(n, a, b) {
  return Math.max(a, Math.min(b, n));
}

function getSizeFromUI() {
  const preset = els.sizePreset.value;
  if (preset === "custom") {
    const v = Number(els.customSize.value);
    return clamp(Number.isFinite(v) ? v : 5, 2, 12);
  }
  return Number(preset);
}

function parseItems(raw) {
  return raw
    .split("\n")
    .map(s => s.trim())
    .filter(Boolean);
}

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function key(r, c) {
  return `${r}:${c}`;
}

function computeLines(size, checked) {
  const has = (r, c) => !!checked[key(r, c)];
  let lines = 0;

  // rows
  for (let r = 0; r < size; r++) {
    let ok = true;
    for (let c = 0; c < size; c++) if (!has(r, c)) ok = false;
    if (ok) lines++;
  }

  // cols
  for (let c = 0; c < size; c++) {
    let ok = true;
    for (let r = 0; r < size; r++) if (!has(r, c)) ok = false;
    if (ok) lines++;
  }

  // diag TL->BR
  {
    let ok = true;
    for (let i = 0; i < size; i++) if (!has(i, i)) ok = false;
    if (ok) lines++;
  }

  // diag TR->BL
  {
    let ok = true;
    for (let i = 0; i < size; i++) if (!has(i, size - 1 - i)) ok = false;
    if (ok) lines++;
  }

  return lines;
}

function updateChips() {
  const lines = state.boardItems.length ? computeLines(state.size, state.checked) : 0;
  els.linesChip.textContent = `Linie: ${lines} / 3`;

  els.winChip.classList.remove("win", "lose");

  if (!state.boardItems.length) {
    els.winChip.textContent = "Status: brak planszy";
    return;
  }

  if (lines >= 3) {
    els.winChip.textContent = "Status: WYGRANA 🏆";
    els.winChip.classList.add("win");
  } else {
    els.winChip.textContent = "Status: gramy";
  }
}

function renderBoard() {
  els.board.innerHTML = "";

  if (!state.boardItems.length) {
    els.board.style.gridTemplateColumns = `repeat(1, 1fr)`;
    els.boardMeta.textContent = "Brak planszy. Wygeneruj ją w ustawieniach.";
    updateChips();
    return;
  }

  els.board.style.gridTemplateColumns = `repeat(${state.size}, 1fr)`;
  els.boardMeta.textContent = `Plansza ${state.size}x${state.size} • klikaj żeby zaznaczać`;

  state.boardItems.forEach((txt, idx) => {
    const r = Math.floor(idx / state.size);
    const c = idx % state.size;
    const k = key(r, c);

    const cell = document.createElement("button");
    cell.className = "cell" + (state.checked[k] ? " checked" : "");
    cell.type = "button";
    cell.setAttribute("aria-pressed", state.checked[k] ? "true" : "false");

    const span = document.createElement("div");
    span.className = "txt";
    span.textContent = txt;

    cell.appendChild(span);

    cell.addEventListener("click", () => {
      if (!state.checked[k]) state.checked[k] = true;
      else delete state.checked[k];

      save();
      renderBoard();
      updateChips();

      const lines = computeLines(state.size, state.checked);
      if (lines === 3) toast("3 linie! gg ez 👑");
    });

    els.board.appendChild(cell);
  });

  updateChips();
}

function updateMinLabel() {
  const s = getSizeFromUI();
  els.minItemsLabel.textContent = String(s * s);
}

function setPresetUI(size) {
  const presets = ["3", "4", "5", "6", "7"];
  if (presets.includes(String(size))) {
    els.sizePreset.value = String(size);
    els.customSize.value = "";
    els.customSize.disabled = true;
  } else {
    els.sizePreset.value = "custom";
    els.customSize.disabled = false;
    els.customSize.value = String(size);
  }
  updateMinLabel();
}

function generateBoard() {
  state.size = getSizeFromUI();
  const raw = els.itemsInput.value;
  state.itemsRaw = raw;

  const items = parseItems(raw);
  const needed = state.size * state.size;

  if (items.length < needed) {
    toast(`Za mało celów: masz ${items.length}, potrzeba ${needed}.`);
    save();
    return;
  }

  state.boardItems = shuffle(items).slice(0, needed);
  state.checked = {};
  state.lastGeneratedAt = Date.now();

  save();
  renderBoard();
  toast("Plansza gotowa. Powodzenia, Tarnished.");
}

function resetChecks() {
  if (!state.boardItems.length) return toast("Nie ma czego czyścić.");
  state.checked = {};
  save();
  renderBoard();
  toast("Zaznaczenia wyczyszczone.");
}

function exportJSON() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "elden-bingo.json";
  a.click();
  URL.revokeObjectURL(url);
  toast("Wyeksportowane.");
}

function importJSON(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(String(reader.result || "{}"));
      if (!data || !Array.isArray(data.boardItems)) throw new Error("bad");

      state = {
        size: clamp(Number(data.size) || 5, 2, 12),
        itemsRaw: String(data.itemsRaw || ""),
        boardItems: data.boardItems.map(String),
        checked: data.checked && typeof data.checked === "object" ? data.checked : {},
        lastGeneratedAt: data.lastGeneratedAt || null,
      };

      setPresetUI(state.size);
      els.itemsInput.value = state.itemsRaw || "";
      save();
      renderBoard();
      toast("Zaimportowane.");
    } catch {
      toast("Import nie siadł. To na pewno był mój JSON?");
    } finally {
      els.importInput.value = "";
    }
  };
  reader.readAsText(file);
}

function nukeAll() {
  if (!confirm("Na pewno? To usuwa planszę, cele i zaznaczenia.")) return;

  localStorage.removeItem(STORAGE_KEY);
  state = { size: 5, itemsRaw: "", boardItems: [], checked: {}, lastGeneratedAt: null };

  setPresetUI(5);
  els.itemsInput.value = "";
  renderBoard();
  updateChips();
  toast("Wyczyszczone. Fresh run.");
}

function fillDemo() {
  const demo = [
    "Pokonaj Margita",
    "Zdobądź Torrent",
    "Ulepsz flaszkę (Golden Seed)",
    "Ulepsz flaszkę (Sacred Tear)",
    "Znajdź mapę regionu",
    "Pokonaj mini-bossa w lochu",
    "Zabij Night’s Cavalry",
    "Zdobądź nowy Ash of War",
    "Zdobądź Spirit Ashes",
    "Pokonaj 3 inwazje NPC",
    "Odwiedź Roundtable Hold",
    "Zabij 10 skarabeuszy",
    "Zdobądź talizman",
    "Zdobądź nową zbroję",
    "Pokonaj smoka (dowolnego)",
    "Znajdź ukryte przejście",
    "Zdobądź Great Rune",
    "Aktywuj Great Rune",
    "Pokonaj bossa w legacy dungeon",
    "Zdobądź 2 Memory Stone",
    "Pokonaj Tree Sentinel (w końcu)",
    "Zdobądź 100k run",
    "Nie zgiń przez 10 minut",
    "Pokonaj 5 bossów w 1 sesji",
    "Zdobądź broń na +6",
    "Pokonaj Evergaol bossa",
    "Znajdź NPC quest krok",
    "Zabij bossa w catacombs",
    "Zdobądź Larval Tear",
    "Zrób respec (Rennala style)",
    "Otwórz nową windę/grace shortcut",
    "Zdobądź 3 sorcery/incantations",
    "Pokonaj bossa bez summonów",
    "Zdobądź 5 smithing stones",
    "Pokonaj boss duo (jakiekolwiek)",
  ];

  els.itemsInput.value = demo.join("\n");
  state.itemsRaw = els.itemsInput.value;
  save();
  toast("Wrzucone demo cele.");
}

// Events
els.sizePreset.addEventListener("change", () => {
  els.customSize.disabled = els.sizePreset.value !== "custom";
  updateMinLabel();
  save();
});

els.customSize.addEventListener("input", () => {
  updateMinLabel();
  save();
});

els.itemsInput.addEventListener("input", () => {
  state.itemsRaw = els.itemsInput.value;
  save();
});

els.generateBtn.addEventListener("click", generateBoard);
els.resetChecksBtn.addEventListener("click", resetChecks);
els.exportBtn.addEventListener("click", exportJSON);
els.importInput.addEventListener("change", (e) => {
  const f = e.target.files?.[0];
  if (f) importJSON(f);
});
els.nukeBtn.addEventListener("click", nukeAll);
els.randomFillDemoBtn.addEventListener("click", fillDemo);

// Init
load();
setPresetUI(state.size || 5);
els.itemsInput.value = state.itemsRaw || "";
updateMinLabel();
renderBoard();
updateChips();
