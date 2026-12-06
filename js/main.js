import {
  formatNumber,
  formatPercent,
} from "./charts.js";
import * as chartRenderers from "./charts.js";
import {
  FIELD,
  filterPassengers,
  survivalRate,
  validateDashboardPayload,
} from "./data-contract.js";
import {
  renderClassSexChart,
  renderDeckChart,
  renderDeckLegend,
  renderFareChart,
  renderKpis,
  renderPortPanel,
  renderScoreSummary,
  renderSummaryTable,
} from "./charts.js";
import { DECK_ZONES } from "./deck-config.js";
import { TitanicShip } from "./ship-model.js";
import { VoyageMap } from "./voyage-map.js";
import {
  renderAgeRidgeDiagram,
  renderDeckHeatmapDiagram,
  renderFamilyStripDiagram,
  renderMarimekkoDiagram,
  renderSankeyDiagram,
} from "./chart-lab.js";

const DATA_URL = "./data/processed/dashboard_data.json";

const dom = {
  loading: document.querySelector("#loadingScreen"),
  kpiGrid: document.querySelector("#kpiGrid"),
  filterCount: document.querySelector("#filterCount"),
  embarkedFilter: document.querySelector("#embarkedFilter"),
  resetFilters: document.querySelector("#resetFilters"),
  classSexChart: document.querySelector("#classSexChart"),
  fareChart: document.querySelector("#fareChart"),
  editorialAgeRidge: document.querySelector("#editorialAgeRidge"),
  ageRidgeTitle: document.querySelector("#ageRidgeTitle"),
  ageRidgeBody: document.querySelector("#ageRidgeBody"),
  ageRidgeDesc: document.querySelector("#ageRidgeDesc"),
  editorialFamilyStrip: document.querySelector("#editorialFamilyStrip"),
  familyStripDesc: document.querySelector("#familyStripDesc"),
  shipDeckChart: document.querySelector("#shipDeckChart"),
  deckZoneLegend: document.querySelector("#deckZoneLegend"),
  deckReadout: document.querySelector("#deckReadout"),
  deckDetailPanel: document.querySelector("#deckDetailPanel"),
  deckInsight: document.querySelector("#deckInsight"),
  editorialMosaicChart: document.querySelector("#editorialMosaicChart"),
  editorialMosaicTitle: document.querySelector("#flowMosaicTitle"),
  editorialMosaicBody: document.querySelector("#flowMosaicBody"),
  editorialMosaicDesc: document.querySelector("#flowMosaicDesc"),
  editorialDeckHeatmapChart: document.querySelector("#editorialDeckHeatmapChart"),
  flowDeckTitle: document.querySelector("#flowDeckTitle"),
  flowDeckBody: document.querySelector("#flowDeckBody"),
  flowDeckDesc: document.querySelector("#flowDeckDesc"),
  evacuationSankeyChart: document.querySelector("#evacuationSankeyChart"),
  evacuationSankeyTitle: document.querySelector("#evacuationSankeyTitle"),
  evacuationSankeyBody: document.querySelector("#evacuationSankeyBody"),
  evacuationSankeyDesc: document.querySelector("#evacuationSankeyDesc"),
  voyageMap: document.querySelector("#voyageMap"),
  portPanel: document.querySelector("#portPanel"),
  scoreSummary: document.querySelector("#scoreSummary"),
  summaryTable: document.querySelector("#summaryTable"),
  roleExperience: document.querySelector("#roleExperience"),
  rolePass: document.querySelector("#rolePass"),
  rolePassIdentity: document.querySelector("#rolePassIdentity"),
  roleAnalysis: document.querySelector("#roleAnalysis"),
  roleEmbarked: document.querySelector("#roleEmbarked"),
  drawRole: document.querySelector("#drawRole"),
  archiveDetails: document.querySelector(".archive-details"),
  classInsight: document.querySelector("#classInsight"),
  fareInsight: document.querySelector("#fareInsight"),
  lifeboatInsight: document.querySelector("#lifeboatInsight"),
  lifeboatRate: document.querySelector("#lifeboatRate"),
  familyAverage: document.querySelector("#familyAverage"),
  shipScene: document.querySelector("#shipScene"),
  shipFallback: document.querySelector("#shipFallback"),
  shipFallbackDecks: document.querySelector("#shipFallbackDecks"),
  shipFocusBadge: document.querySelector("#shipFocusBadge"),
  shipViewControls: document.querySelector("#shipViewControls"),
  nightToggle: document.querySelector("#nightToggle"),
  tooltip: document.querySelector("#chartTooltip"),
  spreadTrack: document.querySelector("#spreadTrack"),
  prevSpread: document.querySelector("#prevSpread"),
  nextSpread: document.querySelector("#nextSpread"),
  spreadCurrent: document.querySelector("#spreadCurrent"),
  spreadTotal: document.querySelector("#spreadTotal"),
  footerSpreadLabel: document.querySelector("#footerSpreadLabel"),
  spreadProgressBar: document.querySelector("#spreadProgressBar"),
  autoPlayToggle: document.querySelector("#autoPlayToggle"),
  fullScreenToggle: document.querySelector("#fullScreenToggle"),
  routeShip: document.querySelector("#routeShip"),
  voyageTimeline: document.querySelector("#voyageTimeline"),
  routeProgressPath: document.querySelector("#routeProgressPath"),
  routeCurrentLabel: document.querySelector("#routeCurrentLabel"),
  paperAtmosphere: document.querySelector("#paperAtmosphere"),
  coverSurvival: document.querySelector("#coverSurvival"),
  coverSample: document.querySelector("#coverSample"),
  coverClassRatio: document.querySelector("#coverClassRatio"),
  storyNavButtons: [...document.querySelectorAll("[data-spread-target]")],
};

const filters = {
  sex: "all",
  pclass: "all",
  ageBand: "all",
  embarked: "all",
};

let allRows = [];
let dictionaries = null;
let datasetMeta = null;
let voyageMap = null;
let ship = null;
let spreadIndex = 0;
let selectedDeck = null;
let hoveredDeck = null;
let currentDeckData = [];
let currentDeckRows = [];
let deckSelectionInitialized = false;
let autoPlayTimer = null;
let atmosphereFrame = null;
let pageTurnTimer = null;
let narrativeMeta = null;
let coverNarrativeInitialized = false;
let lastEmittedDeck = undefined;

const DECK_SELECT_EVENT = "titanic:deck-select";

function refreshIcons() {
  window.lucide?.createIcons({ attrs: { "stroke-width": 1.6 } });
}

function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2;
}

function narrativeValue(...keys) {
  for (const key of keys) {
    const value = narrativeMeta?.[key];
    if (value === null || value === undefined || value === "") continue;
    if (Number.isFinite(Number(value))) return Number(value);
  }
  return null;
}

function calculateClassRatio(rows) {
  const firstClass = rows.filter((row) => row[FIELD.pclass] === 1);
  const thirdClass = rows.filter((row) => row[FIELD.pclass] === 3);
  const firstRate = survivalRate(firstClass);
  const thirdRate = survivalRate(thirdClass);
  return thirdRate > 0 ? firstRate / thirdRate : null;
}

function animateMetric(element, value, formatter) {
  if (!element || !Number.isFinite(value)) return;
  const reducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  if (reducedMotion) {
    element.textContent = formatter(value);
    return;
  }
  const start = performance.now();
  const duration = 900;
  const step = (now) => {
    const progress = Math.min((now - start) / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    element.textContent = formatter(value * eased);
    if (progress < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function updateCoverNarrative(meta, rows) {
  narrativeMeta =
    window.__TITANIC_NARRATIVE__ || meta?.narrative || null;
  const metaSurvival = Number(meta?.overall_survival_rate_pct);
  const metaSample = Number(meta?.row_count);
  const sample =
    narrativeValue("sampleSize", "sample_size", "rowCount", "row_count", "n") ??
    (Number.isFinite(metaSample) ? metaSample : rows.length);
  const survived = narrativeValue(
    "overallSurvived",
    "overall_survived",
  );
  const narrativeSurvival = narrativeValue(
    "survivalRatePct",
    "survival_rate_pct",
    "overallSurvivalRatePct",
    "overall_survival_rate_pct",
  );
  const survival =
    narrativeSurvival ??
    (survived !== null && sample > 0 ? (survived / sample) * 100 : null) ??
    (Number.isFinite(metaSurvival) ? metaSurvival : survivalRate(rows));
  const classRatio =
    narrativeValue(
      "classRatio",
      "class_ratio",
      "classSurvivalRatio",
      "class_survival_ratio",
      "firstThirdRatio",
      "first_third_ratio",
    ) ?? calculateClassRatio(rows);

  animateMetric(dom.coverSurvival, survival, (value) => formatPercent(value, 1));
  animateMetric(dom.coverSample, sample, (value) =>
    formatNumber(Math.round(value)),
  );
  animateMetric(
    dom.coverClassRatio,
    classRatio,
    (value) => `${value.toFixed(2)}×`,
  );
}

function updateSegments(filterName, value) {
  document
    .querySelectorAll(`.segmented[data-filter="${filterName}"] button`)
    .forEach((button) => {
      const active = button.dataset.value === String(value);
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });
}

function setPortFilter(value) {
  filters.embarked = value;
  dom.embarkedFilter.value = value;
  update();
}

function resetAllFilters() {
  Object.assign(filters, {
    sex: "all",
    pclass: "all",
    ageBand: "all",
    embarked: "all",
  });
  updateSegments("sex", "all");
  updateSegments("pclass", "all");
  updateSegments("ageBand", "all");
  dom.embarkedFilter.value = "all";
  update();
}

function updateClassInsight(rows) {
  const combinations = [];
  const classLabels = { 1: "头等舱", 2: "二等舱", 3: "三等舱" };
  const sexLabels = { 0: "女性", 1: "男性" };

  [1, 2, 3].forEach((passengerClass) => {
    [0, 1].forEach((sex) => {
      const segment = rows.filter(
        (row) => row[FIELD.pclass] === passengerClass && row[FIELD.sex] === sex,
      );
      if (segment.length) {
        combinations.push({
          label: `${classLabels[passengerClass]}${sexLabels[sex]}`,
          rate: survivalRate(segment),
          count: segment.length,
        });
      }
    });
  });

  if (combinations.length < 2) {
    dom.classInsight.textContent = "当前筛选下可用于比较的分组不足。";
    return;
  }
  const sorted = [...combinations].sort((a, b) => b.rate - a.rate);
  const highest = sorted[0];
  const lowest = sorted.at(-1);
  dom.classInsight.innerHTML = `最高为 <strong>${highest.label} ${formatPercent(
    highest.rate,
  )}</strong>，最低为 <strong>${lowest.label} ${formatPercent(
    lowest.rate,
  )}</strong>，相差 ${(highest.rate - lowest.rate).toFixed(1)} 个百分点。`;
}

function updateFareInsight(rows) {
  const validFares = rows
    .map((row) => row[FIELD.fare])
    .filter((value) => Number.isFinite(value) && value >= 0);
  const middle = median(validFares);
  if (middle === null) {
    dom.fareInsight.textContent = "当前筛选下暂无有效票价。";
    return;
  }
  const lowerRows = rows.filter(
    (row) => Number.isFinite(row[FIELD.fare]) && row[FIELD.fare] <= middle,
  );
  const upperRows = rows.filter(
    (row) => Number.isFinite(row[FIELD.fare]) && row[FIELD.fare] > middle,
  );
  if (!lowerRows.length || !upperRows.length) {
    dom.fareInsight.textContent = `当前票价中位数约为 £${middle.toFixed(2)}，缺少可比较区间。`;
    return;
  }
  const lowerRate = survivalRate(lowerRows);
  const upperRate = survivalRate(upperRows);
  dom.fareInsight.innerHTML = `票价中位数 <strong>£${middle.toFixed(
    2,
  )}</strong>；高票价组 ${formatPercent(upperRate)}，低票价组 ${formatPercent(
    lowerRate,
  )}，相差 ${(upperRate - lowerRate).toFixed(1)} 个百分点。`;
}

function updateLifeboatInsight(rows) {
  const assignedRows = rows.filter(
    (row) => row[FIELD.lifeboatAssigned] === 1,
  );
  const unassignedRows = rows.filter(
    (row) => row[FIELD.lifeboatAssigned] === 0,
  );
  const assignedRate = survivalRate(assignedRows);
  const unassignedRate = survivalRate(unassignedRows);
  dom.lifeboatRate.textContent = assignedRows.length
    ? formatPercent(assignedRate)
    : "—";
  dom.lifeboatInsight.textContent = assignedRows.length && unassignedRows.length
    ? `获得艇位 ${formatNumber(assignedRows.length)} 人，未获得 ${formatNumber(
        unassignedRows.length,
      )} 人；两组差异明显，但该字段与结果高度相关，不作因果解释。`
    : "当前筛选下的救生艇分配样本不足。";
}

function updateTextField(element, value) {
  if (element) element.textContent = value;
}

function buildDeckData(rows, dataDictionaries) {
  return DECK_ZONES.map((zone) => {
    const deckIndex = dataDictionaries.deck.indexOf(zone.code);
    const segment =
      deckIndex < 0
        ? []
        : rows.filter((row) => row[FIELD.deck] === deckIndex);
    return {
      ...zone,
      count: segment.length,
      rate: survivalRate(segment),
    };
  }).filter((item) => item.count > 0);
}

function updateDeckReadout() {
  if (!dom.deckReadout) return;
  const activeCode = hoveredDeck || selectedDeck;
  const activeDeck = currentDeckData.find(
    (item) => item.code === activeCode,
  );
  if (!activeDeck) {
    dom.deckReadout.innerHTML = "<span>甲板区域</span><strong>—</strong>";
    if (dom.shipFocusBadge) dom.shipFocusBadge.textContent = "";
    return;
  }
  if (dom.shipFocusBadge) {
    dom.shipFocusBadge.style.setProperty("--focus-color", activeDeck.color);
    dom.shipFocusBadge.innerHTML = `
      <i aria-hidden="true"></i>
      <span>${activeDeck.label}</span>
      <strong>${formatPercent(activeDeck.rate, 2)}</strong>
    `;
  }
  dom.deckReadout.innerHTML = `
    <span>${activeDeck.label}${hoveredDeck ? " · 悬停" : ""}</span>
    <strong>${formatPercent(activeDeck.rate, 2)}</strong>
    <small>${formatNumber(activeDeck.count)} 人</small>
  `;
}

function emitDeckSelection(force = false) {
  const deck = selectedDeck || null;
  if (!force && deck === lastEmittedDeck) return;
  lastEmittedDeck = deck;
  window.dispatchEvent(
    new CustomEvent(DECK_SELECT_EVENT, {
      detail: { deck },
    }),
  );
}

function renderShipFallback() {
  if (!dom.shipFallbackDecks) return;
  if (!currentDeckData.length) {
    dom.shipFallbackDecks.innerHTML =
      '<li class="ship-fallback-empty">当前筛选下暂无甲板样本。</li>';
    return;
  }
  dom.shipFallbackDecks.innerHTML = currentDeckData
    .map((deck) => {
      const active = selectedDeck === deck.code;
      return `
        <li>
          <button
            type="button"
            class="ship-fallback-deck${active ? " is-active" : ""}"
            data-deck-code="${deck.code}"
            aria-pressed="${active}"
            style="--deck-color: ${deck.color}; --deck-rate: ${Math.max(deck.rate, 1)}%"
          >
            <span>${deck.code}</span>
            <i aria-hidden="true"></i>
            <strong>${formatPercent(deck.rate, 2)}</strong>
            <small>${formatNumber(deck.count)} 人</small>
          </button>
        </li>
      `;
    })
    .join("");
}

function applyDeckState() {
  renderDeckChart(dom.shipDeckChart, currentDeckData, selectedDeck);
  renderDeckLegend(dom.deckZoneLegend, currentDeckData, selectedDeck);
  renderShipFallback();
  if (dom.shipScene) {
    dom.shipScene.dataset.selectedDeck = selectedDeck || "";
  }
  ship?.setDeckData(currentDeckData, selectedDeck);
  updateDeckReadout();
  renderDeckDetailPanel();
  emitDeckSelection();
  refreshIcons();
}

function renderDeckDetailPanel() {
  if (!dom.deckDetailPanel) return;
  dom.deckDetailPanel.dataset.deck = selectedDeck || "";
  const renderer =
    typeof chartRenderers.renderDeckDetail === "function"
      ? chartRenderers.renderDeckDetail
      : typeof window.renderDeckDetail === "function"
        ? window.renderDeckDetail
        : null;
  if (!renderer) return;
  renderer(dom.deckDetailPanel, {
    deck: selectedDeck,
    rows: currentDeckRows,
    allRows,
    dictionaries,
  });
}

function setDeckSelection(deckCode) {
  if (
    deckCode &&
    !currentDeckData.some((item) => item.code === deckCode)
  ) {
    return;
  }
  const nextDeck = deckCode || null;
  if (nextDeck === selectedDeck) return;
  selectedDeck = nextDeck;
  hoveredDeck = null;
  applyDeckState();
}

function selectDeck(deckCode) {
  setDeckSelection(selectedDeck === deckCode ? null : deckCode);
}

function updateDeckView(rows) {
  currentDeckRows = rows;
  currentDeckData = buildDeckData(rows, dictionaries);
  if (!currentDeckData.length) {
    selectedDeck = null;
    applyDeckState();
    if (dom.deckInsight) dom.deckInsight.textContent = "当前筛选下暂无甲板样本。";
    return;
  }
  if (!deckSelectionInitialized) {
    if (!currentDeckData.some((item) => item.code === selectedDeck)) {
      selectedDeck = [...currentDeckData].sort((a, b) => b.rate - a.rate)[0]
        .code;
    }
    deckSelectionInitialized = true;
  }
  if (selectedDeck && !currentDeckData.some((item) => item.code === selectedDeck)) {
    selectedDeck = null;
  }
  applyDeckState();

  const highest = [...currentDeckData].sort((a, b) => b.rate - a.rate)[0];
  const lowest = [...currentDeckData].sort((a, b) => a.rate - b.rate)[0];
  if (dom.deckInsight) {
    dom.deckInsight.innerHTML = `${highest.label}生还率最高，为 <strong>${formatPercent(
      highest.rate,
      2,
    )}</strong>；${lowest.label}最低，为 ${formatPercent(
      lowest.rate,
      2,
    )}。选择甲板后，3D 色带与下方条形同步高亮。`;
  }
}

function renderEditorialDemographics(rows) {
  if (dom.editorialAgeRidge) {
    renderAgeRidgeDiagram(dom.editorialAgeRidge, rows, {
      title: dom.ageRidgeTitle,
      body: dom.ageRidgeBody,
      desc: dom.ageRidgeDesc,
    });
  }
  if (dom.editorialFamilyStrip) {
    renderFamilyStripDiagram(dom.editorialFamilyStrip, rows, {
      desc: dom.familyStripDesc,
    });
  }
}

function renderEditorialFlow(rows) {
  if (dom.editorialMosaicChart) {
    renderMarimekkoDiagram(dom.editorialMosaicChart, rows, {
      title: dom.editorialMosaicTitle,
      body: dom.editorialMosaicBody,
      desc: dom.editorialMosaicDesc,
    });
  }
  if (dom.evacuationSankeyChart) {
    renderSankeyDiagram(dom.evacuationSankeyChart, rows, {
      title: dom.evacuationSankeyTitle,
      body: dom.evacuationSankeyBody,
      desc: dom.evacuationSankeyDesc,
    });
  }
  if (dom.editorialDeckHeatmapChart) {
    renderDeckHeatmapDiagram(dom.editorialDeckHeatmapChart, rows, {
      title: dom.flowDeckTitle,
      body: dom.flowDeckBody,
      desc: dom.flowDeckDesc,
    });
  }
}

function getRoleSelection() {
  const activeValue = (field) =>
    dom.roleExperience?.querySelector(
      `[data-role-field="${field}"] button.is-active`,
    )?.dataset.value;
  return {
    sex: Number(activeValue("sex") || 0),
    pclass: Number(activeValue("pclass") || 1),
    ageBand: activeValue("ageBand") || "Adult",
    embarked: Number(dom.roleEmbarked?.value || 0),
  };
}

function updateRolePassPreview() {
  if (!dom.rolePassIdentity || !dom.roleAnalysis) return;
  const role = getRoleSelection();
  const classLabel = { 1: "头等舱", 2: "二等舱", 3: "三等舱" }[role.pclass];
  const sexLabel = role.sex === 0 ? "女性" : "男性";
  const ageLabel = {
    Child: "儿童",
    Teen: "少年",
    Adult: "成人",
    Senior: "长者",
  }[role.ageBand];
  const portLabel = {
    0: "Southampton",
    1: "Cherbourg",
    2: "Queenstown",
  }[role.embarked];
  const ticket = `T-1912-${role.sex}${role.pclass}-${role.ageBand
    .slice(0, 2)
    .toUpperCase()}-${role.embarked}`;

  dom.rolePassIdentity.innerHTML = `
    <div class="pass-primary">
      <span>PASSENGER</span>
      <strong>${classLabel} · ${sexLabel}</strong>
    </div>
    <dl class="pass-fields">
      <div><dt>AGE</dt><dd>${ageLabel}</dd></div>
      <div><dt>EMBARKED</dt><dd>${portLabel}</dd></div>
      <div><dt>TICKET</dt><dd>${ticket}</dd></div>
    </dl>
  `;
  dom.rolePass?.classList.remove("is-issued");
  requestAnimationFrame(() => dom.rolePass?.classList.add("is-issued"));

  const context = {
    role,
    rows: filterPassengers(allRows, filters),
    allRows,
    dictionaries,
  };
  window.dispatchEvent(
    new CustomEvent("titanic:role-select", {
      detail: { role },
    }),
  );

  const renderer =
    typeof chartRenderers.renderRoleExperience === "function"
      ? chartRenderers.renderRoleExperience
      : typeof window.renderRoleExperience === "function"
        ? window.renderRoleExperience
        : null;
  if (renderer) {
    renderer(dom.roleAnalysis, context);
  } else {
    dom.roleAnalysis.innerHTML = `
      <p class="role-pending">
        身份已生成。当前样本中与这份登船条件对应的生还背景，
        将在数据面板中展开。
      </p>
    `;
  }
}

function bindRoleExperience() {
  dom.roleExperience
    ?.querySelectorAll("[data-role-field]")
    .forEach((group) => {
      group.addEventListener("click", (event) => {
        const button = event.target.closest("button[data-value]");
        if (!button) return;
        group.querySelectorAll("button").forEach((item) => {
          const active = item === button;
          item.classList.toggle("is-active", active);
          item.setAttribute("aria-pressed", String(active));
        });
        updateRolePassPreview();
      });
    });
  dom.roleEmbarked?.addEventListener("change", updateRolePassPreview);
  dom.drawRole?.addEventListener("click", updateRolePassPreview);
}

function bindArchiveDetails() {
  dom.archiveDetails?.addEventListener("toggle", () => {
    if (!dom.archiveDetails.open) return;
    requestAnimationFrame(() => {
      dom.archiveDetails.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    });
  });
}

function buildRunningHeads() {
  const spreads = getSpreads();
  spreads.forEach((spread, index) => {
    if (spread.querySelector(".paper-running-head")) return;
    const head = document.createElement("header");
    head.className = "paper-running-head";
    head.setAttribute("aria-hidden", "true");
    head.innerHTML = `
      <span>The Titanic Ledger</span>
      <strong>${spread.dataset.spreadLabel || ""}</strong>
      <span>North Atlantic Edition · Page ${String(index + 1).padStart(
        2,
        "0",
      )} / ${String(spreads.length).padStart(2, "0")}</span>
    `;
    spread.prepend(head);
  });
}

function exposeRoleExperienceApi() {
  window.titanicRole = Object.freeze({
    eventName: "titanic:role-select",
    getSelection: () => getRoleSelection(),
    render: updateRolePassPreview,
  });
}

function exposeDeckSelectionApi() {
  window.titanicDeck = Object.freeze({
    eventName: DECK_SELECT_EVENT,
    getSelection: () => selectedDeck || null,
    select: (deckCode) => setDeckSelection(deckCode),
    clear: () => setDeckSelection(null),
  });
}

function update() {
  const rows = filterPassengers(allRows, filters);
  updateSegments("sex", filters.sex);
  updateSegments("pclass", filters.pclass);
  updateSegments("ageBand", filters.ageBand);
  dom.embarkedFilter.value = filters.embarked;

  dom.filterCount.textContent = `当前样本 ${formatNumber(rows.length)} / ${formatNumber(
    allRows.length,
  )}`;
  renderKpis(dom.kpiGrid, rows, allRows);
  if (!coverNarrativeInitialized) {
    updateCoverNarrative(datasetMeta, allRows);
    coverNarrativeInitialized = true;
  }
  renderClassSexChart(dom.classSexChart, rows, dictionaries);
  renderFareChart(dom.fareChart, rows);
  renderEditorialDemographics(rows);
  updateDeckView(rows);
  renderEditorialFlow(rows);
  renderScoreSummary(dom.scoreSummary, rows);
  renderSummaryTable(dom.summaryTable, rows, dictionaries);
  renderPortPanel(dom.portPanel, allRows, dictionaries, filters.embarked);
  voyageMap?.update(allRows, dictionaries, filters.embarked);

  const familyValues = rows
    .map((row) => row[FIELD.familySize])
    .filter((value) => Number.isFinite(value) && value > 0);
  updateTextField(
    dom.familyAverage,
    familyValues.length
      ? `均 ${(
          familyValues.reduce((sum, value) => sum + value, 0) /
          familyValues.length
        ).toFixed(1)} 人`
      : "—",
  );

  updateClassInsight(rows);
  updateFareInsight(rows);
  updateLifeboatInsight(rows);
  updateRolePassPreview();
  refreshIcons();
}

function getSpreads() {
  return [...dom.spreadTrack.querySelectorAll(".spread")];
}

function setSpread(index, behavior = "smooth") {
  const spreads = getSpreads();
  if (!spreads.length) return;
  const nextIndex = Math.max(0, Math.min(index, spreads.length - 1));
  const desktop = window.matchMedia("(min-width: 901px)").matches;
  if (desktop && nextIndex !== spreadIndex) {
    const direction =
      nextIndex > spreadIndex
        ? "is-turning-forward"
        : "is-turning-backward";
    window.clearTimeout(pageTurnTimer);
    dom.spreadTrack.classList.remove(
      "is-turning-forward",
      "is-turning-backward",
    );
    void dom.spreadTrack.offsetWidth;
    dom.spreadTrack.classList.add(direction);
    pageTurnTimer = window.setTimeout(() => {
      dom.spreadTrack.classList.remove(
        "is-turning-forward",
        "is-turning-backward",
      );
    }, 1280);
  }
  if (desktop) {
    spreads.forEach((spread, itemIndex) => {
      const active = itemIndex === nextIndex;
      spread.classList.toggle("is-active", active);
      spread.classList.toggle("is-before", itemIndex < nextIndex);
      spread.classList.toggle("is-after", itemIndex > nextIndex);
      spread.setAttribute("aria-hidden", String(!active));
      spread.inert = !active;
    });
    const activeContent = spreads[nextIndex].querySelector(".spread-content");
    if (activeContent) activeContent.scrollTop = 0;
  } else {
    spreads.forEach((spread) => {
      spread.classList.remove("is-active", "is-before", "is-after");
      spread.removeAttribute("aria-hidden");
      spread.inert = false;
    });
    spreads[nextIndex].scrollIntoView({ behavior, block: "start" });
  }
  spreadIndex = nextIndex;
  updateSpreadStatus(nextIndex);
}

function updateSpreadStatus(index) {
  const spreads = getSpreads();
  if (!spreads.length) return;
  const safeIndex = Math.max(0, Math.min(index, spreads.length - 1));
  spreadIndex = safeIndex;
  const label = spreads[safeIndex].dataset.spreadLabel || "";
  const current = String(safeIndex + 1).padStart(2, "0");
  if (dom.spreadCurrent) dom.spreadCurrent.textContent = current;
  if (dom.spreadTotal) {
    dom.spreadTotal.textContent = String(spreads.length).padStart(2, "0");
  }
  if (dom.footerSpreadLabel) {
    dom.footerSpreadLabel.textContent = `${current} / ${label}`;
  }
  if (dom.spreadProgressBar) {
    dom.spreadProgressBar.style.width = `${((safeIndex + 1) / spreads.length) * 100}%`;
  }
  const routeProgress = Math.max(
    0.08,
    safeIndex / Math.max(spreads.length - 1, 1),
  );
  document.body.dataset.spread = spreads[safeIndex].id;
  dom.voyageTimeline?.style.setProperty(
    "--route-progress",
    routeProgress.toFixed(4),
  );
  if (dom.routeProgressPath) {
    dom.routeProgressPath.style.strokeDashoffset = String(1 - routeProgress);
  }
  if (dom.routeCurrentLabel) {
    dom.routeCurrentLabel.textContent = `${current} · ${label}`;
  }
  dom.storyNavButtons.forEach((button) => {
    const active = button.dataset.spreadTarget === spreads[safeIndex].id;
    button.classList.toggle("is-current", active);
    if (active) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });
}

function bindHorizontalReader() {
  const spreads = getSpreads();
  if (!spreads.length) return;
  setSpread(0, "auto");

  dom.storyNavButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const index = spreads.findIndex(
        (spread) => spread.id === button.dataset.spreadTarget,
      );
      if (index >= 0) setSpread(index);
    });
  });

  dom.prevSpread?.addEventListener("click", () => setSpread(spreadIndex - 1));
  dom.nextSpread?.addEventListener("click", () => setSpread(spreadIndex + 1));

  let swipeStart = null;
  const swipeBlocked =
    "#shipScene, .voyage-map-wrap, .story-nav, .global-filter-bar, button, a, input, select, textarea";
  dom.spreadTrack.addEventListener(
    "pointerdown",
    (event) => {
      if (
        window.matchMedia("(min-width: 901px)").matches ||
        !event.isPrimary ||
        event.target.closest(swipeBlocked)
      ) {
        swipeStart = null;
        return;
      }
      swipeStart = {
        x: event.clientX,
        y: event.clientY,
      };
    },
    { passive: true },
  );
  dom.spreadTrack.addEventListener(
    "pointerup",
    (event) => {
      if (!swipeStart) return;
      const deltaX = event.clientX - swipeStart.x;
      const deltaY = event.clientY - swipeStart.y;
      swipeStart = null;
      if (Math.abs(deltaX) < 58 || Math.abs(deltaX) < Math.abs(deltaY) * 1.35) {
        return;
      }
      setSpread(spreadIndex + (deltaX < 0 ? 1 : -1), "smooth");
    },
    { passive: true },
  );
  dom.spreadTrack.addEventListener(
    "pointercancel",
    () => {
      swipeStart = null;
    },
    { passive: true },
  );

  window.addEventListener("keydown", (event) => {
    if (
      event.defaultPrevented ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      ["INPUT", "SELECT", "TEXTAREA"].includes(event.target.tagName)
    ) {
      return;
    }
    if (event.key === "ArrowRight") {
      event.preventDefault();
      setSpread(spreadIndex + 1, "auto");
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      setSpread(spreadIndex - 1, "auto");
    } else if (event.key === "PageDown") {
      event.preventDefault();
      setSpread(spreadIndex + 1, "auto");
    } else if (event.key === "PageUp") {
      event.preventDefault();
      setSpread(spreadIndex - 1, "auto");
    } else if (!event.repeat && event.key.toLowerCase() === "p") {
      event.preventDefault();
      setAutoPlaying(!autoPlayTimer);
    } else if (!event.repeat && event.key.toLowerCase() === "f") {
      event.preventDefault();
      toggleFullScreen();
    }
  });

  window.addEventListener("resize", () => {
    setSpread(spreadIndex, "auto");
    if (allRows.length) {
      const filteredRows = filterPassengers(allRows, filters);
      renderEditorialDemographics(filteredRows);
      renderEditorialFlow(filteredRows);
    }
  });
}

function setAutoPlaying(enabled) {
  if (autoPlayTimer) {
    window.clearInterval(autoPlayTimer);
    autoPlayTimer = null;
  }
  if (enabled) {
    autoPlayTimer = window.setInterval(() => {
      const total = getSpreads().length;
      setSpread(spreadIndex >= total - 1 ? 0 : spreadIndex + 1, "auto");
    }, 7200);
  }
  dom.autoPlayToggle?.classList.toggle("is-active", enabled);
  dom.autoPlayToggle?.setAttribute("aria-pressed", String(enabled));
  dom.autoPlayToggle?.setAttribute(
    "aria-label",
    enabled ? "暂停自动播放" : "自动播放",
  );
}

async function toggleFullScreen() {
  try {
    if (document.fullscreenElement) {
      await document.exitFullscreen?.();
    } else {
      await document.documentElement.requestFullscreen?.();
    }
  } catch (error) {
    console.warn("Fullscreen unavailable:", error);
  }
}

function bindPresentationControls() {
  dom.autoPlayToggle?.addEventListener("click", () => {
    setAutoPlaying(!autoPlayTimer);
  });
  dom.fullScreenToggle?.addEventListener("click", toggleFullScreen);
  dom.routeShip?.addEventListener("click", () => {
    const total = getSpreads().length;
    setSpread(spreadIndex >= total - 1 ? 0 : spreadIndex + 1);
  });
  document.addEventListener(
    "gesturestart",
    (event) => event.preventDefault(),
    { passive: false },
  );
  document.addEventListener(
    "gesturechange",
    (event) => event.preventDefault(),
    { passive: false },
  );
}

function buildPaperAtmosphere() {
  if (!dom.paperAtmosphere) return;
  const particles = [
    [7, 18, 2, 0.16, 0.6],
    [14, 72, 1.4, 0.12, 1.1],
    [22, 36, 1.8, 0.2, 0.8],
    [29, 86, 1.2, 0.1, 1.4],
    [36, 12, 2.2, 0.13, 0.5],
    [44, 58, 1.5, 0.16, 1.2],
    [51, 24, 1.1, 0.12, 0.9],
    [58, 78, 2, 0.18, 0.7],
    [65, 42, 1.3, 0.11, 1.5],
    [72, 90, 1.7, 0.15, 0.8],
    [79, 15, 1.2, 0.12, 1.1],
    [84, 62, 2.1, 0.17, 0.6],
    [89, 31, 1.4, 0.11, 1.3],
    [94, 82, 1.8, 0.14, 0.9],
    [10, 48, 1.1, 0.1, 1.5],
    [47, 92, 1.3, 0.12, 1.2],
    [69, 6, 1.6, 0.11, 0.7],
    [91, 54, 1.2, 0.1, 1.4],
  ];
  const fragment = document.createDocumentFragment();
  const nodes = [];
  particles.forEach(([left, top, size, opacity, depth]) => {
    const dust = document.createElement("i");
    dust.style.setProperty("--left", `${left}%`);
    dust.style.setProperty("--top", `${top}%`);
    dust.style.setProperty("--size", `${size}px`);
    dust.style.setProperty("--opacity", opacity);
    fragment.appendChild(dust);
    nodes.push({ element: dust, depth });
  });
  dom.paperAtmosphere.appendChild(fragment);

  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  let pointerX = 0;
  let pointerY = 0;
  window.addEventListener(
    "pointermove",
    (event) => {
      pointerX = event.clientX / window.innerWidth - 0.5;
      pointerY = event.clientY / window.innerHeight - 0.5;
      if (atmosphereFrame) return;
      atmosphereFrame = requestAnimationFrame(() => {
        nodes.forEach(({ element, depth }) => {
          element.style.transform = `translate3d(${(
            pointerX *
            depth *
            10
          ).toFixed(2)}px, ${(pointerY * depth * 7).toFixed(2)}px, 0)`;
        });
        atmosphereFrame = null;
      });
    },
    { passive: true },
  );
}

function bindFilters() {
  document.querySelectorAll(".segmented[data-filter]").forEach((group) => {
    group.addEventListener("click", (event) => {
      const button = event.target.closest("button[data-value]");
      if (!button) return;
      filters[group.dataset.filter] = button.dataset.value;
      update();
    });
  });

  dom.embarkedFilter.addEventListener("change", (event) => {
    setPortFilter(event.target.value);
  });
  dom.resetFilters.addEventListener("click", resetAllFilters);

  dom.portPanel.addEventListener("click", (event) => {
    const card = event.target.closest("[data-port]");
    if (!card) return;
    setPortFilter(
      filters.embarked === card.dataset.port ? "all" : card.dataset.port,
    );
  });
}

function bindTooltips() {
  const showTooltip = (target, x, y) => {
    if (!target?.dataset.tooltip) return;
    dom.tooltip.textContent = target.dataset.tooltip;
    dom.tooltip.hidden = false;
    const maxX = window.innerWidth - 250;
    const maxY = window.innerHeight - 90;
    dom.tooltip.style.left = `${Math.min(x, maxX)}px`;
    dom.tooltip.style.top = `${Math.min(y, maxY)}px`;
  };
  const hideTooltip = () => {
    dom.tooltip.hidden = true;
  };

  document.addEventListener("pointerover", (event) => {
    const target = event.target.closest("[data-tooltip]");
    if (!target) return;
    showTooltip(target, event.clientX, event.clientY);
  });
  document.addEventListener("pointermove", (event) => {
    const target = event.target.closest("[data-tooltip]");
    if (!target) return;
    showTooltip(target, event.clientX, event.clientY);
  });
  document.addEventListener("pointerout", (event) => {
    if (event.target.closest("[data-tooltip]")) hideTooltip();
  });
  document.addEventListener("focusin", (event) => {
    const target = event.target.closest("[data-tooltip]");
    if (!target) return;
    const rect = target.getBoundingClientRect();
    showTooltip(target, rect.right, rect.top);
  });
  document.addEventListener("focusout", hideTooltip);
  window.addEventListener("scroll", hideTooltip, { passive: true });
}

function bindShipControls() {
  dom.shipViewControls.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-view]");
    if (!button || !ship) return;
    dom.shipViewControls
      .querySelectorAll("button")
      .forEach((item) => item.classList.toggle("is-active", item === button));
    ship.setView(button.dataset.view);
  });
  dom.nightToggle.addEventListener("change", (event) => {
    ship?.setNight(event.target.checked);
  });
}

function bindDeckInteractions() {
  const activateFromTarget = (target) => {
    const deckTarget = target.closest("[data-deck-code]");
    if (deckTarget) selectDeck(deckTarget.dataset.deckCode);
  };

  dom.shipDeckChart.addEventListener("click", (event) => {
    activateFromTarget(event.target);
  });
  dom.shipDeckChart.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    const deckTarget = event.target.closest("[data-deck-code]");
    if (!deckTarget) return;
    event.preventDefault();
    selectDeck(deckTarget.dataset.deckCode);
  });
  dom.deckZoneLegend.addEventListener("click", (event) => {
    activateFromTarget(event.target);
  });
  dom.shipFallback?.addEventListener("click", (event) => {
    activateFromTarget(event.target);
  });
}

function initShip() {
  try {
    ship = new TitanicShip(dom.shipScene, {
      onDeckSelect: selectDeck,
      onDeckHover: (deckCode) => {
        hoveredDeck = deckCode;
        updateDeckReadout();
      },
    });
    ship.setDeckData(currentDeckData, selectedDeck);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      ship.autoRotate = false;
    }
  } catch (error) {
    console.warn("WebGL ship view unavailable:", error);
    dom.shipScene.hidden = true;
    dom.shipFallback.hidden = false;
    if (dom.shipFocusBadge) dom.shipFocusBadge.hidden = true;
    renderShipFallback();
  }
}

async function boot() {
  document.body.classList.add("is-loading");
  try {
    const response = await fetch(DATA_URL);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const payload = validateDashboardPayload(await response.json());
    allRows = payload.rows;
    dictionaries = payload.dictionaries;
    datasetMeta = payload.meta;
    window.__TITANIC_META__ = payload.meta;
    window.__TITANIC_NARRATIVE__ = payload.meta.narrative || null;
    window.__TITANIC_LEAKAGE_FIELDS__ =
      payload.meta.leakageFields || [];
    window.__TITANIC_CONTEXTUAL_FIELDS__ =
      payload.meta.contextualFields || [];
    voyageMap = new VoyageMap(dom.voyageMap, setPortFilter);
    voyageMap.bindEvents(dom.voyageMap);
    bindFilters();
    bindTooltips();
    bindShipControls();
    bindDeckInteractions();
    bindRoleExperience();
    bindArchiveDetails();
    buildRunningHeads();
    bindPresentationControls();
    buildPaperAtmosphere();
    bindHorizontalReader();
    initShip();
    exposeRoleExperienceApi();
    exposeDeckSelectionApi();
    update();
    dom.loading.classList.add("is-hidden");
  } catch (error) {
    console.error(error);
    dom.loading.innerHTML = `
      <span class="loading-mark" aria-hidden="true">WSL</span>
      <p>数据载入失败</p>
      <span class="error-message">请使用本地 HTTP 服务打开项目，而不是直接双击 HTML。${String(
        error.message,
      )}</span>
    `;
  } finally {
    document.body.classList.remove("is-loading");
  }
}

boot();
