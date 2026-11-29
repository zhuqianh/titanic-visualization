import {
  formatNumber,
  formatPercent,
} from "./charts.js";
import {
  FIELD,
  filterPassengers,
  survivalRate,
  validateDashboardPayload,
} from "./data-contract.js";
import {
  renderAgeChart,
  renderClassSexChart,
  renderDeckChart,
  renderDeckLegend,
  renderFareChart,
  renderFamilyChart,
  renderKpis,
  renderMobilityBars,
  renderPortPanel,
  renderRiskList,
  renderScoreSummary,
  renderSummaryTable,
} from "./charts.js";
import { DECK_ZONES } from "./deck-config.js";
import { TitanicShip } from "./ship-model.js";
import { VoyageMap } from "./voyage-map.js";

const DATA_URL = "./data/processed/dashboard_data.json";

const dom = {
  loading: document.querySelector("#loadingScreen"),
  kpiGrid: document.querySelector("#kpiGrid"),
  filterCount: document.querySelector("#filterCount"),
  embarkedFilter: document.querySelector("#embarkedFilter"),
  resetFilters: document.querySelector("#resetFilters"),
  classSexChart: document.querySelector("#classSexChart"),
  ageChart: document.querySelector("#ageChart"),
  fareChart: document.querySelector("#fareChart"),
  familyChart: document.querySelector("#familyChart"),
  shipDeckChart: document.querySelector("#shipDeckChart"),
  deckZoneLegend: document.querySelector("#deckZoneLegend"),
  deckReadout: document.querySelector("#deckReadout"),
  deckInsight: document.querySelector("#deckInsight"),
  voyageMap: document.querySelector("#voyageMap"),
  portPanel: document.querySelector("#portPanel"),
  riskList: document.querySelector("#riskList"),
  mobilityBars: document.querySelector("#mobilityBars"),
  scoreSummary: document.querySelector("#scoreSummary"),
  summaryTable: document.querySelector("#summaryTable"),
  classInsight: document.querySelector("#classInsight"),
  fareInsight: document.querySelector("#fareInsight"),
  lifeboatInsight: document.querySelector("#lifeboatInsight"),
  lifeboatRate: document.querySelector("#lifeboatRate"),
  medianAge: document.querySelector("#medianAge"),
  familyAverage: document.querySelector("#familyAverage"),
  shipScene: document.querySelector("#shipScene"),
  shipFallback: document.querySelector("#shipFallback"),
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
let voyageMap = null;
let ship = null;
let spreadIndex = 0;
let selectedDeck = null;
let hoveredDeck = null;
let currentDeckData = [];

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
    return;
  }
  dom.deckReadout.innerHTML = `
    <span>${activeDeck.label}${hoveredDeck ? " · 悬停" : ""}</span>
    <strong>${formatPercent(activeDeck.rate, 2)}</strong>
    <small>${formatNumber(activeDeck.count)} 人</small>
  `;
}

function applyDeckState() {
  renderDeckChart(dom.shipDeckChart, currentDeckData, selectedDeck);
  renderDeckLegend(dom.deckZoneLegend, currentDeckData, selectedDeck);
  if (dom.shipScene) {
    dom.shipScene.dataset.selectedDeck = selectedDeck || "";
  }
  ship?.setDeckData(currentDeckData, selectedDeck);
  updateDeckReadout();
  refreshIcons();
}

function selectDeck(deckCode) {
  if (!currentDeckData.some((item) => item.code === deckCode)) return;
  selectedDeck = deckCode;
  hoveredDeck = null;
  applyDeckState();
}

function updateDeckView(rows) {
  currentDeckData = buildDeckData(rows, dictionaries);
  if (!currentDeckData.length) {
    selectedDeck = null;
    applyDeckState();
    if (dom.deckInsight) dom.deckInsight.textContent = "当前筛选下暂无甲板样本。";
    return;
  }
  if (!currentDeckData.some((item) => item.code === selectedDeck)) {
    selectedDeck = [...currentDeckData].sort((a, b) => b.rate - a.rate)[0]
      .code;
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
  renderClassSexChart(dom.classSexChart, rows, dictionaries);
  renderAgeChart(dom.ageChart, rows);
  renderFareChart(dom.fareChart, rows);
  renderFamilyChart(dom.familyChart, rows);
  updateDeckView(rows);
  renderRiskList(dom.riskList, rows);
  renderMobilityBars(dom.mobilityBars, rows, dictionaries);
  renderScoreSummary(dom.scoreSummary, rows);
  renderSummaryTable(dom.summaryTable, rows, dictionaries);
  renderPortPanel(dom.portPanel, allRows, dictionaries, filters.embarked);
  voyageMap?.update(allRows, dictionaries, filters.embarked);

  const validAges = rows
    .map((row) => row[FIELD.age])
    .filter((value) => Number.isFinite(value) && value >= 0);
  const ageMedian = median(validAges);
  updateTextField(
    dom.medianAge,
    ageMedian === null ? "—" : `${ageMedian.toFixed(1)} 岁`,
  );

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

  let wheelAmount = 0;
  let wheelLockedUntil = 0;
  dom.spreadTrack.addEventListener(
    "wheel",
    (event) => {
      if (
        !window.matchMedia("(min-width: 901px)").matches ||
        Math.abs(event.deltaX) >= Math.abs(event.deltaY)
      ) {
        return;
      }
      const content = event.target
        .closest(".spread")
        ?.querySelector(".spread-content");
      const table = event.target.closest(".ledger-table-wrap");
      if (
        (content && content.scrollHeight > content.clientHeight + 2) ||
        (table && table.scrollHeight > table.clientHeight + 2)
      ) {
        return;
      }
      event.preventDefault();
      wheelAmount += event.deltaY + event.deltaX;
      const now = performance.now();
      if (Math.abs(wheelAmount) < 28 || now < wheelLockedUntil) return;
      const direction = Math.sign(wheelAmount);
      wheelAmount = 0;
      wheelLockedUntil = now + 720;
      setSpread(spreadIndex + direction, "auto");
    },
    { passive: false },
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
    }
  });

  window.addEventListener("resize", () => {
    setSpread(spreadIndex, "auto");
  });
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
  }
}

function initNavigation() {
  const links = [...document.querySelectorAll(".nav-links a")];
  const sections = links
    .map((link) => document.querySelector(link.getAttribute("href")))
    .filter(Boolean);
  if (!sections.length) return;
  const observer = new IntersectionObserver(
    (entries) => {
      const active = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (!active) return;
      links.forEach((link) => {
        link.classList.toggle(
          "is-current",
          link.getAttribute("href") === `#${active.target.id}`,
        );
      });
    },
    { rootMargin: "-25% 0px -60% 0px", threshold: [0.05, 0.25, 0.5] },
  );
  sections.forEach((section) => observer.observe(section));
}

async function boot() {
  document.body.classList.add("is-loading");
  try {
    const response = await fetch(DATA_URL);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const payload = validateDashboardPayload(await response.json());
    allRows = payload.rows;
    dictionaries = payload.dictionaries;
    voyageMap = new VoyageMap(dom.voyageMap, setPortFilter);
    voyageMap.bindEvents(dom.voyageMap);
    bindFilters();
    bindTooltips();
    bindShipControls();
    bindDeckInteractions();
    bindHorizontalReader();
    initShip();
    initNavigation();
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
