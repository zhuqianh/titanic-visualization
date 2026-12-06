const FIELD = {
  survived: 0,
  pclass: 1,
  sex: 2,
  age: 3,
  ageBand: 4,
  fare: 5,
  fareBand: 6,
  embarked: 7,
  familySize: 8,
  alone: 9,
  deck: 10,
  shipSection: 11,
  cabinType: 12,
};

const SVG_NS = "http://www.w3.org/2000/svg";

function cssColor(name, fallback) {
  const value = getComputedStyle(document.documentElement)
    .getPropertyValue(name)
    .trim();
  return value || fallback;
}

const COLORS = {
  ink: cssColor("--data-text", "#172027"),
  soft: cssColor("--data-muted", "#5b5d5a"),
  faint: cssColor("--data-grid", "rgba(23,32,39,0.1)"),
  paper: cssColor("--data-plate-bg", "#fffefa"),
  female: cssColor("--data-sex-female", "#ef73bd"),
  male: cssColor("--data-sex-male", "#4f9ae8"),
  survived: cssColor("--data-survived", "#a66bdc"),
  died: cssColor("--data-died", "#ff9659"),
  class1: cssColor("--data-class-1", "#ff4b2b"),
  class2: cssColor("--data-class-2", "#9a9286"),
  class3: cssColor("--data-class-3", "#172027"),
  violet: cssColor("--data-survived", "#a66bdc"),
  violetLight: cssColor("--data-class-1", "#ff4b2b"),
  pink: cssColor("--data-sex-female", "#ef73bd"),
  pinkDeep: cssColor("--data-sex-female", "#ef73bd"),
  peach: cssColor("--data-died", "#ff9659"),
  mint: cssColor("--data-class-2", "#9a9286"),
  mintDeep: cssColor("--data-muted", "#5b5d5a"),
  sky: cssColor("--data-sex-male", "#4f9ae8"),
  skyDeep: cssColor("--data-sex-male", "#4f9ae8"),
  plum: cssColor("--data-text", "#172027"),
  gray: "#c5c3c9",
};

const CLASS_LABELS = { 1: "1st", 2: "2nd", 3: "3rd" };
const SEX_LABELS = ["Female", "Male"];
const DECK_ORDER = ["A", "B", "C", "D", "E", "F", "G"];
const DECK_COLORS = [
  cssColor("--data-deck-a", "#c094e4"),
  cssColor("--data-deck-b", "#f3a3d2"),
  cssColor("--data-deck-c", "#ffb760"),
  cssColor("--data-deck-d", "#74cdb2"),
  cssColor("--data-deck-e", "#78aee0"),
  cssColor("--data-deck-f", "#8768aa"),
  cssColor("--data-deck-g", "#55b98c"),
];

const FIELD_ROLES = {
  Survived: "outcome",
  Pclass: "core",
  Sex: "core",
  Age: "core",
  AgeBand: "core",
  Fare: "core",
  FareBand: "core",
  Embarked: "core",
  FamilySize: "core",
  IsAlone: "core",
  ShipDeck: "core",
  ShipSection: "core",
  CabinType: "core",
  LifeboatAssigned: "outcome",
  DistanceToLifeboat: "scenario",
  EmergencyPriority: "scenario",
  MobilityStatus: "scenario",
  EmergencyAlarmHeard: "scenario",
  LifeJacketAvailable: "scenario",
  EvacuationCompleted: "outcome",
  RescueTime: "outcome",
  SurvivalProbabilityScore: "outcome",
  SocialClass: "core",
  WealthCategory: "core",
  Nationality: "core",
  CountryOfOrigin: "core",
  TravelPurpose: "scenario",
  BookingChannel: "scenario",
  EmergencyResponseBehavior: "scenario",
  StressResponse: "scenario",
  DecisionTimeSeconds: "scenario",
  FamilyRelationship: "core",
};

const ROLE_LABELS = {
  core: "Core passenger field",
  scenario: "Scenario context field",
  outcome: "Outcome-linked field",
};

function fieldRole(fieldName) {
  const leakageFields =
    payload?.meta?.leakageFields ||
    window.__TITANIC_LEAKAGE_FIELDS__ ||
    [];
  const contextualFields =
    payload?.meta?.contextualFields ||
    window.__TITANIC_CONTEXTUAL_FIELDS__ ||
    [];
  if (leakageFields.includes(fieldName)) return "outcome";
  if (contextualFields.includes(fieldName)) return "scenario";
  return FIELD_ROLES[fieldName] || "core";
}

const state = {
  treemapFocus: "all",
  treemapSex: null,
  mosaic: null,
  age: null,
  port: null,
  deck: null,
  sankey: null,
  evidence: null,
  density: null,
};

let payload;
let rows;
let overallRate;
let resizeTimer;

const dom = {
  loading: document.querySelector("#loadingState"),
  tooltip: document.querySelector("#chartTooltip"),
  progress: document.querySelector("#progressBar"),
  overallRate: document.querySelector("#overallRate"),
  fieldSvg: document.querySelector("#passengerTreemap"),
  fieldDesc: document.querySelector("#treemapDesc"),
  fieldTitle: document.querySelector("#fieldReadoutTitle"),
  fieldBody: document.querySelector("#fieldReadoutBody"),
  fieldGloss: document.querySelector("#fieldGloss"),
  mosaicSvg: document.querySelector("#mosaicChart"),
  mosaicDesc: document.querySelector("#mosaicDesc"),
  mosaicTitle: document.querySelector("#mosaicReadoutTitle"),
  mosaicBody: document.querySelector("#mosaicReadoutBody"),
  ageSvg: document.querySelector("#ageRidgeChart"),
  ageDesc: document.querySelector("#ageDesc"),
  ageTitle: document.querySelector("#ageReadoutTitle"),
  ageBody: document.querySelector("#ageReadoutBody"),
  familySvg: document.querySelector("#familyStrip"),
  familyDesc: document.querySelector("#familyDesc"),
  portSvg: document.querySelector("#portChart"),
  portDesc: document.querySelector("#portDesc"),
  portTitle: document.querySelector("#portReadoutTitle"),
  portBody: document.querySelector("#portReadoutBody"),
  deckSvg: document.querySelector("#deckHeatmap"),
  deckDesc: document.querySelector("#deckDesc"),
  deckTitle: document.querySelector("#deckReadoutTitle"),
  deckBody: document.querySelector("#deckReadoutBody"),
  sankeySvg: document.querySelector("#sankeyChart"),
  sankeyDesc: document.querySelector("#sankeyDesc"),
  sankeyTitle: document.querySelector("#sankeyReadoutTitle"),
  sankeyBody: document.querySelector("#sankeyReadoutBody"),
  evidenceGrid: document.querySelector("#evidenceGrid"),
  evidenceTitle: document.querySelector("#evidenceReadoutTitle"),
  evidenceBody: document.querySelector("#evidenceReadoutBody"),
};

function svgElement(name, attributes = {}) {
  const node = document.createElementNS(SVG_NS, name);
  Object.entries(attributes).forEach(([key, value]) => {
    if (value !== undefined && value !== null) node.setAttribute(key, value);
  });
  return node;
}

function clearSvg(svg) {
  while (svg.firstElementChild) svg.firstElementChild.remove();
}

function measure(container, fallback = 900) {
  return Math.max(280, Math.floor(container?.clientWidth || fallback));
}

function setSvgSize(svg, width, height) {
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  svg.setAttribute("width", String(width));
  svg.setAttribute("height", String(height));
}

function formatNumber(value) {
  return new Intl.NumberFormat("en-US").format(Math.round(value));
}

function formatPercent(value, digits = 1) {
  return Number.isFinite(value) ? `${value.toFixed(digits)}%` : "—";
}

function survivalRate(group) {
  if (!group.length) return 0;
  return (
    (group.reduce((total, row) => total + (row[FIELD.survived] === 1 ? 1 : 0), 0) /
      group.length) *
    100
  );
}

function filterRows(group, field, value) {
  return group.filter((row) => row[field] === value);
}

function classLabel(value) {
  return CLASS_LABELS[value] || String(value);
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function mixHex(from, to, amount) {
  const start = from.replace("#", "");
  const end = to.replace("#", "");
  const channel = (offset) => {
    const a = Number.parseInt(start.slice(offset, offset + 2), 16);
    const b = Number.parseInt(end.slice(offset, offset + 2), 16);
    return Math.round(a + (b - a) * clamp(amount, 0, 1))
      .toString(16)
      .padStart(2, "0");
  };
  return `#${channel(0)}${channel(2)}${channel(4)}`;
}

function smoothPath(points) {
  if (!points.length) return "";
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let path = `M ${points[0].x} ${points[0].y}`;
  for (let index = 0; index < points.length - 1; index += 1) {
    const p0 = points[Math.max(0, index - 1)];
    const p1 = points[index];
    const p2 = points[index + 1];
    const p3 = points[Math.min(points.length - 1, index + 2)];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    path += ` C ${cp1x} ${cp1y} ${cp2x} ${cp2y} ${p2.x} ${p2.y}`;
  }
  return path;
}

function arcPath(cx, cy, radius, startAngle, endAngle) {
  const start = {
    x: cx + Math.cos(startAngle) * radius,
    y: cy + Math.sin(startAngle) * radius,
  };
  const end = {
    x: cx + Math.cos(endAngle) * radius,
    y: cy + Math.sin(endAngle) * radius,
  };
  const largeArc = endAngle - startAngle > Math.PI ? 1 : 0;
  return `M ${start.x} ${start.y} A ${radius} ${radius} 0 ${largeArc} 1 ${end.x} ${end.y}`;
}

function addText(parent, text, attributes = {}) {
  const node = svgElement("text", attributes);
  node.textContent = text;
  parent.appendChild(node);
  return node;
}

function addLine(parent, attributes = {}) {
  const node = svgElement("line", attributes);
  parent.appendChild(node);
  return node;
}

function focusRing(parent, attributes = {}) {
  parent.appendChild(
    svgElement("rect", {
      ...attributes,
      fill: "none",
      stroke: "transparent",
      "stroke-width": 2,
      class: "focus-ring",
      "pointer-events": "none",
    }),
  );
}

function bindTooltip() {
  const show = (target, event) => {
    const text = target?.dataset?.tooltip;
    if (!text) return;
    dom.tooltip.textContent = text;
    dom.tooltip.hidden = false;
    const point =
      event?.clientX !== undefined
        ? { x: event.clientX, y: event.clientY }
        : (() => {
            const rect = target.getBoundingClientRect();
            return { x: rect.left + rect.width / 2, y: rect.bottom };
          })();
    const maxX = window.innerWidth - dom.tooltip.offsetWidth - 12;
    const maxY = window.innerHeight - dom.tooltip.offsetHeight - 12;
    dom.tooltip.style.left = `${clamp(point.x, 6, maxX)}px`;
    dom.tooltip.style.top = `${clamp(point.y, 6, maxY)}px`;
  };

  document.addEventListener("pointerover", (event) => {
    const target = event.target.closest?.("[data-tooltip]");
    if (target) show(target, event);
  });
  document.addEventListener("pointermove", (event) => {
    if (!dom.tooltip.hidden) {
      const maxX = window.innerWidth - dom.tooltip.offsetWidth - 12;
      const maxY = window.innerHeight - dom.tooltip.offsetHeight - 12;
      dom.tooltip.style.left = `${clamp(event.clientX, 6, maxX)}px`;
      dom.tooltip.style.top = `${clamp(event.clientY, 6, maxY)}px`;
    }
  });
  document.addEventListener("pointerout", (event) => {
    const target = event.target.closest?.("[data-tooltip]");
    if (target) dom.tooltip.hidden = true;
  });
  document.addEventListener("focusin", (event) => {
    const target = event.target.closest?.("[data-tooltip]");
    if (target) show(target);
  });
  document.addEventListener("focusout", (event) => {
    const target = event.target.closest?.("[data-tooltip]");
    if (target) dom.tooltip.hidden = true;
  });
}

function bindActivation(selector, callback) {
  document.addEventListener("click", (event) => {
    const target = event.target.closest?.(selector);
    if (target) callback(target, false);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    const target = event.target.closest?.(selector);
    if (!target) return;
    event.preventDefault();
    callback(target, true);
  });
}

function treemapLayout(items, rect) {
  if (!items.length) return [];
  if (items.length === 1) return [{ ...rect, item: items[0] }];
  const total = items.reduce((sum, item) => sum + item.value, 0);
  let bestIndex = 1;
  let bestDistance = Number.POSITIVE_INFINITY;
  let accumulated = 0;
  for (let index = 1; index < items.length; index += 1) {
    accumulated += items[index - 1].value;
    const distance = Math.abs(accumulated - total / 2);
    if (distance < bestDistance) {
      bestDistance = distance;
      bestIndex = index;
    }
  }
  const firstItems = items.slice(0, bestIndex);
  const secondItems = items.slice(bestIndex);
  const firstValue = firstItems.reduce((sum, item) => sum + item.value, 0);
  const ratio = firstValue / total;
  const splitVertically = rect.w >= rect.h;
  const firstRect = splitVertically
    ? { x: rect.x, y: rect.y, w: rect.w * ratio, h: rect.h }
    : { x: rect.x, y: rect.y, w: rect.w, h: rect.h * ratio };
  const secondRect = splitVertically
    ? {
        x: rect.x + rect.w * ratio,
        y: rect.y,
        w: rect.w * (1 - ratio),
        h: rect.h,
      }
    : {
        x: rect.x,
        y: rect.y + rect.h * ratio,
        w: rect.w,
        h: rect.h * (1 - ratio),
      };
  return [
    ...treemapLayout(firstItems, firstRect),
    ...treemapLayout(secondItems, secondRect),
  ];
}

function treemapClassItems() {
  return [1, 2, 3].map((pclass) => {
    const group = filterRows(rows, FIELD.pclass, pclass);
    return { pclass, label: classLabel(pclass), group, value: group.length };
  });
}

function treemapSexItems(pclass, rect) {
  const classRows = filterRows(rows, FIELD.pclass, pclass);
  return treemapLayout(
    [0, 1]
      .map((sex) => {
        const group = filterRows(classRows, FIELD.sex, sex);
        return {
          pclass,
          sex,
          label: SEX_LABELS[sex],
          group,
          value: group.length,
        };
      })
      .filter((item) => item.group.length),
    rect,
  );
}

function treemapTextLabel(rect, compact) {
  return compact || rect.w < 122 || rect.h < 78;
}

function drawTreemapSexBlock(svg, entry, compact) {
  const key = `${entry.item.pclass}-${entry.item.sex}`;
  const selected = state.treemapSex === key;
  const dimmed = Boolean(state.treemapSex) && !selected;
  const color = entry.item.sex === 0 ? COLORS.pink : COLORS.sky;
  const classGroup = filterRows(rows, FIELD.pclass, entry.item.pclass);
  const share = (entry.item.group.length / classGroup.length) * 100;
  const group = svgElement("g", {
    role: "button",
    tabindex: "0",
    "aria-pressed": String(selected),
    "aria-label": `${classLabel(entry.item.pclass)} class ${entry.item.label}，${formatNumber(entry.item.group.length)} people，${formatPercent(share)} of this class`,
    "data-treemap-sex": key,
    "data-tooltip": `${classLabel(entry.item.pclass)} · ${entry.item.label} · N ${formatNumber(entry.item.group.length)} · ${formatPercent(share)} of class`,
  });
  const inset = compact ? 1 : 2;
  group.appendChild(
    svgElement("rect", {
      x: entry.x + inset,
      y: entry.y + inset,
      width: Math.max(0, entry.w - inset * 2),
      height: Math.max(0, entry.h - inset * 2),
      rx: 2,
      fill: dimmed ? COLORS.gray : mixHex(COLORS.paper, color, selected ? 0.5 : 0.34),
      class: "data-plate-in",
    }),
  );
  focusRing(group, {
    x: entry.x + inset + 1,
    y: entry.y + inset + 1,
    width: Math.max(0, entry.w - inset * 2 - 2),
    height: Math.max(0, entry.h - inset * 2 - 2),
    rx: 2,
  });
  const shortLabel = treemapTextLabel(entry, compact);
  const padding = shortLabel ? 8 : 12;
  addText(group, shortLabel ? entry.item.label[0] : entry.item.label, {
    x: entry.x + padding,
    y: entry.y + (shortLabel ? 18 : 24),
    fill: dimmed ? COLORS.soft : COLORS.ink,
    "font-size": shortLabel ? 10 : 13,
    "font-weight": 500,
  });
  addText(group, formatNumber(entry.item.group.length), {
    x: entry.x + padding,
    y: entry.y + (shortLabel ? 34 : 45),
    fill: dimmed ? COLORS.soft : COLORS.ink,
    "font-size": shortLabel ? 9 : 11,
    class: "mono",
  });
  if (entry.h > 72 && entry.w > (compact ? 110 : 132)) {
    addText(group, `${formatPercent(share)} of class`, {
      x: entry.x + padding,
      y: entry.y + (shortLabel ? 48 : 61),
      fill: dimmed ? COLORS.soft : COLORS.soft,
      "font-size": 8,
      class: "mono",
    });
  }
  svg.appendChild(group);
}

function drawTreemapClass(svg, entry, compact) {
  const inset = compact ? 2 : 3;
  const rect = {
    x: entry.x + inset,
    y: entry.y + inset,
    w: Math.max(0, entry.w - inset * 2),
    h: Math.max(0, entry.h - inset * 2),
  };
  svg.appendChild(
    svgElement("rect", {
      x: rect.x,
      y: rect.y,
      width: rect.w,
      height: rect.h,
      fill: "rgba(255,255,255,0.8)",
      stroke: COLORS.faint,
      "stroke-width": 1,
      class: "data-plate-in",
    }),
  );
  const headerHeight = clamp(rect.h * 0.18, 30, compact ? 42 : 48);
  const header = svgElement("g", {
    role: "button",
    tabindex: "0",
    "aria-label": `${entry.item.label} class，${formatNumber(entry.item.group.length)} people。打开该层级`,
    "data-treemap-class": String(entry.item.pclass),
    "data-tooltip": `${entry.item.label} class · N ${formatNumber(entry.item.group.length)} · ${formatPercent((entry.item.group.length / rows.length) * 100)} of all`,
  });
  header.appendChild(
    svgElement("rect", {
      x: rect.x,
      y: rect.y,
      width: rect.w,
      height: headerHeight,
      fill: COLORS.paper,
    }),
  );
  addText(header, entry.item.label, {
    x: rect.x + 10,
    y: rect.y + (compact ? 18 : 20),
    fill: COLORS.ink,
    "font-size": compact ? 11 : 13,
    "font-weight": 500,
  });
  if (rect.w > 112) {
    addText(
      header,
      `${formatNumber(entry.item.group.length)} · ${formatPercent((entry.item.group.length / rows.length) * 100)}`,
      {
        x: rect.x + rect.w - 10,
        y: rect.y + (compact ? 18 : 20),
        "text-anchor": "end",
        fill: COLORS.soft,
        "font-size": 8,
        class: "mono",
      },
    );
  }
  focusRing(header, {
    x: rect.x + 1,
    y: rect.y + 1,
    width: Math.max(0, rect.w - 2),
    height: Math.max(0, headerHeight - 2),
  });
  svg.appendChild(header);

  const contentRect = {
    x: rect.x,
    y: rect.y + headerHeight,
    w: rect.w,
    h: Math.max(0, rect.h - headerHeight),
  };
  treemapSexItems(entry.item.pclass, contentRect).forEach((sexEntry) => {
    drawTreemapSexBlock(svg, sexEntry, compact);
  });
}

function renderTreemap() {
  const svg = dom.fieldSvg;
  const frame = svg.parentElement;
  const width = measure(frame);
  const height = Math.max(390, Math.floor(frame.getBoundingClientRect().height));
  const compact = width < 620;
  clearSvg(svg);
  setSvgSize(svg, width, height);

  const chartRect = {
    x: compact ? 5 : 8,
    y: compact ? 5 : 8,
    w: width - (compact ? 10 : 16),
    h: height - (compact ? 10 : 16),
  };
  const classItems = treemapClassItems();

  if (state.treemapFocus === "all") {
    treemapLayout(classItems, chartRect).forEach((entry) => {
      drawTreemapClass(svg, entry, compact);
    });
    dom.fieldTitle.textContent = "All passengers";
    dom.fieldBody.textContent = `${formatNumber(rows.length)} people · 3 classes · 2 sexes`;
    dom.fieldGloss.textContent =
      "点击任一舱等标题进入层级；矩形面积始终表示人数。第一章暂不编码生还结果。";
    dom.fieldDesc.textContent = `层级树图按舱等和性别展示 ${formatNumber(
      rows.length,
    )} 名乘客。矩形面积表示人数，粉色表示女性，蓝色表示男性。`;
  } else {
    const pclass = Number(state.treemapFocus);
    const classRows = filterRows(rows, FIELD.pclass, pclass);
    addText(svg, "All passengers", {
      x: chartRect.x + 10,
      y: chartRect.y + 18,
      fill: COLORS.soft,
      "font-size": 9,
      class: "mono",
    });
    addText(svg, "/", {
      x: chartRect.x + 94,
      y: chartRect.y + 18,
      fill: COLORS.faint,
      "font-size": 9,
      class: "mono",
    });
    addText(svg, `${classLabel(pclass)} class`, {
      x: chartRect.x + 106,
      y: chartRect.y + 18,
      fill: COLORS.ink,
      "font-size": compact ? 11 : 13,
      "font-weight": 500,
    });
    const contentRect = {
      x: chartRect.x,
      y: chartRect.y + 36,
      w: chartRect.w,
      h: chartRect.h - 36,
    };
    treemapSexItems(pclass, contentRect).forEach((entry) => {
      drawTreemapSexBlock(svg, entry, compact);
    });
    const female = filterRows(classRows, FIELD.sex, 0).length;
    const male = filterRows(classRows, FIELD.sex, 1).length;
    dom.fieldTitle.textContent = `${classLabel(pclass)} class`;
    dom.fieldBody.textContent = `${formatNumber(classRows.length)} people · ${formatPercent((classRows.length / rows.length) * 100)} of all · ${formatNumber(female)} F / ${formatNumber(male)} M`;
    dom.fieldGloss.textContent =
      "当前层级只按性别拆分该舱等。面积仍表示人数；再次选择已选中的性别可取消高亮。";
    dom.fieldDesc.textContent = `${classLabel(pclass)} 舱等内部的性别树图。女性 ${formatNumber(female)} 人，男性 ${formatNumber(male)} 人。`;
  }

  if (state.treemapSex) {
    const [pclass, sex] = state.treemapSex.split("-").map(Number);
    const classRows = filterRows(rows, FIELD.pclass, pclass);
    const sexRows = filterRows(classRows, FIELD.sex, sex);
    dom.fieldTitle.textContent = `${classLabel(pclass)} · ${SEX_LABELS[sex]}`;
    dom.fieldBody.textContent = `${formatNumber(sexRows.length)} people · ${formatPercent((sexRows.length / rows.length) * 100)} of all · ${formatPercent((sexRows.length / classRows.length) * 100)} of class`;
  }
}

function renderMosaic() {
  const svg = dom.mosaicSvg;
  const frame = svg.parentElement;
  const width = measure(frame);
  const compact = width < 620;
  const height = compact ? 470 : 520;
  const margin = { top: 66, right: 18, bottom: 72, left: 18 };
  const plotHeight = height - margin.top - margin.bottom;
  const innerWidth = width - margin.left - margin.right;
  const classGap = compact ? 4 : 8;
  const sexGap = 2;
  clearSvg(svg);
  setSvgSize(svg, width, height);

  const classes = [1, 2, 3].map((pclass) => ({
    pclass,
    rows: filterRows(rows, FIELD.pclass, pclass),
  }));
  const availableWidth = innerWidth - classGap * 2;
  let x = margin.left;

  classes.forEach((entry) => {
    const classWidth = (entry.rows.length / rows.length) * availableWidth;
    const femaleRows = filterRows(entry.rows, FIELD.sex, 0);
    const maleRows = filterRows(entry.rows, FIELD.sex, 1);
    const splitWidth = classWidth - sexGap;
    const femaleWidth = splitWidth * (femaleRows.length / entry.rows.length);
    const maleWidth = splitWidth - femaleWidth;

    addText(svg, classLabel(entry.pclass), {
      x: x + classWidth / 2,
      y: 24,
      "text-anchor": "middle",
      fill: COLORS.ink,
      "font-size": compact ? 13 : 16,
      "font-weight": 500,
    });
    addText(svg, `${formatNumber(entry.rows.length)} people`, {
      x: x + classWidth / 2,
      y: 42,
      "text-anchor": "middle",
      fill: COLORS.soft,
      "font-size": compact ? 8 : 9,
      class: "mono",
    });

    [
      { key: "female", label: "F", group: femaleRows, x, width: femaleWidth },
      {
        key: "male",
        label: "M",
        group: maleRows,
        x: x + femaleWidth + sexGap,
        width: maleWidth,
      },
    ].forEach((segment) => {
      if (!segment.group.length || segment.width <= 0) return;
      const key = `${entry.pclass}-${segment.key}`;
      const selected = state.mosaic === key;
      const dimmed = Boolean(state.mosaic) && !selected;
      const rate = survivalRate(segment.group);
      const survivedHeight = (rate / 100) * plotHeight;
      const diedHeight = plotHeight - survivedHeight;
      const group = svgElement("g", {
        role: "button",
        tabindex: "0",
        "aria-pressed": String(selected),
        "aria-label": `${classLabel(entry.pclass)} class ${segment.key}，${formatNumber(segment.group.length)} 人，生还率 ${formatPercent(rate)}`,
        "data-mosaic-key": key,
        "data-tooltip": `${classLabel(entry.pclass)} · ${segment.key} · ${formatNumber(segment.group.length)} people · ${formatPercent(rate)} survived`,
      });
      group.appendChild(
        svgElement("rect", {
          x: segment.x,
          y: margin.top,
          width: segment.width,
          height: Math.max(0, diedHeight),
          fill: dimmed ? COLORS.gray : COLORS.peach,
        }),
      );
      group.appendChild(
        svgElement("rect", {
          x: segment.x,
          y: margin.top + diedHeight,
          width: segment.width,
          height: Math.max(0, survivedHeight),
          fill: dimmed ? COLORS.gray : COLORS.violet,
        }),
      );
      focusRing(group, {
        x: segment.x + 1,
        y: margin.top + 1,
        width: Math.max(0, segment.width - 2),
        height: plotHeight - 2,
      });
      svg.appendChild(group);

      if (segment.width > 22) {
        addText(svg, segment.label, {
          x: segment.x + segment.width / 2,
          y: margin.top + diedHeight + survivedHeight - 10,
          "text-anchor": "middle",
          fill: COLORS.paper,
          "font-size": compact ? 8 : 9,
          class: "mono",
        });
      }
    });

    addText(svg, `${formatPercent(survivalRate(entry.rows))}`, {
      x: x + classWidth / 2,
      y: height - 32,
      "text-anchor": "middle",
      fill: COLORS.ink,
      "font-size": compact ? 11 : 13,
      "font-weight": 500,
      class: "mono",
    });
    addText(svg, `N ${formatNumber(entry.rows.length)}`, {
      x: x + classWidth / 2,
      y: height - 16,
      "text-anchor": "middle",
      fill: COLORS.soft,
      "font-size": compact ? 8 : 9,
      class: "mono",
    });
    x += classWidth + classGap;
  });

  const baselineY = margin.top + plotHeight * (1 - overallRate / 100);
  addLine(svg, {
    x1: margin.left,
    x2: width - margin.right,
    y1: baselineY,
    y2: baselineY,
    stroke: COLORS.ink,
    "stroke-width": 1,
    "stroke-dasharray": "4 5",
    opacity: 0.7,
  });
  addText(svg, `Overall ${formatPercent(overallRate)}`, {
    x: width - margin.right,
    y: baselineY - 8,
    "text-anchor": "end",
    fill: COLORS.soft,
    "font-size": 8,
    class: "mono",
  });

  const selected = state.mosaic
    ? rows.filter((row) => {
        const [pclass, sex] = state.mosaic.split("-");
        return (
          row[FIELD.pclass] === Number(pclass) &&
          row[FIELD.sex] === (sex === "female" ? 0 : 1)
        );
      })
    : rows;
  dom.mosaicTitle.textContent = state.mosaic
    ? `${classLabel(Number(state.mosaic.split("-")[0]))} · ${state.mosaic.split("-")[1]}`
    : "All passengers";
  dom.mosaicBody.textContent = `${formatNumber(selected.length)} people · ${formatPercent(survivalRate(selected))} survived`;
  dom.mosaicDesc.textContent =
    "横向宽度表示乘客人数，不同颜色分辨女性与男性；纵向面积表示生还与未生还人数。";
}

function makeAgeGroups() {
  return [0, 1].flatMap((sex) =>
    [1, 0].map((outcome) => ({
      key: `${sex}-${outcome}`,
      sex,
      outcome,
      rows: rows.filter(
        (row) =>
          row[FIELD.sex] === sex &&
          row[FIELD.survived] === outcome &&
          Number.isFinite(row[FIELD.age]) &&
          row[FIELD.age] >= 0,
      ),
    })),
  );
}

function renderAgeRidge() {
  const svg = dom.ageSvg;
  const width = measure(svg.parentElement);
  const compact = width < 620;
  const height = compact ? 520 : 480;
  const margin = {
    top: 34,
    right: 18,
    bottom: 44,
    left: compact ? 92 : 132,
  };
  const innerWidth = width - margin.left - margin.right;
  const innerHeight = height - margin.top - margin.bottom;
  const groups = makeAgeGroups();
  const rowHeight = innerHeight / groups.length;
  const maxAge = 90;
  const binSize = 5;
  const binCount = Math.ceil(maxAge / binSize);
  const xScale = (age) => margin.left + (age / maxAge) * innerWidth;
  clearSvg(svg);
  setSvgSize(svg, width, height);

  groups.forEach((group, index) => {
    const baseY = margin.top + rowHeight * (index + 0.9);
    const bins = Array.from({ length: binCount }, () => 0);
    group.rows.forEach((row) => {
      const age = clamp(row[FIELD.age], 0, maxAge - 0.01);
      bins[Math.floor(age / binSize)] += 1;
    });
    const maxBin = Math.max(1, ...bins);
    const points = bins.map((value, binIndex) => ({
      x: xScale(binIndex * binSize + binSize / 2),
      y: baseY - (value / maxBin) * rowHeight * 0.7,
    }));
    const line = smoothPath(points);
    const fillPath = `${line} L ${points.at(-1).x} ${baseY} L ${points[0].x} ${baseY} Z`;
    const selected = state.age === group.key;
    const dimmed = Boolean(state.age) && !selected;
    const color = group.outcome === 1 ? COLORS.violet : COLORS.peach;
    const node = svgElement("g", {
      role: "button",
      tabindex: "0",
      "aria-pressed": String(selected),
      "aria-label": `${SEX_LABELS[group.sex]} ${group.outcome === 1 ? "survived" : "not survived"} age distribution，${formatNumber(group.rows.length)} people`,
      "data-age-key": group.key,
      "data-tooltip": `${SEX_LABELS[group.sex]} · ${group.outcome === 1 ? "Survived" : "Not survived"} · N ${formatNumber(group.rows.length)} · ${formatPercent(survivalRate(group.rows))}`,
      opacity: dimmed ? 0.28 : 1,
    });
    node.appendChild(
      svgElement("path", {
        d: fillPath,
        fill: mixHex(COLORS.paper, color, dimmed ? 0.1 : 0.38),
        stroke: "none",
      }),
    );
    node.appendChild(
      svgElement("path", {
        d: line,
        fill: "none",
        stroke: dimmed ? COLORS.gray : color,
        "stroke-width": selected ? 2.4 : 1.5,
        pathLength: "1",
        class: "data-path-draw",
      }),
    );
    node.appendChild(
      svgElement("line", {
        x1: margin.left,
        x2: width - margin.right,
        y1: baseY,
        y2: baseY,
        stroke: COLORS.faint,
        "stroke-width": 1,
      }),
    );
    focusRing(node, {
      x: margin.left,
      y: baseY - rowHeight + 2,
      width: innerWidth,
      height: rowHeight - 4,
      rx: 3,
    });
    svg.appendChild(node);

    addText(svg, SEX_LABELS[group.sex], {
      x: 0,
      y: baseY - (compact ? 22 : 26),
      fill: COLORS.ink,
      "font-size": compact ? 10 : 11,
      "font-weight": 500,
    });
    addText(svg, group.outcome === 1 ? "survived" : "not survived", {
      x: 0,
      y: baseY - (compact ? 9 : 12),
      fill: color,
      "font-size": compact ? 8 : 9,
      class: "mono",
    });
    addText(svg, `N ${formatNumber(group.rows.length)}`, {
      x: 0,
      y: baseY + 7,
      fill: COLORS.soft,
      "font-size": 8,
      class: "mono",
    });
  });

  const ticks = compact ? [0, 30, 60, 90] : [0, 15, 30, 45, 60, 75, 90];
  ticks.forEach((age) => {
    addLine(svg, {
      x1: xScale(age),
      x2: xScale(age),
      y1: margin.top,
      y2: height - margin.bottom,
      stroke: COLORS.faint,
      "stroke-width": 1,
      opacity: age === 0 ? 0.7 : 0.35,
    });
    addText(svg, String(age), {
      x: xScale(age),
      y: height - 18,
      "text-anchor": "middle",
      fill: COLORS.soft,
      "font-size": 8,
      class: "mono",
    });
  });
  addText(svg, "AGE", {
    x: width - margin.right,
    y: height - 4,
    "text-anchor": "end",
    fill: COLORS.soft,
    "font-size": 8,
    class: "mono",
  });
  const missing = rows.filter(
    (row) => !Number.isFinite(row[FIELD.age]) || row[FIELD.age] < 0,
  ).length;
  addText(svg, `${formatNumber(missing)} ages unknown`, {
    x: width - margin.right,
    y: 16,
    "text-anchor": "end",
    fill: COLORS.soft,
    "font-size": 8,
    class: "mono",
  });

  const selectedGroup = state.age
    ? groups.find((group) => group.key === state.age)
    : null;
  dom.ageTitle.textContent = selectedGroup
    ? `${SEX_LABELS[selectedGroup.sex]} · ${selectedGroup.outcome === 1 ? "survived" : "not survived"}`
    : `${formatNumber(rows.length - missing)} known ages`;
  dom.ageBody.textContent = selectedGroup
    ? `${formatNumber(selectedGroup.rows.length)} people · ${formatPercent(survivalRate(selectedGroup.rows))} survived`
    : `${formatNumber(missing)} missing · ${formatPercent((missing / rows.length) * 100)} of all passengers`;
  dom.ageDesc.textContent =
    "四条年龄密度脊线分别表示女性和男性中生还与未生还乘客的年龄分布。年龄缺失不参与曲线。";
}

function renderFamilyStrip() {
  const svg = dom.familySvg;
  const width = measure(svg.parentElement, 600);
  const height = 140;
  const margin = { top: 22, right: 12, bottom: 30, left: 28 };
  const innerWidth = width - margin.left - margin.right;
  const plotHeight = height - margin.top - margin.bottom;
  const familyValues = Array.from({ length: 11 }, (_, index) => index + 1);
  const stats = familyValues.map((size) => {
    const group = filterRows(rows, FIELD.familySize, size);
    return { size, group, rate: survivalRate(group) };
  });
  const maxCount = Math.max(...stats.map((item) => item.group.length), 1);
  clearSvg(svg);
  setSvgSize(svg, width, height);

  addLine(svg, {
    x1: margin.left,
    x2: width - margin.right,
    y1: margin.top + plotHeight * (1 - overallRate / 100),
    y2: margin.top + plotHeight * (1 - overallRate / 100),
    stroke: COLORS.ink,
    "stroke-dasharray": "3 5",
    opacity: 0.45,
  });

  stats.forEach((item, index) => {
    const x = margin.left + (index / (familyValues.length - 1)) * innerWidth;
    const y = margin.top + plotHeight * (1 - item.rate / 100);
    const radius = 3 + Math.sqrt(item.group.length / maxCount) * 7;
    const color = mixHex(COLORS.peach, COLORS.violet, item.rate / 100);
    const point = svgElement("circle", {
      cx: x,
      cy: y,
      r: radius,
      fill: color,
      opacity: 0.9,
      class: "data-point",
      tabindex: "0",
      "aria-label": `Family size ${item.size}，${formatNumber(item.group.length)} people，${formatPercent(item.rate)} survived`,
      "data-tooltip": `Family size ${item.size} · N ${formatNumber(item.group.length)} · ${formatPercent(item.rate)} survived`,
    });
    svg.appendChild(point);
    addText(svg, String(item.size), {
      x,
      y: height - 12,
      "text-anchor": "middle",
      fill: COLORS.soft,
      "font-size": 8,
      class: "mono",
    });
  });
  addText(svg, "N", {
    x: 4,
    y: margin.top + 5,
    fill: COLORS.soft,
    "font-size": 8,
    class: "mono",
  });
  dom.familyDesc.textContent =
    "家庭规模 1 到 11 的点图。圆点大小表示人数，垂直位置表示生还率。";
}

function getPortStats() {
  const labels = ["Southampton", "Cherbourg", "Queenstown"];
  return labels.map((label, index) => {
    const group = filterRows(rows, FIELD.embarked, index);
    return {
      key: String(index),
      label,
      group,
      rate: survivalRate(group),
      classes: [1, 2, 3].map((pclass) => ({
        pclass,
        rows: filterRows(group, FIELD.pclass, pclass),
      })),
    };
  });
}

function renderPortChart() {
  const svg = dom.portSvg;
  const width = measure(svg.parentElement);
  const compact = width < 620;
  const height = compact ? 640 : 560;
  const mapHeight = compact ? 300 : 330;
  const mapX = (ratio) => ratio * width;
  const mapY = (ratio) => ratio * mapHeight;
  const positions = compact
    ? [
        { x: mapX(0.74), y: mapY(0.38), label: "above" },
        { x: mapX(0.56), y: mapY(0.56), label: "below" },
        { x: mapX(0.36), y: mapY(0.32), label: "above" },
      ]
    : [
        { x: mapX(0.78), y: mapY(0.42), label: "right" },
        { x: mapX(0.69), y: mapY(0.58), label: "below" },
        { x: mapX(0.6), y: mapY(0.32), label: "above" },
      ];
  const portStats = getPortStats();
  clearSvg(svg);
  setSvgSize(svg, width, height);

  const defs = svgElement("defs");
  defs.innerHTML = `
    <pattern id="port-grid" width="42" height="42" patternUnits="userSpaceOnUse">
      <path d="M 42 0 L 0 0 0 42" fill="none" stroke="rgba(34,33,38,0.06)" stroke-width="1"/>
    </pattern>
  `;
  svg.appendChild(defs);
  svg.appendChild(
    svgElement("rect", {
      x: 0,
      y: 0,
      width,
      height: mapHeight,
      fill: "url(#port-grid)",
    }),
  );

  const mapGroup = svgElement("g", {
    transform: `scale(${width / 1000} ${mapHeight / 430})`,
  });
  mapGroup.innerHTML = `
    <path d="M-30 34 C46 47 88 72 89 106 C131 113 152 139 147 168 C172 183 190 206 171 227 C154 244 117 237 96 261 C79 283 91 318 51 338 C23 353 -17 348 -40 331 L-40 -10 Z"
      fill="rgba(120,174,224,0.12)" stroke="rgba(34,33,38,0.14)" stroke-width="1" vector-effect="non-scaling-stroke"/>
    <path d="M1018 -18 L1018 389 C987 367 963 354 946 324 C914 317 891 295 892 268 C864 258 848 235 855 213 C824 198 814 177 822 152 C800 132 815 107 838 104 C841 77 869 56 898 62 C919 39 954 33 972 49 C995 44 1010 27 1018 -18 Z"
      fill="rgba(218,247,238,0.64)" stroke="rgba(34,33,38,0.14)" stroke-width="1" vector-effect="non-scaling-stroke"/>
    <path d="M747 171 C770 160 789 169 793 191 C795 215 775 236 751 230 C727 222 723 184 747 171 Z"
      fill="rgba(218,247,238,0.64)" stroke="rgba(34,33,38,0.14)" stroke-width="1" vector-effect="non-scaling-stroke"/>
    <path d="M660 113 C684 96 709 102 719 122 C725 142 708 160 685 157 C661 154 646 131 660 113 Z"
      fill="rgba(218,247,238,0.64)" stroke="rgba(34,33,38,0.14)" stroke-width="1" vector-effect="non-scaling-stroke"/>
    <path d="M826 153 C800 147 789 159 782 190 C757 177 733 154 704 142 C585 104 438 144 315 208 C280 226 244 240 210 246"
      fill="none" stroke="rgba(140,103,189,0.72)" stroke-width="2" stroke-dasharray="7 6" vector-effect="non-scaling-stroke"/>
    <circle cx="210" cy="246" r="5" fill="#222126"/>
    <circle cx="498" cy="207" r="7" fill="none" stroke="rgba(198,94,155,0.48)" stroke-width="1.5" vector-effect="non-scaling-stroke"/>
    <path d="M-10 312 L78 260 L135 304 L212 286 L274 338 L194 430 L-20 430 Z"
      fill="rgba(116,205,178,0.11)" stroke="rgba(34,33,38,0.08)" stroke-width="1" vector-effect="non-scaling-stroke"/>
  `;
  svg.appendChild(mapGroup);
  addText(svg, "NORTH ATLANTIC", {
    x: width * 0.42,
    y: mapHeight - 26,
    "text-anchor": "middle",
    fill: "rgba(34,33,38,0.26)",
    "font-size": compact ? 8 : 9,
    class: "mono",
  });

  portStats.forEach((port, index) => {
    const selected = state.port === port.key;
    const dimmed = Boolean(state.port) && !selected;
    const position = positions[index];
    const radius = compact
      ? 18 + Math.sqrt(port.group.length / rows.length) * 24
      : 22 + Math.sqrt(port.group.length / rows.length) * 34;
    const outer = svgElement("g", {
      role: "button",
      tabindex: "0",
      "aria-pressed": String(selected),
      "aria-label": `${port.label}，${formatNumber(port.group.length)} people，${formatPercent(port.rate)} survived`,
      "data-port-key": port.key,
      "data-tooltip": `${port.label} · N ${formatNumber(port.group.length)} · ${formatPercent(port.rate)} survived`,
      opacity: dimmed ? 0.3 : 1,
    });
    outer.appendChild(
      svgElement("circle", {
        cx: position.x,
        cy: position.y,
        r: radius,
        fill: selected ? "rgba(192,148,228,0.15)" : COLORS.paper,
        stroke: COLORS.ink,
        "stroke-width": 1,
      }),
    );

    let angle = -Math.PI / 2;
    port.classes.forEach((entry, classIndex) => {
      const share = entry.rows.length / Math.max(port.group.length, 1);
      const next = angle + share * Math.PI * 2;
      outer.appendChild(
        svgElement("path", {
          d: arcPath(position.x, position.y, radius + 7, angle, Math.max(angle + 0.002, next)),
          fill: "none",
          stroke: dimmed
            ? COLORS.gray
            : [COLORS.class1, COLORS.class2, COLORS.class3][classIndex],
          "stroke-width": compact ? 5 : 6,
          "stroke-linecap": "butt",
        }),
      );
      angle = next;
    });

    outer.appendChild(
      svgElement("circle", {
        cx: position.x,
        cy: position.y,
        r: radius - 8,
        fill: "none",
        stroke: COLORS.faint,
        "stroke-width": 2,
      }),
    );
    outer.appendChild(
      svgElement("path", {
        d: arcPath(
          position.x,
          position.y,
          radius - 8,
          -Math.PI / 2,
          -Math.PI / 2 + Math.PI * 2 * (port.rate / 100),
        ),
        fill: "none",
        stroke: dimmed ? COLORS.gray : COLORS.violet,
        "stroke-width": 2.5,
        "stroke-linecap": "round",
      }),
    );
    addText(outer, formatNumber(port.group.length), {
      x: position.x,
      y: position.y + 3,
      "text-anchor": "middle",
      fill: COLORS.ink,
      "font-size": compact ? 8 : 9,
      class: "mono",
    });
    outer.appendChild(
      svgElement("circle", {
        cx: position.x,
        cy: position.y,
        r: radius + 12,
        fill: "none",
        stroke: "transparent",
        "stroke-width": 2,
        class: "focus-ring",
      }),
    );
    svg.appendChild(outer);

    const labelY =
      position.label === "below"
        ? position.y + radius + 24
        : position.label === "above"
          ? position.y - radius - (compact ? 30 : 27)
          : position.y - 2;
    const labelX =
      position.label === "right"
        ? position.x + radius + 13
        : position.x;
    const labelAnchor = position.label === "right" ? "start" : "middle";
    addText(svg, port.label, {
      x: labelX,
      y: labelY,
      "text-anchor": labelAnchor,
      fill: COLORS.ink,
      "font-size": compact ? 10 : 12,
      "font-weight": 500,
    });
    addText(svg, `${formatPercent(port.rate)} survived`, {
      x: labelX,
      y: labelY + (position.label === "right" ? 15 : 14),
      "text-anchor": labelAnchor,
      fill: COLORS.soft,
      "font-size": compact ? 8 : 9,
      class: "mono",
    });
  });

  const rowsTop = mapHeight + 42;
  portStats.forEach((port, index) => {
    const selected = state.port === port.key;
    const dimmed = Boolean(state.port) && !selected;
    const rowHeight = compact ? 78 : 56;
    const y = rowsTop + index * rowHeight;
    const startX = compact ? 16 : 24;
    const rowWidth = width - startX * 2;
    const group = svgElement("g", {
      role: "button",
      tabindex: "0",
      "aria-pressed": String(selected),
      "aria-label": `${port.label} class composition and survival`,
      "data-port-key": port.key,
      "data-tooltip": `${port.label} · ${formatNumber(port.group.length)} people · ${formatPercent(port.rate)} survived`,
      opacity: dimmed ? 0.3 : 1,
    });
    addText(group, port.label, {
      x: startX,
      y: y,
      fill: COLORS.ink,
      "font-size": compact ? 11 : 12,
      "font-weight": 500,
    });
    addText(group, `${formatNumber(port.group.length)} · ${formatPercent(port.rate)}`, {
      x: startX + 116,
      y: y,
      fill: COLORS.soft,
      "font-size": 9,
      class: "mono",
    });
    let barX = startX;
    const barY = y + 12;
    const barWidth = rowWidth;
    port.classes.forEach((entry, classIndex) => {
      const segmentWidth = (entry.rows.length / port.group.length) * barWidth;
      group.appendChild(
        svgElement("rect", {
          x: barX,
          y: barY,
          width: Math.max(0, segmentWidth - 1),
          height: 8,
          fill: dimmed
            ? COLORS.gray
            : [COLORS.class1, COLORS.class2, COLORS.class3][classIndex],
        }),
      );
      barX += segmentWidth;
    });
    focusRing(group, {
      x: startX - 4,
      y: y - 18,
      width: rowWidth + 8,
      height: compact ? 46 : 40,
      rx: 3,
    });
    svg.appendChild(group);
  });

  const selectedPort = portStats.find((port) => port.key === state.port);
  dom.portTitle.textContent = selectedPort ? selectedPort.label : "All ports";
  dom.portBody.textContent = selectedPort
    ? `${formatNumber(selectedPort.group.length)} people · ${formatPercent(selectedPort.rate)} survived`
    : `${formatNumber(rows.length)} people · ${formatPercent(overallRate)} survived`;
  dom.portDesc.textContent =
    "三个登船港口位于北大西洋的相对位置。每个节点外环显示舱等构成，内环显示生还率。";
}

function renderDeckHeatmap() {
  const svg = dom.deckSvg;
  const width = measure(svg.parentElement);
  const compact = width < 620;
  const height = compact ? 500 : 520;
  const margin = { top: 45, right: 12, bottom: 26, left: compact ? 58 : 64 };
  const innerWidth = width - margin.left - margin.right;
  const innerHeight = height - margin.top - margin.bottom;
  const gap = compact ? 3 : 5;
  const deckTotals = DECK_ORDER.map((deck, index) =>
    rows.filter((row) => row[FIELD.deck] === index),
  );
  const weights = deckTotals.map((group) => Math.sqrt(Math.max(group.length, 1)));
  const weightTotal = weights.reduce((sum, weight) => sum + weight, 0);
  const availableRows = innerHeight - gap * (DECK_ORDER.length - 1);
  const rowHeights = weights.map((weight) =>
    Math.max(compact ? 38 : 46, (weight / weightTotal) * availableRows),
  );
  const rescale =
    (innerHeight - gap * (DECK_ORDER.length - 1)) /
    rowHeights.reduce((sum, value) => sum + value, 0);
  rowHeights.forEach((value, index) => {
    rowHeights[index] = value * rescale;
  });
  const cellWidth = (innerWidth - gap * 2) / 3;
  clearSvg(svg);
  setSvgSize(svg, width, height);

  [1, 2, 3].forEach((pclass, index) => {
    addText(svg, classLabel(pclass), {
      x: margin.left + index * (cellWidth + gap) + cellWidth / 2,
      y: 22,
      "text-anchor": "middle",
      fill: COLORS.soft,
      "font-size": compact ? 9 : 10,
      class: "mono",
    });
  });

  let y = margin.top;
  deckTotals.forEach((deckRows, rowIndex) => {
    const rowHeight = rowHeights[rowIndex];
    addText(svg, DECK_ORDER[rowIndex], {
      x: margin.left - 14,
      y: y + rowHeight / 2 + 4,
      "text-anchor": "middle",
      fill: COLORS.ink,
      "font-size": compact ? 11 : 13,
      "font-weight": 500,
    });
    svg.appendChild(
      svgElement("rect", {
        x: margin.left - 30,
        y: y + 4,
        width: 4,
        height: rowHeight - 8,
        fill: DECK_COLORS[rowIndex],
      }),
    );
    addText(svg, formatNumber(deckRows.length), {
      x: 0,
      y: y + rowHeight / 2 + 4,
      "text-anchor": "start",
      fill: COLORS.soft,
      "font-size": 7,
      class: "mono",
    });

    [1, 2, 3].forEach((pclass, columnIndex) => {
      const group = deckRows.filter((row) => row[FIELD.pclass] === pclass);
      const key = `${DECK_ORDER[rowIndex]}-${pclass}`;
      const selected = state.deck === key;
      const dimmed = Boolean(state.deck) && !selected;
      const rate = group.length ? survivalRate(group) : 0;
      const fill = group.length
        ? mixHex(COLORS.paper, COLORS.violetLight, 0.08 + (rate / 100) * 0.68)
        : COLORS.paper;
      const cell = svgElement("g", {
        role: "button",
        tabindex: group.length ? "0" : undefined,
        "aria-disabled": group.length ? undefined : "true",
        "aria-pressed": String(selected),
        "aria-label": group.length
          ? `Deck ${DECK_ORDER[rowIndex]} ${classLabel(pclass)} class，${formatNumber(group.length)} people，${formatPercent(rate)} survived`
          : `Deck ${DECK_ORDER[rowIndex]} ${classLabel(pclass)} class，no samples`,
        "data-deck-key": group.length ? key : undefined,
        "data-tooltip": group.length
          ? `Deck ${DECK_ORDER[rowIndex]} · ${classLabel(pclass)} · N ${formatNumber(group.length)} · ${formatPercent(rate)} survived`
          : `Deck ${DECK_ORDER[rowIndex]} · ${classLabel(pclass)} · no samples`,
        opacity: dimmed ? 0.36 : 1,
      });
      cell.appendChild(
        svgElement("rect", {
          x: margin.left + columnIndex * (cellWidth + gap),
          y,
          width: cellWidth,
          height: rowHeight,
          fill: dimmed ? COLORS.gray : fill,
          class: "data-plate-in",
        }),
      );
      if (group.length) {
        addText(cell, formatPercent(rate), {
          x: margin.left + columnIndex * (cellWidth + gap) + 10,
          y: y + rowHeight / 2 - 2,
          fill: COLORS.ink,
          "font-size": compact ? 12 : 14,
          "font-weight": 500,
          class: "mono",
        });
        addText(cell, `N ${formatNumber(group.length)}`, {
          x: margin.left + columnIndex * (cellWidth + gap) + 10,
          y: y + rowHeight / 2 + 15,
          fill: COLORS.soft,
          "font-size": 8,
          class: "mono",
        });
      } else {
        addText(cell, "No sample", {
          x: margin.left + columnIndex * (cellWidth + gap) + cellWidth / 2,
          y: y + rowHeight / 2 + 3,
          "text-anchor": "middle",
          fill: COLORS.soft,
          "font-size": 8,
          class: "mono",
        });
      }
      focusRing(cell, {
        x: margin.left + columnIndex * (cellWidth + gap),
        y,
        width: cellWidth,
        height: rowHeight,
      });
      svg.appendChild(cell);
    });
    y += rowHeight + gap;
  });

  addText(svg, "Deck order A → G", {
    x: margin.left,
    y: height - 7,
    fill: COLORS.soft,
    "font-size": 8,
    class: "mono",
  });
  addText(svg, "Unknown deck: 0 records", {
    x: width - margin.right,
    y: height - 7,
    "text-anchor": "end",
    fill: COLORS.soft,
    "font-size": 8,
    class: "mono",
  });

  let selectedGroup = rows;
  if (state.deck) {
    const [deck, pclass] = state.deck.split("-");
    selectedGroup = rows.filter(
      (row) =>
        row[FIELD.deck] === DECK_ORDER.indexOf(deck) &&
        row[FIELD.pclass] === Number(pclass),
    );
  }
  dom.deckTitle.textContent = state.deck
    ? `Deck ${state.deck.split("-")[0]} · ${classLabel(Number(state.deck.split("-")[1]))}`
    : "All decks";
  dom.deckBody.textContent = `${formatNumber(selectedGroup.length)} people · ${formatPercent(survivalRate(selectedGroup))} survived`;
  dom.deckDesc.textContent =
    "七行甲板按样本量调整高度，三列表示舱等。颜色与文字共同表示生还率和样本数。";
}

function getSankeyData() {
  const sexNodes = [0, 1].map((sex) => {
    const group = filterRows(rows, FIELD.sex, sex);
    return {
      key: `sex-${sex}`,
      label: sex === 0 ? "Female" : "Male",
      short: sex === 0 ? "F" : "M",
      count: group.length,
      rate: survivalRate(group),
      sex,
    };
  });
  const comboNodes = [0, 1].flatMap((sex) =>
    [1, 2, 3].map((pclass) => {
      const group = rows.filter(
        (row) => row[FIELD.sex] === sex && row[FIELD.pclass] === pclass,
      );
      return {
        key: `${sex}-${pclass}`,
        label: `${sex === 0 ? "F" : "M"} · ${classLabel(pclass)}`,
        count: group.length,
        rate: survivalRate(group),
        sex,
        pclass,
      };
    }),
  );
  const outcomeNodes = [1, 0].map((outcome) => {
    const group = filterRows(rows, FIELD.survived, outcome);
    return {
      key: `outcome-${outcome}`,
      label: outcome === 1 ? "Survived" : "Not survived",
      count: group.length,
      outcome,
    };
  });
  return { sexNodes, comboNodes, outcomeNodes };
}

function layoutColumn(nodes, total, x, nodeWidth, top, bodyHeight, gap, scale) {
  const usedHeight =
    nodes.reduce((sum, node) => sum + node.count * scale, 0) + gap * (nodes.length - 1);
  let y = top + (bodyHeight - usedHeight) / 2;
  nodes.forEach((node) => {
    node.x = x;
    node.y = y;
    node.width = nodeWidth;
    node.height = node.count * scale;
    y += node.height + gap;
  });
}

function sankeyLinkPath(x1, y1, x2, y2) {
  const mid = (x1 + x2) / 2;
  return `M ${x1} ${y1} C ${mid} ${y1} ${mid} ${y2} ${x2} ${y2}`;
}

function renderSankey() {
  const svg = dom.sankeySvg;
  const width = measure(svg.parentElement);
  const compact = width < 620;
  const height = compact ? 580 : 560;
  const top = 48;
  const bottom = 24;
  const bodyHeight = height - top - bottom;
  const leftWidth = compact ? 42 : 66;
  const middleWidth = compact ? 94 : 132;
  const rightWidth = compact ? 46 : 72;
  const leftX = 8;
  const middleX = Math.max(leftWidth + 28, width * 0.44 - middleWidth / 2);
  const rightX = width - rightWidth - 8;
  const middleGap = compact ? 5 : 8;
  const scale = (bodyHeight - middleGap * 5) / rows.length;
  const { sexNodes, comboNodes, outcomeNodes } = getSankeyData();
  layoutColumn(sexNodes, rows.length, leftX, leftWidth, top, bodyHeight, 14, scale);
  layoutColumn(
    comboNodes,
    rows.length,
    middleX,
    middleWidth,
    top,
    bodyHeight,
    middleGap,
    scale,
  );
  layoutColumn(
    outcomeNodes,
    rows.length,
    rightX,
    rightWidth,
    top,
    bodyHeight,
    14,
    scale,
  );

  const sexMap = Object.fromEntries(sexNodes.map((node) => [node.sex, node]));
  const comboMap = Object.fromEntries(comboNodes.map((node) => [node.key, node]));
  const outcomeMap = Object.fromEntries(
    outcomeNodes.map((node) => [node.outcome, node]),
  );
  const selectedCombo = state.sankey;
  clearSvg(svg);
  setSvgSize(svg, width, height);

  const links = [];
  sexNodes.forEach((sexNode) => {
    let sourceCursor = sexNode.y;
    comboNodes
      .filter((node) => node.sex === sexNode.sex)
      .forEach((combo) => {
        const linkHeight = combo.count * scale;
        links.push({
          combo: combo.key,
          sex: sexNode.sex,
          count: combo.count,
          x1: sexNode.x + sexNode.width,
          y1: sourceCursor + linkHeight / 2,
          x2: combo.x,
          y2: combo.y + combo.height / 2,
          width: linkHeight,
        });
        sourceCursor += linkHeight;
      });
  });
  const targetCursor = {
    1: outcomeMap[1].y,
    0: outcomeMap[0].y,
  };
  comboNodes.forEach((combo) => {
    let sourceCursor = combo.y;
    [1, 0].forEach((outcome) => {
      const group = rows.filter(
        (row) =>
          row[FIELD.sex] === combo.sex &&
          row[FIELD.pclass] === combo.pclass &&
          row[FIELD.survived] === outcome,
      );
      const linkHeight = group.length * scale;
      if (!group.length) return;
      links.push({
        combo: combo.key,
        sex: combo.sex,
        count: group.length,
        x1: combo.x + combo.width,
        y1: sourceCursor + linkHeight / 2,
        x2: outcomeMap[outcome].x,
        y2: targetCursor[outcome] + linkHeight / 2,
        width: linkHeight,
      });
      sourceCursor += linkHeight;
      targetCursor[outcome] += linkHeight;
    });
  });

  links.forEach((link) => {
    const dimmed = Boolean(selectedCombo) && selectedCombo !== link.combo;
    svg.appendChild(
      svgElement("path", {
        d: sankeyLinkPath(link.x1, link.y1, link.x2, link.y2),
        fill: "none",
        stroke: link.sex === 0 ? COLORS.pinkDeep : COLORS.skyDeep,
        "stroke-width": Math.max(0.5, link.width),
        "stroke-opacity": dimmed ? 0.05 : selectedCombo ? 0.42 : 0.24,
        "stroke-linecap": "butt",
        pathLength: "1",
        class: "data-path-draw",
      }),
    );
  });

  function drawNode(node, type) {
    const selected = type === "combo" && selectedCombo === node.key;
    const dimmed = Boolean(selectedCombo) && type === "combo" && !selected;
    if (type === "sex") {
      const dimmedSex = Boolean(selectedCombo) && !selectedCombo.startsWith(`${node.sex}-`);
      const color = node.sex === 0 ? COLORS.pinkDeep : COLORS.skyDeep;
      const group = svgElement("g", {
        opacity: dimmedSex ? 0.34 : 1,
        "data-tooltip": `${node.label} · N ${formatNumber(node.count)} · ${formatPercent(node.rate)} survived`,
      });
      group.appendChild(
        svgElement("rect", {
          x: node.x,
          y: node.y,
          width: node.width,
          height: node.height,
          fill: mixHex(COLORS.paper, color, 0.38),
        }),
      );
      addText(group, node.label, {
        x: node.x + 7,
        y: node.y + 17,
        fill: COLORS.ink,
        "font-size": compact ? 8 : 10,
        "font-weight": 500,
      });
      addText(group, formatNumber(node.count), {
        x: node.x + 7,
        y: node.y + 31,
        fill: COLORS.soft,
        "font-size": 8,
        class: "mono",
      });
      svg.appendChild(group);
      return;
    }
    if (type === "outcome") {
      const color = node.outcome === 1 ? COLORS.violet : COLORS.peach;
      const group = svgElement("g", {
        "data-tooltip": `${node.label} · ${formatNumber(node.count)} people`,
      });
      group.appendChild(
        svgElement("rect", {
          x: node.x,
          y: node.y,
          width: node.width,
          height: node.height,
          fill: color,
        }),
      );
      addText(group, node.outcome === 1 ? "Survived" : compact ? "Died" : "Not survived", {
        x: node.x + node.width / 2,
        y: node.y + node.height / 2 - 5,
        "text-anchor": "middle",
        fill: COLORS.paper,
        "font-size": compact ? 8 : 9,
        "font-weight": 500,
      });
      addText(group, formatNumber(node.count), {
        x: node.x + node.width / 2,
        y: node.y + node.height / 2 + 10,
        "text-anchor": "middle",
        fill: COLORS.paper,
        "font-size": 8,
        class: "mono",
      });
      svg.appendChild(group);
      return;
    }

    const color = node.sex === 0 ? COLORS.pinkDeep : COLORS.skyDeep;
    const group = svgElement("g", {
      role: "button",
      tabindex: "0",
      "aria-pressed": String(selected),
      "aria-label": `${node.label}，${formatNumber(node.count)} people，${formatPercent(node.rate)} survived`,
      "data-sankey-key": node.key,
      "data-tooltip": `${node.label} · N ${formatNumber(node.count)} · ${formatPercent(node.rate)} survived`,
      opacity: dimmed ? 0.34 : 1,
    });
    group.appendChild(
      svgElement("rect", {
        x: node.x,
        y: node.y,
        width: node.width,
        height: node.height,
        fill: mixHex(COLORS.paper, color, selected ? 0.56 : 0.42),
      }),
    );
    if (node.height > 30) {
      addText(group, node.label, {
        x: node.x + 8,
        y: node.y + 16,
        fill: COLORS.ink,
        "font-size": compact ? 8 : 10,
        "font-weight": 500,
      });
      addText(group, `${formatNumber(node.count)} · ${formatPercent(node.rate)}`, {
        x: node.x + 8,
        y: node.y + 29,
        fill: COLORS.soft,
        "font-size": 7,
        class: "mono",
      });
    } else {
      addText(group, `${node.label} · ${formatNumber(node.count)}`, {
        x: node.x + node.width + 6,
        y: node.y + node.height / 2 + 3,
        fill: COLORS.ink,
        "font-size": 8,
        class: "mono",
      });
    }
    focusRing(group, {
      x: node.x,
      y: node.y,
      width: node.width,
      height: node.height,
    });
    svg.appendChild(group);
  }

  sexNodes.forEach((node) => drawNode(node, "sex"));
  comboNodes.forEach((node) => drawNode(node, "combo"));
  outcomeNodes.forEach((node) => drawNode(node, "outcome"));

  addText(svg, "SEX", {
    x: leftX,
    y: 22,
    fill: COLORS.soft,
    "font-size": 8,
    class: "mono",
  });
  addText(svg, "SEX × CLASS", {
    x: middleX,
    y: 22,
    fill: COLORS.soft,
    "font-size": 8,
    class: "mono",
  });
  addText(svg, "OUTCOME", {
    x: rightX,
    y: 22,
    fill: COLORS.soft,
    "font-size": 8,
    class: "mono",
  });

  let selectedGroup = rows;
  if (state.sankey) {
    const [sex, pclass] = state.sankey.split("-").map(Number);
    selectedGroup = rows.filter(
      (row) => row[FIELD.sex] === sex && row[FIELD.pclass] === pclass,
    );
  }
  dom.sankeyTitle.textContent = state.sankey
    ? comboMap[state.sankey].label
    : "All intersections";
  dom.sankeyBody.textContent = `${formatNumber(selectedGroup.length)} people · ${formatPercent(survivalRate(selectedGroup))} survived`;
  dom.sankeyDesc.textContent =
    "分类流从性别进入性别与舱等的组合，再进入生还结果。流带宽度表示人数。";
}

function buildAgeFareDensityData() {
  const ageBins = 9;
  const fareBins = 6;
  const ageBinSize = 10;
  const maxLogFare = Math.log10(2100);
  const cells = Array.from({ length: ageBins }, () =>
    Array.from({ length: fareBins }, () => ({
      total: 0,
      survived: 0,
      died: 0,
    })),
  );
  let validCount = 0;
  rows.forEach((row) => {
    const age = row[FIELD.age];
    const fare = row[FIELD.fare];
    if (!Number.isFinite(age) || age < 0) return;
    if (!Number.isFinite(fare) || fare < 0) return;
    const ageBin = clamp(Math.floor(age / ageBinSize), 0, ageBins - 1);
    const fareBin = clamp(
      Math.floor((Math.log10(fare + 1) / maxLogFare) * fareBins),
      0,
      fareBins - 1,
    );
    cells[ageBin][fareBin].total += 1;
    if (row[FIELD.survived] === 1) cells[ageBin][fareBin].survived += 1;
    else cells[ageBin][fareBin].died += 1;
    validCount += 1;
  });
  return { ageBins, fareBins, ageBinSize, maxLogFare, cells, validCount };
}

function renderAgeFareDensity() {
  const svg = dom.mosaicSvg;
  const width = measure(svg.parentElement);
  const compact = width < 620;
  const height = compact ? 650 : 470;
  const margin = { top: 78, right: 20, bottom: 54, left: 58 };
  const panelGap = compact ? 28 : 24;
  const panelHeight = compact
    ? (height - margin.top - margin.bottom - panelGap) / 2
    : height - margin.top - margin.bottom;
  const panelWidth = compact
    ? width - margin.left - margin.right
    : (width - margin.left - margin.right - panelGap) / 2;
  const { ageBins, fareBins, ageBinSize, cells, validCount } =
    buildAgeFareDensityData();
  clearSvg(svg);
  setSvgSize(svg, width, height);

  if (!validCount) {
    addText(svg, "当前筛选下暂无有效年龄与票价", {
      x: width / 2,
      y: height / 2,
      "text-anchor": "middle",
      class: "chart-annotation",
    });
    dom.mosaicTitle.textContent = "Age × fare density";
    dom.mosaicBody.textContent = "暂无有效样本";
    dom.mosaicDesc.textContent = "当前筛选下没有同时具备年龄和票价的样本。";
    return;
  }

  const maxOutcomeCount = Math.max(
    1,
    ...cells.flatMap((column) =>
      column.map((cell) => Math.max(cell.survived, cell.died)),
    ),
  );
  const outcomePanels = [
    {
      key: "survived",
      title: "Survived",
      color: COLORS.survived,
      value: (cell) => cell.survived,
    },
    {
      key: "died",
      title: "Not survived",
      color: COLORS.died,
      value: (cell) => cell.died,
    },
  ];
  const fareLabels = ["£0", "£10", "£50", "£200", "£800", "£2k"];

  outcomePanels.forEach((panel, panelIndex) => {
    const x0 = compact
      ? margin.left
      : margin.left + panelIndex * (panelWidth + panelGap);
    const y0 = compact
      ? margin.top + panelIndex * (panelHeight + panelGap)
      : margin.top;
    const plotHeight = panelHeight - 42;
    const cellWidth = panelWidth / ageBins;
    const cellHeight = plotHeight / fareBins;
    addText(svg, panel.title, {
      x: x0,
      y: y0 - 28,
      fill: COLORS.ink,
      "font-size": compact ? 13 : 15,
      "font-weight": 500,
    });
    addText(
      svg,
      `${formatNumber(
        cells.reduce(
          (sum, column) =>
            sum + column.reduce((inner, cell) => inner + panel.value(cell), 0),
          0,
        ),
      )} people`,
      {
        x: x0 + panelWidth,
        y: y0 - 28,
        "text-anchor": "end",
        fill: COLORS.soft,
        "font-size": 10,
        class: "mono",
      },
    );

    cells.forEach((column, ageIndex) => {
      column.forEach((cell, fareIndex) => {
        const count = panel.value(cell);
        const fill = count
          ? mixHex(
              COLORS.paper,
              panel.color,
              0.1 + (count / maxOutcomeCount) * 0.74,
            )
          : COLORS.paper;
        const key = `${panel.key}-${ageIndex}-${fareIndex}`;
        const selected = state.density === key;
        const group = svgElement("g", {
          role: count ? "button" : undefined,
          tabindex: count ? "0" : undefined,
          "aria-pressed": String(selected),
          "data-density-key": count ? key : undefined,
          "data-tooltip": `${panel.title} · ${
            ageIndex * ageBinSize
          }–${Math.min((ageIndex + 1) * ageBinSize - 1, 89)} 岁 · ${
            fareLabels[fareIndex]
          } 区间 · ${formatNumber(count)} 人`,
        });
        group.appendChild(
          svgElement("rect", {
            x: x0 + ageIndex * cellWidth + 1,
            y:
              y0 +
              plotHeight -
              (fareIndex + 1) * cellHeight +
              1,
            width: Math.max(0, cellWidth - 2),
            height: Math.max(0, cellHeight - 2),
            rx: 3,
            fill,
            stroke: selected ? COLORS.ink : "transparent",
            "stroke-width": selected ? 2 : 0,
            class: count ? "data-plate-in" : undefined,
            style: count
              ? `--point-delay:${Math.min((ageIndex + fareIndex) * 12, 120)}ms`
              : undefined,
          }),
        );
        focusRing(group, {
          x: x0 + ageIndex * cellWidth + 1,
          y:
            y0 +
            plotHeight -
            (fareIndex + 1) * cellHeight +
            1,
          width: Math.max(0, cellWidth - 2),
          height: Math.max(0, cellHeight - 2),
          rx: 3,
        });
        svg.appendChild(group);
      });
    });

    [0, 30, 60, 90].forEach((age) => {
      const x = x0 + (Math.min(age, 89) / 90) * panelWidth;
      addText(svg, `${age}`, {
        x,
        y: y0 + plotHeight + 15,
        "text-anchor": "middle",
        fill: COLORS.soft,
        "font-size": 8,
        class: "mono",
      });
    });
    [0, 2, 4].forEach((fareIndex) => {
      addText(svg, fareLabels[fareIndex], {
        x: x0 - 7,
        y:
          y0 +
          plotHeight -
          (fareIndex + 0.5) * cellHeight +
          3,
        "text-anchor": "end",
        fill: COLORS.soft,
        "font-size": 8,
        class: "mono",
      });
    });
  });

  addText(svg, "AGE →", {
    x: width - margin.right,
    y: height - 13,
    "text-anchor": "end",
    fill: COLORS.soft,
    "font-size": 9,
    class: "mono",
  });
  addText(svg, "LOG FARE ↑", {
    x: margin.left,
    y: 20,
    fill: COLORS.soft,
    "font-size": 9,
    class: "mono",
  });

  const selectedParts = state.density?.split("-");
  if (selectedParts?.length === 3) {
    const [, ageIndex, fareIndex] = selectedParts.map((part) => part);
    const cell =
      cells[Number(ageIndex)]?.[Number(fareIndex)] || {
        total: 0,
        survived: 0,
      };
    dom.mosaicTitle.textContent = `${
      Number(ageIndex) * ageBinSize
    }–${Math.min((Number(ageIndex) + 1) * ageBinSize - 1, 89)} 岁 · ${
      fareLabels[Number(fareIndex)]
    } 区间`;
    dom.mosaicBody.textContent = `${formatNumber(cell.total)} people · ${formatPercent(
      cell.total ? (cell.survived / cell.total) * 100 : NaN,
    )} survived`;
  } else {
    dom.mosaicTitle.textContent = "Age × fare density";
    dom.mosaicBody.textContent = `${formatNumber(
      validCount,
    )} valid rows · darker means denser`;
  }
  dom.mosaicDesc.textContent =
    "年龄与对数票价的二维密度图，分别展示生还与未生还乘客的分布；颜色越深表示该组合人数越多。";
}

function missingForField(row, fieldName) {
  const index = payload.meta.fields.indexOf(fieldName);
  if (index < 0) return true;
  const value = row[index];
  if (fieldName === "Age") return !Number.isFinite(value) || value < 0;
  return value === null || value === undefined || value === "" || Number.isNaN(value);
}

function renderEvidenceGrid() {
  dom.evidenceGrid.innerHTML = "";
  payload.meta.fields.forEach((fieldName, index) => {
    const missing = rows.filter((row) => {
      if (fieldName === "Age") {
        const value = row[index];
        return !Number.isFinite(value) || value < 0;
      }
      const value = row[index];
      return value === null || value === undefined || value === "";
    }).length;
    const coverage = ((rows.length - missing) / rows.length) * 100;
    const role = fieldRole(fieldName);
    const button = document.createElement("button");
    button.type = "button";
    button.className = "evidence-field";
    button.dataset.role = role;
    button.dataset.fieldIndex = String(index);
    button.setAttribute("aria-pressed", "false");
    button.setAttribute(
      "aria-label",
      `${fieldName}，${ROLE_LABELS[role]}，encoded coverage ${formatPercent(coverage, 1)}`,
    );
    button.dataset.tooltip = `${fieldName} · ${ROLE_LABELS[role]} · ${formatPercent(coverage, 1)} encoded`;
    button.innerHTML = `
      <span>${fieldName}</span>
      <small>${formatPercent(coverage, 1)} encoded</small>
      <em>${role === "core" ? "Core" : role === "scenario" ? "Scenario" : "Outcome linked"}</em>
    `;
    button.addEventListener("click", () => {
      const key = String(index);
      state.evidence = state.evidence === key ? null : key;
      applyEvidenceSelection();
    });
    dom.evidenceGrid.appendChild(button);
  });
  applyEvidenceSelection();
}

function applyEvidenceSelection() {
  const buttons = [...dom.evidenceGrid.querySelectorAll(".evidence-field")];
  buttons.forEach((button) => {
    const selected = state.evidence === button.dataset.fieldIndex;
    const dimmed = Boolean(state.evidence) && !selected;
    button.classList.toggle("is-selected", selected);
    button.classList.toggle("is-dimmed", dimmed);
    button.setAttribute("aria-pressed", String(selected));
  });
  if (!state.evidence) {
    const fieldCount =
      payload?.meta?.fields?.length || Object.keys(FIELD_ROLES).length;
    dom.evidenceTitle.textContent = `${formatNumber(fieldCount)} encoded fields`;
    dom.evidenceBody.textContent = `${formatNumber(
      rows.length,
    )} outcomes · deck-level location only`;
    return;
  }
  const index = Number(state.evidence);
  const fieldName = payload.meta.fields[index];
  const role = fieldRole(fieldName);
  const missing = rows.filter((row) => {
    const value = row[index];
    if (fieldName === "Age") return !Number.isFinite(value) || value < 0;
    return value === null || value === undefined || value === "";
  }).length;
  const coverage = ((rows.length - missing) / rows.length) * 100;
  dom.evidenceTitle.textContent = fieldName;
  dom.evidenceBody.textContent = `${formatPercent(coverage, 1)} encoded · ${ROLE_LABELS[role]}`;
}

function bindChartInteractions() {
  document.querySelectorAll("[data-treemap-focus]").forEach((button) => {
    button.addEventListener("click", () => {
      state.treemapFocus = button.dataset.treemapFocus;
      state.treemapSex = null;
      document.querySelectorAll("[data-treemap-focus]").forEach((item) => {
        const active = item === button;
        item.classList.toggle("is-active", active);
        item.setAttribute("aria-pressed", String(active));
      });
      renderTreemap();
    });
  });

  bindActivation("[data-treemap-class]", (target, keyboard) => {
    state.treemapFocus = target.dataset.treemapClass;
    state.treemapSex = null;
    document.querySelectorAll("[data-treemap-focus]").forEach((item) => {
      const active = item.dataset.treemapFocus === state.treemapFocus;
      item.classList.toggle("is-active", active);
      item.setAttribute("aria-pressed", String(active));
    });
    renderTreemap();
    if (keyboard) {
      requestAnimationFrame(() =>
        document.querySelector(
          `[data-treemap-sex="${state.treemapFocus}-0"]`,
        )?.focus(),
      );
    }
  });

  bindActivation("[data-treemap-sex]", (target, keyboard) => {
    const key = target.dataset.treemapSex;
    state.treemapSex = state.treemapSex === key ? null : key;
    renderTreemap();
    if (keyboard) {
      requestAnimationFrame(() =>
        document.querySelector(
          `[data-treemap-sex="${state.treemapSex || key}"]`,
        )?.focus(),
      );
    }
  });

  bindActivation("[data-mosaic-key]", (target, keyboard) => {
    const key = target.dataset.mosaicKey;
    state.mosaic = state.mosaic === key ? null : key;
    renderMosaic();
    if (keyboard) {
      requestAnimationFrame(() =>
        document.querySelector(`[data-mosaic-key="${state.mosaic || key}"]`)?.focus(),
      );
    }
  });

  bindActivation("[data-density-key]", (target, keyboard) => {
    const key = target.dataset.densityKey;
    state.density = state.density === key ? null : key;
    renderAgeFareDensity();
    if (keyboard) {
      requestAnimationFrame(() =>
        document
          .querySelector(`[data-density-key="${state.density || key}"]`)
          ?.focus(),
      );
    }
  });

  bindActivation("[data-age-key]", (target, keyboard) => {
    const key = target.dataset.ageKey;
    state.age = state.age === key ? null : key;
    renderAgeRidge();
    if (keyboard) {
      requestAnimationFrame(() =>
        document.querySelector(`[data-age-key="${state.age || key}"]`)?.focus(),
      );
    }
  });

  bindActivation("[data-port-key]", (target, keyboard) => {
    const key = target.dataset.portKey;
    state.port = state.port === key ? null : key;
    renderPortChart();
    if (keyboard) {
      requestAnimationFrame(() => {
        const selector = state.port
          ? `[data-port-key="${state.port}"]`
          : `[data-port-key="${key}"]`;
        document.querySelector(selector)?.focus();
      });
    }
  });

  bindActivation("[data-deck-key]", (target, keyboard) => {
    const key = target.dataset.deckKey;
    state.deck = state.deck === key ? null : key;
    renderDeckHeatmap();
    if (keyboard) {
      requestAnimationFrame(() =>
        document.querySelector(`[data-deck-key="${state.deck || key}"]`)?.focus(),
      );
    }
  });

  bindActivation("[data-sankey-key]", (target, keyboard) => {
    const key = target.dataset.sankeyKey;
    state.sankey = state.sankey === key ? null : key;
    renderSankey();
    if (keyboard) {
      requestAnimationFrame(() =>
        document.querySelector(`[data-sankey-key="${state.sankey || key}"]`)?.focus(),
      );
    }
  });
}

function renderAllCharts() {
  renderTreemap();
  renderAgeFareDensity();
  renderAgeRidge();
  renderFamilyStrip();
  renderPortChart();
  renderDeckHeatmap();
  renderSankey();
}

function bindResize() {
  window.addEventListener("resize", () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(renderAllCharts, 180);
  });
}

function showError(error) {
  dom.loading.classList.remove("is-hidden");
  dom.loading.classList.add("is-error");
  dom.loading.innerHTML = `
    <span>Unable to prepare the field</span>
    <strong>${error.message}</strong>
  `;
  console.error(error);
}

async function init() {
  try {
    const response = await fetch("./data/dashboard_data.json");
    if (!response.ok) throw new Error(`Data request failed: ${response.status}`);
    payload = await response.json();
    if (!Array.isArray(payload.rows) || !payload.meta?.fields) {
      throw new Error("Dashboard payload is missing rows or field metadata.");
    }
    rows = payload.rows;
    window.__TITANIC_META__ = payload.meta;
    if (payload.meta.narrative) {
      window.__TITANIC_NARRATIVE__ = payload.meta.narrative;
    }
    if (Array.isArray(payload.meta.leakageFields)) {
      window.__TITANIC_LEAKAGE_FIELDS__ = payload.meta.leakageFields;
    }
    if (Array.isArray(payload.meta.contextualFields)) {
      window.__TITANIC_CONTEXTUAL_FIELDS__ = payload.meta.contextualFields;
    }
    overallRate = survivalRate(rows);
    dom.overallRate.textContent = formatPercent(overallRate);
    renderEvidenceGrid();
    renderAllCharts();
    bindChartInteractions();
    bindTooltip();
    bindResize();
    dom.loading.classList.add("is-hidden");
  } catch (error) {
    showError(error);
  }
}

function readoutNode(node) {
  return node || { textContent: "" };
}

function bindSankeySelection(svg) {
  if (svg.dataset.selectionBound === "true") return;
  svg.dataset.selectionBound = "true";
  const activate = (target) => {
    const key = target.closest("[data-sankey-key]")?.dataset.sankeyKey;
    if (!key) return;
    state.sankey = state.sankey === key ? null : key;
    renderSankey();
  };
  svg.addEventListener("click", (event) => activate(event.target));
  svg.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    activate(event.target);
  });
}

function bindDeckSelection(svg) {
  if (svg.dataset.selectionBound === "true") return;
  svg.dataset.selectionBound = "true";
  const activate = (target) => {
    const key = target.closest("[data-deck-key]")?.dataset.deckKey;
    if (!key) return;
    state.deck = state.deck === key ? null : key;
    renderDeckHeatmap();
  };
  svg.addEventListener("click", (event) => activate(event.target));
  svg.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    activate(event.target);
  });
}

function bindMosaicSelection(svg) {
  if (svg.dataset.selectionBound === "true") return;
  svg.dataset.selectionBound = "true";
  const activate = (target) => {
    const key = target.closest("[data-mosaic-key]")?.dataset.mosaicKey;
    if (!key) return;
    state.mosaic = state.mosaic === key ? null : key;
    renderMosaic();
  };
  svg.addEventListener("click", (event) => activate(event.target));
  svg.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    activate(event.target);
  });
}

function bindDensitySelection(svg) {
  if (svg.dataset.densityBound === "true") return;
  svg.dataset.densityBound = "true";
  const activate = (target) => {
    const key = target.closest("[data-density-key]")?.dataset.densityKey;
    if (!key) return;
    state.density = state.density === key ? null : key;
    renderAgeFareDensity();
  };
  svg.addEventListener("click", (event) => activate(event.target));
  svg.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    activate(event.target);
  });
}

function bindAgeSelection(svg) {
  if (svg.dataset.selectionBound === "true") return;
  svg.dataset.selectionBound = "true";
  const activate = (target) => {
    const key = target.closest("[data-age-key]")?.dataset.ageKey;
    if (!key) return;
    state.age = state.age === key ? null : key;
    renderAgeRidge();
  };
  svg.addEventListener("click", (event) => activate(event.target));
  svg.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    activate(event.target);
  });
}

export function renderSankeyDiagram(svg, inputRows, readout = {}) {
  rows = inputRows;
  overallRate = survivalRate(rows);
  dom.sankeySvg = svg;
  dom.sankeyTitle = readoutNode(readout.title);
  dom.sankeyBody = readoutNode(readout.body);
  dom.sankeyDesc = readoutNode(readout.desc);
  bindSankeySelection(svg);
  renderSankey();
}

export function renderDeckHeatmapDiagram(svg, inputRows, readout = {}) {
  rows = inputRows;
  overallRate = survivalRate(rows);
  dom.deckSvg = svg;
  dom.deckTitle = readoutNode(readout.title);
  dom.deckBody = readoutNode(readout.body);
  dom.deckDesc = readoutNode(readout.desc);
  bindDeckSelection(svg);
  renderDeckHeatmap();
}

export function renderMarimekkoDiagram(svg, inputRows, readout = {}) {
  rows = inputRows;
  overallRate = survivalRate(rows);
  dom.mosaicSvg = svg;
  dom.mosaicTitle = readoutNode(readout.title);
  dom.mosaicBody = readoutNode(readout.body);
  dom.mosaicDesc = readoutNode(readout.desc);
  bindDensitySelection(svg);
  renderAgeFareDensity();
}

export function renderAgeRidgeDiagram(svg, inputRows, readout = {}) {
  rows = inputRows;
  overallRate = survivalRate(rows);
  dom.ageSvg = svg;
  dom.ageTitle = readoutNode(readout.title);
  dom.ageBody = readoutNode(readout.body);
  dom.ageDesc = readoutNode(readout.desc);
  bindAgeSelection(svg);
  renderAgeRidge();
}

export function renderFamilyStripDiagram(svg, inputRows, readout = {}) {
  rows = inputRows;
  overallRate = survivalRate(rows);
  dom.familySvg = svg;
  dom.familyDesc = readoutNode(readout.desc);
  renderFamilyStrip();
}
