import {
  computeStats,
  processCompare,
  processNormalList,
  rowsToCsv,
  type ResultRow,
  type Stats,
} from "./logic";

const DEMO_NORMAL = `https://site.ru/page-1
https://www.site.ru/page-2
http://site.ru/other
https://another.com/path
https://forum.yorkbbs.ca/thread/1
https://forum.yorkbbs.ca/thread/2`;

const DEMO_BASE = `https://forum.yorkbbs.ca/404?t=123
https://old-donor.net/list
https://sample.org/item`;

const DEMO_NEW = `https://forum.yorkbbs.ca/new-page
https://brand-new.io/hello
https://old-donor.net/again`;

interface AppState {
  compareMode: boolean;
  sourceText: string;
  newText: string;
  allowedRepeats: number;
  onlyDuplicates: boolean;
  search: string;
  rows: ResultRow[];
  stats: Stats;
}

const state: AppState = {
  compareMode: false,
  sourceText: "",
  newText: "",
  allowedRepeats: 1,
  onlyDuplicates: false,
  search: "",
  rows: [],
  stats: emptyStats(),
};

function emptyStats(): Stats {
  return {
    totalLines: 0,
    totalDonors: 0,
    uniqueExport: 0,
    groupsOverLimit: 0,
    linesOverLimit: 0,
  };
}

function recompute(): void {
  const { compareMode, sourceText, newText, allowedRepeats } = state;
  if (compareMode) {
    state.rows = newText.trim()
      ? processCompare(sourceText, newText, allowedRepeats)
      : [];
  } else {
    state.rows = sourceText.trim()
      ? processNormalList(sourceText, allowedRepeats)
      : [];
  }
  state.stats =
    state.rows.length > 0
      ? computeStats(state.rows, allowedRepeats)
      : emptyStats();
}

function filteredRows(): ResultRow[] {
  let rows = state.rows;
  if (state.onlyDuplicates) {
    rows = rows.filter((r) => r.status === "duplicate");
  }
  const q = state.search.trim().toLowerCase();
  if (q) {
    rows = rows.filter(
      (r) =>
        r.url.toLowerCase().includes(q) || r.donor.toLowerCase().includes(q)
    );
  }
  return rows;
}

function downloadCsv(filename: string, rows: ResultRow[]): void {
  const blob = new Blob(["\uFEFF" + rowsToCsv(rows)], {
    type: "text/csv;charset=utf-8",
  });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}

function mount(): void {
  const root = document.getElementById("app");
  if (!root) return;

  root.innerHTML = `
    <header class="page-header header-row">
      <div>
        <span class="eyebrow">Donor domain duplicate audit</span>
        <h1 class="page-title">Platform Duplicate Checker</h1>
        <p class="page-subtitle">
          Проверяйте доноры именно по доменам: путь URL игнорируется,
          http(s)://, www. и доменная зона не влияют на поиск дублей.
        </p>
      </div>
      <div class="header-actions">
        <button type="button" class="btn" data-action="demo">✨ Демо</button>
        <button type="button" class="btn" data-action="clear">↺ Очистить</button>
      </div>
    </header>

  <div class="stats-grid" id="stats"></div>

  <div class="main-grid">
    <section class="panel" id="data-panel">
      <div class="panel-head">
        <div>
          <h2 class="panel-title">Данные</h2>
          <p class="panel-desc" id="data-desc"></p>
        </div>
        <div class="toggle-wrap">
          <span class="toggle-label" id="mode-label"></span>
          <button type="button" class="toggle" id="mode-toggle" aria-pressed="false">
            <span class="toggle-knob"></span>
          </button>
        </div>
      </div>
      <label class="dropzone normal-only" id="dropzone">
        <input type="file" id="file-input" accept=".txt,.csv,text/plain,text/csv" />
        <div class="dropzone-icon">☁️</div>
        <p>Перетащите сюда CSV/TXT или нажмите для выбора файла</p>
      </label>
      <div class="field-block compare-only" id="base-block">
        <label class="field-label" for="base-input">Исходные</label>
        <textarea id="base-input" placeholder="https://forum.example.ca/page…"></textarea>
      </div>
      <div class="field-block" id="main-input-block">
        <label class="field-label" for="main-input" id="main-input-label">Список URL</label>
        <textarea id="main-input" placeholder="https://site.ru/page-1&#10;https://another.com/path"></textarea>
      </div>
    </section>

    <section class="panel">
      <div class="panel-head">
        <div>
          <h2 class="panel-title">Результаты</h2>
          <p class="panel-desc">
            Сравнение идёт по донору: без протокола, пути, www. и доменной зоны.
          </p>
        </div>
      </div>
      <div class="toolbar">
        <input type="search" class="search-input" id="search" placeholder="Поиск по URL или донор" />
        <div class="num-field">
          <label for="allowed">Допустимое значение повторов</label>
          <input type="number" id="allowed" min="1" value="1" />
        </div>
        <label class="checkbox-field">
          <input type="checkbox" id="only-dup" />
          Только повторы
        </label>
      </div>
      <div class="export-row">
        <button type="button" class="btn btn-primary" data-export="all">📥 Все CSV</button>
        <button type="button" class="btn" data-export="donors">📥 Все доноры</button>
        <button type="button" class="btn" data-export="unique">📥 Только уникальные</button>
        <button type="button" class="btn" data-export="copy-dup">📋 Копировать дубли</button>
      </div>
      <div id="results"></div>
    </section>
  </div>
  `;

  bindEvents();
  renderAll();
}

function bindEvents(): void {
  document.querySelector('[data-action="demo"]')?.addEventListener("click", () => {
    if (state.compareMode) {
      state.sourceText = DEMO_BASE;
      state.newText = DEMO_NEW;
    } else {
      state.sourceText = DEMO_NORMAL;
      state.newText = "";
    }
    syncInputs();
    recompute();
    renderAll();
  });

  document.querySelector('[data-action="clear"]')?.addEventListener("click", () => {
    state.sourceText = "";
    state.newText = "";
    state.search = "";
    state.onlyDuplicates = false;
    syncInputs();
    recompute();
    renderAll();
  });

  const toggle = document.getElementById("mode-toggle");
  toggle?.addEventListener("click", () => {
    const mainInput = document.getElementById("main-input") as HTMLTextAreaElement;
    const baseInput = document.getElementById("base-input") as HTMLTextAreaElement;

    if (!state.compareMode) {
      state.sourceText = mainInput?.value ?? state.sourceText;
      state.newText = "";
    } else {
      state.sourceText = baseInput?.value ?? state.sourceText;
      state.newText = "";
    }
    state.compareMode = !state.compareMode;
    recompute();
    renderAll();
  });

  const mainInput = document.getElementById("main-input") as HTMLTextAreaElement;
  const baseInput = document.getElementById("base-input") as HTMLTextAreaElement;

  mainInput?.addEventListener("input", () => {
    if (state.compareMode) {
      state.newText = mainInput.value;
    } else {
      state.sourceText = mainInput.value;
    }
    recompute();
    renderStats();
    renderResults();
  });

  baseInput?.addEventListener("input", () => {
    state.sourceText = baseInput.value;
    recompute();
    renderStats();
    renderResults();
  });

  document.getElementById("search")?.addEventListener("input", (e) => {
    state.search = (e.target as HTMLInputElement).value;
    renderResults();
  });

  document.getElementById("allowed")?.addEventListener("input", (e) => {
    const v = parseInt((e.target as HTMLInputElement).value, 10);
    state.allowedRepeats = Number.isFinite(v) && v >= 1 ? v : 1;
    recompute();
    renderAll();
  });

  document.getElementById("only-dup")?.addEventListener("change", (e) => {
    state.onlyDuplicates = (e.target as HTMLInputElement).checked;
    renderResults();
  });

  const fileInput = document.getElementById("file-input") as HTMLInputElement;
  const dropzone = document.getElementById("dropzone");
  dropzone?.addEventListener("click", () => fileInput?.click());
  dropzone?.addEventListener("dragover", (e) => {
    e.preventDefault();
    dropzone.classList.add("dragover");
  });
  dropzone?.addEventListener("dragleave", () => dropzone.classList.remove("dragover"));
  dropzone?.addEventListener("drop", (e) => {
    e.preventDefault();
    dropzone.classList.remove("dragover");
    const file = e.dataTransfer?.files[0];
    if (file) loadFile(file);
  });
  fileInput?.addEventListener("change", () => {
    const file = fileInput.files?.[0];
    if (file) loadFile(file);
    fileInput.value = "";
  });

  document.querySelectorAll("[data-export]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const kind = (btn as HTMLElement).dataset.export;
      const all = state.rows;
      if (kind === "all") downloadCsv("all.csv", all);
      else if (kind === "donors") {
        const donors = [...new Map(all.map((r) => [r.donor, r])).values()];
        downloadCsv("donors.csv", donors);
      } else if (kind === "unique") {
        downloadCsv("unique.csv", all.filter((r) => r.status === "unique"));
      } else if (kind === "copy-dup") {
        const text = all
          .filter((r) => r.status === "duplicate")
          .map((r) => r.url)
          .join("\n");
        void navigator.clipboard.writeText(text);
      }
    });
  });
}

function loadFile(file: File): void {
  const reader = new FileReader();
  reader.onload = () => {
    const text = String(reader.result ?? "");
    state.sourceText = text;
    syncInputs();
    recompute();
    renderAll();
  };
  reader.readAsText(file, "UTF-8");
}

function syncInputs(): void {
  const mainInput = document.getElementById("main-input") as HTMLTextAreaElement;
  const baseInput = document.getElementById("base-input") as HTMLTextAreaElement;
  const allowed = document.getElementById("allowed") as HTMLInputElement;
  const onlyDup = document.getElementById("only-dup") as HTMLInputElement;
  const search = document.getElementById("search") as HTMLInputElement;

  if (state.compareMode) {
    baseInput.value = state.sourceText;
    mainInput.value = state.newText;
  } else {
    mainInput.value = state.sourceText;
  }
  allowed.value = String(state.allowedRepeats);
  onlyDup.checked = state.onlyDuplicates;
  search.value = state.search;
}

function renderAll(): void {
  renderModeChrome();
  syncInputs();
  renderStats();
  renderResults();
}

function renderModeChrome(): void {
  const compare = state.compareMode;
  const toggle = document.getElementById("mode-toggle");
  const modeLabel = document.getElementById("mode-label");
  const dataDesc = document.getElementById("data-desc");
  const baseBlock = document.getElementById("base-block");
  const dropzone = document.getElementById("dropzone");
  const mainLabel = document.getElementById("main-input-label");

  toggle?.classList.toggle("on", compare);
  toggle?.setAttribute("aria-pressed", String(compare));
  if (modeLabel) modeLabel.textContent = compare ? "Режим сравнения" : "Обычный режим";
  if (dataDesc) {
    dataDesc.textContent = compare
      ? "Исходные доноры используются как база, а в результатах показываются только новые площадки."
      : "Одна строка или одна CSV-ячейка считается одной площадкой. Повторы ищутся по донорскому домену.";
  }
  baseBlock?.classList.toggle("visible", compare);
  dropzone?.classList.toggle("hidden", compare);
  if (mainLabel) mainLabel.textContent = compare ? "Новые" : "Список URL";
}

function renderStats(): void {
  const el = document.getElementById("stats");
  if (!el) return;
  const s = state.stats;
  el.innerHTML = `
    <div class="stat-card"><div class="stat-label">Всего строк</div><div class="stat-value">${s.totalLines}</div></div>
    <div class="stat-card"><div class="stat-label">Всего доноров</div><div class="stat-value">${s.totalDonors}</div></div>
    <div class="stat-card"><div class="stat-label">В уникальной выгрузке</div><div class="stat-value green">${s.uniqueExport}</div></div>
    <div class="stat-card"><div class="stat-label">Групп сверх допуска</div><div class="stat-value red">${s.groupsOverLimit}</div></div>
    <div class="stat-card"><div class="stat-label">Строк сверх допуска</div><div class="stat-value orange">${s.linesOverLimit}</div></div>
  `;
}

function renderResults(): void {
  const el = document.getElementById("results");
  if (!el) return;
  const rows = filteredRows();

  if (state.rows.length === 0) {
    const hint = state.compareMode
      ? "В режиме сравнения в таблице выводятся только ссылки из поля «Новые». Заполните его — «Исходные» используются только как база для проверки дублей."
      : "Пока нет данных. Вставьте список URL/доменов или загрузите CSV/TXT файл.";
    el.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">📄</div>
        <p>${hint}</p>
      </div>`;
    return;
  }

  if (rows.length === 0) {
    el.innerHTML = `<div class="empty-state"><p>Нет строк по текущему фильтру.</p></div>`;
    return;
  }

  const body = rows
    .map(
      (r) => `
    <tr>
      <td>${r.index}</td>
      <td class="url-cell">
        <div>${escapeHtml(r.url)}</div>
        <div class="donor-hint">Донор: ${escapeHtml(r.donor)}</div>
      </td>
      <td>${r.repeats}</td>
      <td>
        <span class="badge ${r.status === "duplicate" ? "badge-dup" : "badge-uniq"}">
          ${r.status === "duplicate" ? "Повтор" : "Уникальная"}
        </span>
      </td>
    </tr>`
    )
    .join("");

  el.innerHTML = `
    <div class="results-table-wrap">
      <table class="results">
        <thead>
          <tr>
            <th>СТРОКА</th>
            <th>ПЛОЩАДКА</th>
            <th>ПОВТОРОВ</th>
            <th>СТАТУС</th>
          </tr>
        </thead>
        <tbody>${body}</tbody>
      </table>
    </div>`;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

mount();