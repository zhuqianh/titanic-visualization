import { FIELD, survivalRate } from "./data-contract.js";
import { DECK_ZONES } from "./deck-config.js";

const SVG_NS = "http://www.w3.org/2000/svg";

function cssColor(name, fallback) {
  const value = getComputedStyle(document.documentElement)
    .getPropertyValue(name)
    .trim();
  return value || fallback;
}

function dictionaryIndex(values, label) {
  const expected = String(label).toLowerCase();
  return values.findIndex((value) => String(value).toLowerCase() === expected);
}

const COLORS = {
  ink: cssColor("--data-text", "#172027"),
  inkSoft: cssColor("--data-muted", "#5b5d5a"),
  faint: cssColor("--data-muted", "#5b5d5a"),
  grid: cssColor("--data-grid", "rgba(23,32,39,0.1)"),
  line: cssColor("--data-axis", "rgba(23,32,39,0.38)"),
  paper: cssColor("--data-plate-bg", "#fffefa"),
  female: cssColor("--data-sex-female", "#ef73bd"),
  male: cssColor("--data-sex-male", "#4f9ae8"),
  survived: cssColor("--data-survived", "#a66bdc"),
  died: cssColor("--data-died", "#ff9659"),
  teal: cssColor("--data-class-1", "#ff4b2b"),
  ochre: cssColor("--data-class-2", "#9a9286"),
  total: cssColor("--data-class-3", "#172027"),
};

const NEWSPAPER_CLASS_COLORS = [
  cssColor("--data-class-1", "#ff4b2b"),
  cssColor("--data-class-2", "#9a9286"),
  cssColor("--data-class-3", "#172027"),
];
const NEWSPAPER_PAPER = cssColor("--paper", "#f3f2ee");
const DECK_COLOR_BY_CODE = Object.fromEntries(
  ["a", "b", "c", "d", "e", "f", "g"].map((code) => [
    code.toUpperCase(),
    cssColor(`--data-deck-${code}`, "#c5c3c9"),
  ]),
);

export function svgElement(name, attributes = {}) {
  const node = document.createElementNS(SVG_NS, name);
  for (const [key, value] of Object.entries(attributes)) {
    if (value !== undefined && value !== null) node.setAttribute(key, value);
  }
  return node;
}

export function clearSvg(svg) {
  while (svg.firstChild) svg.removeChild(svg.firstChild);
}

export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function formatPercent(value, digits = 1) {
  if (!Number.isFinite(value)) return "—";
  return `${value.toFixed(digits)}%`;
}

export function formatNumber(value) {
  if (!Number.isFinite(value)) return "—";
  return new Intl.NumberFormat("zh-CN").format(Math.round(value));
}

function medianValue(values) {
  if (!values.length) return NaN;
  const sorted = [...values].sort((left, right) => left - right);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2;
}

function prefersReducedMotion() {
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

function animateNumber(node, target, digits = 0, suffix = "") {
  if (!node) return;
  const render = (value) =>
    `${new Intl.NumberFormat("zh-CN", {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(value)}${suffix}`;
  if (!Number.isFinite(target) || prefersReducedMotion()) {
    node.textContent = Number.isFinite(target) ? render(target) : "—";
    return;
  }
  const start = performance.now();
  const duration = 560;
  const tick = (now) => {
    const progress = clamp((now - start) / duration, 0, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    node.textContent = render(target * eased);
    if (progress < 1) requestAnimationFrame(tick);
  };
  node.textContent = render(0);
  requestAnimationFrame(tick);
}

function narrativeFromRows(rows) {
  const overallSurvived = rows.reduce(
    (sum, row) => sum + (row[FIELD.survived] === 1 ? 1 : 0),
    0,
  );
  const firstRate = survivalRate(
    rows.filter((row) => row[FIELD.pclass] === 1),
  );
  const thirdRate = survivalRate(
    rows.filter((row) => row[FIELD.pclass] === 3),
  );
  const portRates = [0, 1, 2].map((port) =>
    survivalRate(rows.filter((row) => row[FIELD.embarked] === port)),
  );
  const ageMissing = rows.filter(
    (row) => !Number.isFinite(row[FIELD.age]) || row[FIELD.age] < 0,
  ).length;
  return {
    overallSurvived,
    classRatio: thirdRate > 0 ? firstRate / thirdRate : NaN,
    portSpreadPct: Math.max(...portRates) - Math.min(...portRates),
    ageMissing,
    knownAges: rows.length - ageMissing,
  };
}

const NARRATIVE_KEYS = [
  "overallSurvived",
  "classRatio",
  "portSpreadPct",
  "ageMissing",
  "knownAges",
];

function resolveNarrative(allRows) {
  const computed = narrativeFromRows(allRows);
  const supplied =
    window.__TITANIC_META__?.narrative ||
    window.__TITANIC_NARRATIVE__ ||
    null;
  const narrative = {};
  const sources = {};
  NARRATIVE_KEYS.forEach((key) => {
    const candidate = Number(supplied?.[key]);
    if (
      supplied?.[key] !== null &&
      supplied?.[key] !== undefined &&
      supplied?.[key] !== "" &&
      Number.isFinite(candidate)
    ) {
      narrative[key] = candidate;
      sources[key] = "meta";
    } else {
      narrative[key] = computed[key];
      sources[key] = "fallback";
    }
  });
  return { narrative, computed, sources, hasSuppliedMeta: Boolean(supplied) };
}

function syncNarrativeCopy(allRows) {
  const resolved = resolveNarrative(allRows);
  const narrative = resolved.narrative;
  window.__TITANIC_NARRATIVE_RESOLVED__ = narrative;
  window.__TITANIC_NARRATIVE_COMPUTED__ = resolved.computed;
  window.__TITANIC_NARRATIVE_SOURCE__ = resolved.sources;
  const factValues = [
    formatNumber(narrative.overallSurvived),
    Number.isFinite(narrative.classRatio)
      ? `${narrative.classRatio.toFixed(2)}×`
      : "—",
    formatNumber(narrative.ageMissing),
  ];
  document
    .querySelectorAll(".spread-survival .margin-facts dd")
    .forEach((node, index) => {
      node.textContent = factValues[index] || "—";
    });
  const portNote = document.querySelector(
    ".spread-survival .editorial-aside > p",
  );
  if (portNote) {
    portNote.textContent = `三个登船港口的生还率极差为 ${narrative.portSpreadPct.toFixed(
      2,
    )} 个百分点。港口适合承担地理叙事，却不足以解释阶层差异。`;
  }
  const demographicDeck = document.querySelector(
    ".spread-demographics .chapter-heading > p",
  );
  if (demographicDeck) {
    demographicDeck.textContent = `年龄、票价与同行规模补充了身份标签之外的人群纹理。票价右偏明显，年龄有 ${formatNumber(
      narrative.ageMissing,
    )} 条缺失，图表保留这些不完整之处。`;
  }
}

export function addTooltipText(node, text) {
  node.dataset.tooltip = text;
  const isSmallPoint =
    node.tagName === "circle" && Number(node.getAttribute("r")) < 3;
  if (!isSmallPoint) node.setAttribute("tabindex", "0");
  return node;
}

function emptyChart(svg, message) {
  clearSvg(svg);
  const text = svgElement("text", {
    x: "50%",
    y: "50%",
    "text-anchor": "middle",
    class: "chart-annotation",
  });
  text.textContent = message;
  svg.appendChild(text);
}

export function renderKpis(container, rows, allRows) {
  syncNarrativeCopy(allRows);
  const currentRate = survivalRate(rows);
  const overallRate = survivalRate(allRows);
  const femaleRows = rows.filter((row) => row[FIELD.sex] === 0);
  const maleRows = rows.filter((row) => row[FIELD.sex] === 1);
  const firstRows = rows.filter((row) => row[FIELD.pclass] === 1);
  const thirdRows = rows.filter((row) => row[FIELD.pclass] === 3);
  const femaleRate = survivalRate(femaleRows);
  const maleRate = survivalRate(maleRows);
  const firstRate = survivalRate(firstRows);
  const thirdRate = survivalRate(thirdRows);
  const share = allRows.length ? (rows.length / allRows.length) * 100 : 0;
  const rateDelta = rows.length ? currentRate - overallRate : NaN;
  const sexGap =
    femaleRows.length && maleRows.length ? femaleRate - maleRate : NaN;
  const classRatio =
    firstRows.length && thirdRows.length && thirdRate > 0
      ? firstRate / thirdRate
      : NaN;

  const cards = [
    {
      label: "当前样本",
      icon: "users",
      value: rows.length,
      digits: 0,
      small: "人",
      detail: `占全部样本 <strong>${formatPercent(share)}</strong>`,
    },
    {
      label: "当前生还率",
      icon: "activity",
      value: rows.length ? currentRate : NaN,
      digits: 1,
      small: "%",
      detail:
        rows.length === 0
          ? "当前筛选下暂无样本"
          : `较全量 <strong>${rateDelta >= 0 ? "+" : ""}${rateDelta.toFixed(1)} pp</strong>`,
    },
    {
      label: "女性 − 男性",
      icon: "scale",
      value: sexGap,
      digits: 1,
      small: Number.isFinite(sexGap) ? "pp" : "",
      detail:
        femaleRows.length && maleRows.length
          ? `女性 <strong>${formatPercent(femaleRate)}</strong> / 男性 <strong>${formatPercent(maleRate)}</strong>`
          : "筛选后缺少一侧样本",
    },
    {
      label: "头等舱 / 三等舱",
      icon: "layers-3",
      value: classRatio,
      digits: 1,
      small: Number.isFinite(classRatio) ? "×" : "",
      detail:
        firstRows.length && thirdRows.length
          ? `头等 <strong>${formatPercent(firstRate)}</strong> / 三等 <strong>${formatPercent(thirdRate)}</strong>`
          : "筛选后缺少一侧样本",
    },
  ];

  container.innerHTML = cards
    .map(
      (card) => `
        <article class="kpi-card">
          <div class="kpi-head">
            <span>${card.label}</span>
            <i data-lucide="${card.icon}" aria-hidden="true"></i>
          </div>
          <div class="kpi-value"><span class="kpi-number"></span><small>${card.small}</small></div>
          <p class="kpi-detail">${card.detail}</p>
        </article>
      `,
    )
    .join("");

  container.querySelectorAll(".kpi-number").forEach((node, index) => {
    animateNumber(node, cards[index].value, cards[index].digits);
  });

  if (window.lucide) window.lucide.createIcons({ attrs: { "stroke-width": 1.6 } });
}

export function renderClassSexChart(svg, rows, dictionaries) {
  if (!rows.length) {
    emptyChart(svg, "当前筛选下暂无乘客样本");
    return;
  }

  clearSvg(svg);
  const classTitles = { 1: "头等舱", 2: "二等舱", 3: "三等舱" };
  const femaleIndex = dictionaryIndex(dictionaries.sex, "female");
  const maleIndex = dictionaryIndex(dictionaries.sex, "male");
  const compact =
    window.matchMedia("(max-width: 900px)").matches ||
    svg.parentElement.clientWidth < 620;
  const width = compact ? 500 : 960;
  const height = compact ? 300 : 132;
  const margin = compact
    ? { top: 14, right: 54, bottom: 20, left: 94 }
    : { top: 8, right: 12, bottom: 8, left: 12 };
  const groupWidth = (width - margin.left - margin.right) / 3;

  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);

  let selectedClassSexKey = null;
  const classSexBars = [];
  const applyClassSexSelection = () => {
    classSexBars.forEach((item) => {
      const selected = item.key === selectedClassSexKey;
      const hasSelection = selectedClassSexKey !== null;
      item.node.setAttribute(
        "fill",
        hasSelection && !selected ? "#c5c3c9" : item.color,
      );
      item.node.classList.toggle("is-selected", selected);
      item.node.setAttribute("aria-pressed", String(selected));
      item.node.setAttribute(
        "aria-label",
        `${item.label}，${item.summary}，${
          item.selectable ? (selected ? "已选中" : "未选中") : "无样本"
        }${
          item.selectable
            ? `；按 Enter 或空格${selected ? "取消选择" : "选择"}`
            : ""
        }`,
      );
      item.node.dataset.tooltip = `${item.tooltip}${
        selected ? " · 已选中" : ""
      }`;

      if (selected) {
        item.node.setAttribute("stroke", COLORS.ink);
        item.node.setAttribute("stroke-width", "2");
      } else {
        item.node.removeAttribute("stroke");
        item.node.removeAttribute("stroke-width");
      }
    });
  };
  const registerClassSexBar = (
    node,
    { key, color, label, summary, tooltip, selectable },
  ) => {
    node.setAttribute("role", "button");
    node.setAttribute("aria-pressed", "false");
    if (!selectable) {
      node.setAttribute("aria-disabled", "true");
      node.setAttribute("tabindex", "-1");
    }
    classSexBars.push({ node, key, color, label, summary, tooltip, selectable });

    if (selectable) {
      const toggle = () => {
        selectedClassSexKey = selectedClassSexKey === key ? null : key;
        applyClassSexSelection();
      };
      node.addEventListener("click", toggle);
      node.addEventListener("keydown", (event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        toggle();
      });
    }

    applyClassSexSelection();
  };

  const classes = [1, 2, 3].map((passengerClass) => {
    const groupRows = rows.filter(
      (row) => row[FIELD.pclass] === passengerClass,
    );
    return {
      passengerClass,
      groupRows,
      femaleRows: groupRows.filter((row) => row[FIELD.sex] === femaleIndex),
      maleRows: groupRows.filter((row) => row[FIELD.sex] === maleIndex),
    };
  });
  const insightNode = document.querySelector("#classInsight");
  if (insightNode) {
    const combinations = classes.flatMap((group) =>
      [
        { label: "女性", rows: group.femaleRows },
        { label: "男性", rows: group.maleRows },
      ]
        .filter((item) => item.rows.length)
        .map((item) => ({
          label: `${classTitles[group.passengerClass]}${item.label}`,
          rate: survivalRate(item.rows),
        })),
    );
    if (combinations.length) {
      const highest = combinations.reduce((best, item) =>
        item.rate > best.rate ? item : best,
      );
      const lowest = combinations.reduce((best, item) =>
        item.rate < best.rate ? item : best,
      );
      insightNode.innerHTML = `最高为 <strong>${highest.label} ${formatPercent(
        highest.rate,
      )}</strong>，最低为 <strong>${lowest.label} ${formatPercent(
        lowest.rate,
      )}</strong>，相差 ${(highest.rate - lowest.rate).toFixed(1)} 个百分点。`;
    }
  }

  if (!compact) {
    classes.forEach((group, groupIndex) => {
      const left = margin.left + groupIndex * groupWidth;
      const labelX = left + 12;
      const barX = left + 48;
      const maxBarWidth = groupWidth - 102;
      const valueX = left + groupWidth - 50;

      svg.appendChild(
        svgElement("rect", {
          x: left + 2,
          y: 2,
          width: groupWidth - 4,
          height: height - 4,
          rx: 8,
          fill: groupIndex % 2 ? "rgba(120,174,224,0.06)" : "rgba(243,163,210,0.075)",
        }),
      );

      const title = svgElement("text", {
        x: labelX,
        y: 24,
        class: "chart-label-strong",
      });
      title.textContent = classTitles[group.passengerClass];
      svg.appendChild(title);

      const count = svgElement("text", {
        x: barX,
        y: 24,
        class: "chart-label",
      });
      count.textContent = `${formatNumber(group.groupRows.length)} 人`;
      svg.appendChild(count);

      [0.25, 0.5, 0.75, 1].forEach((tick) => {
        const x = barX + maxBarWidth * tick;
        svg.appendChild(
          svgElement("line", {
            x1: x,
            x2: x,
            y1: 33,
            y2: 105,
            class: "chart-grid-line",
          }),
        );
      });

      [
        {
          rows: group.femaleRows,
          color: COLORS.female,
          label: "女性",
          y: 40,
        },
        {
          rows: group.maleRows,
          color: COLORS.male,
          label: "男性",
          y: 72,
        },
      ].forEach((series) => {
        const rate = survivalRate(series.rows);
        const label = svgElement("text", {
          x: labelX,
          y: series.y + 13,
          class: "chart-label",
        });
        label.textContent = series.label;
        svg.appendChild(label);

        const bar = svgElement("rect", {
          x: barX,
          y: series.y,
          width: series.rows.length ? Math.max((rate / 100) * maxBarWidth, 2) : 0,
          height: 18,
          rx: 3,
          fill: series.color,
          class: "chart-bar deck-bar class-sex-bar",
        });
        const tooltip = `${classTitles[group.passengerClass]}${series.label} · ${
          series.rows.length ? formatPercent(rate) : "无样本"
        } · ${formatNumber(series.rows.length)} 人`;
        addTooltipText(bar, tooltip);
        svg.appendChild(bar);
        registerClassSexBar(bar, {
          key: `${group.passengerClass}:${series.label}`,
          color: series.color,
          label: `${classTitles[group.passengerClass]}${series.label}`,
          summary: `${series.rows.length ? formatPercent(rate) : "无样本"}，${formatNumber(series.rows.length)} 人`,
          tooltip,
          selectable: series.rows.length > 0,
        });

        const value = svgElement("text", {
          x: valueX,
          y: series.y + 13,
          class: "chart-value",
        });
        value.textContent = series.rows.length ? formatPercent(rate) : "—";
        svg.appendChild(value);
      });
    });
    return;
  }

  const innerWidth = width - margin.left - margin.right;
  const groupHeight = 82;
  const barHeight = 17;
  [0, 25, 50, 75, 100].forEach((tick) => {
    const x = margin.left + (tick / 100) * innerWidth;
    svg.appendChild(
      svgElement("line", {
        x1: x,
        x2: x,
        y1: margin.top,
        y2: height - margin.bottom,
        class: tick === 0 ? "chart-axis-line" : "chart-grid-line",
      }),
    );
    const label = svgElement("text", {
      x,
      y: height - 4,
      "text-anchor": "middle",
      class: "chart-label",
    });
    label.textContent = `${tick}%`;
    svg.appendChild(label);
  });

  classes.forEach((group, groupIndex) => {
    const top = margin.top + groupIndex * groupHeight;
    const title = svgElement("text", {
      x: 0,
      y: top + 14,
      class: "chart-label-strong",
    });
    title.textContent = classTitles[group.passengerClass];
    svg.appendChild(title);

    const count = svgElement("text", {
      x: 0,
      y: top + 30,
      class: "chart-label",
    });
    count.textContent = `${formatNumber(group.groupRows.length)} 人`;
    svg.appendChild(count);

    [
      { rows: group.femaleRows, color: COLORS.female, label: "女性", y: top + 2 },
      { rows: group.maleRows, color: COLORS.male, label: "男性", y: top + 29 },
    ].forEach((series) => {
      const rate = survivalRate(series.rows);
      const bar = svgElement("rect", {
        x: margin.left,
        y: series.y,
        width: series.rows.length
          ? Math.max((rate / 100) * innerWidth, 2)
          : 0,
        height: barHeight,
        rx: 3,
        fill: series.color,
        class: "chart-bar deck-bar class-sex-bar",
      });
      const tooltip = `${classTitles[group.passengerClass]}${series.label} · ${
        series.rows.length ? formatPercent(rate) : "无样本"
      } · ${formatNumber(series.rows.length)} 人`;
      addTooltipText(bar, tooltip);
      svg.appendChild(bar);
      registerClassSexBar(bar, {
        key: `${group.passengerClass}:${series.label}`,
        color: series.color,
        label: `${classTitles[group.passengerClass]}${series.label}`,
        summary: `${series.rows.length ? formatPercent(rate) : "无样本"}，${formatNumber(series.rows.length)} 人`,
        tooltip,
        selectable: series.rows.length > 0,
      });

      const value = svgElement("text", {
        x: width - margin.right + 6,
        y: series.y + 13,
        class: "chart-value",
      });
      value.textContent = series.rows.length ? formatPercent(rate) : "—";
      svg.appendChild(value);
    });
  });
}

export function renderAgeChart(svg, rows) {
  const validRows = rows.filter(
    (row) => Number.isFinite(row[FIELD.age]) && row[FIELD.age] >= 0,
  );
  if (!validRows.length) {
    emptyChart(svg, "当前筛选下暂无有效年龄");
    return;
  }

  clearSvg(svg);
  const width = 470;
  const height = 260;
  const margin = { top: 16, right: 28, bottom: 33, left: 30 };
  const innerWidth = width - margin.left - margin.right;
  const innerHeight = height - margin.top - margin.bottom;
  const bins = Array.from({ length: 8 }, (_, index) => ({
    start: index * 10,
    end: index === 7 ? 90 : index * 10 + 9,
    total: 0,
    survived: 0,
  }));

  validRows.forEach((row) => {
    const index = Math.min(Math.floor(row[FIELD.age] / 10), 7);
    bins[index].total += 1;
    bins[index].survived += row[FIELD.survived];
  });

  const maxTotal = Math.max(...bins.map((bin) => bin.total), 1);
  const slot = innerWidth / bins.length;
  const barWidth = Math.min(32, slot * 0.62);

  [0, 25, 50, 75, 100].forEach((tick) => {
    const y = margin.top + innerHeight * (1 - tick / 100);
    svg.appendChild(
      svgElement("line", {
        x1: margin.left,
        x2: width - margin.right,
        y1: y,
        y2: y,
        class: tick === 0 ? "chart-axis-line" : "chart-grid-line",
      }),
    );
  });

  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);

  const linePoints = [];
  bins.forEach((bin, index) => {
    const x = margin.left + index * slot + slot / 2;
    const totalHeight = (bin.total / maxTotal) * innerHeight;
    const survivedHeight = bin.total
      ? (bin.survived / bin.total) * totalHeight
      : 0;
    const baseY = margin.top + innerHeight;

    const totalBar = svgElement("rect", {
      x: x - barWidth / 2,
      y: baseY - totalHeight,
      width: barWidth,
      height: totalHeight,
      rx: 2,
      fill: COLORS.total,
      class: "chart-bar",
    });
    addTooltipText(
      totalBar,
      `${bin.start}–${bin.end} 岁 · ${formatNumber(bin.total)} 人`,
    );
    svg.appendChild(totalBar);

    const survivedBar = svgElement("rect", {
      x: x - barWidth / 2,
      y: baseY - survivedHeight,
      width: barWidth,
      height: survivedHeight,
      rx: 2,
      fill: COLORS.survived,
      class: "chart-bar",
    });
    const rate = bin.total ? (bin.survived / bin.total) * 100 : 0;
    addTooltipText(
      survivedBar,
      `${bin.start}–${bin.end} 岁 · 生还 ${formatNumber(bin.survived)} 人 · ${formatPercent(rate)}`,
    );
    svg.appendChild(survivedBar);

    const label = svgElement("text", {
      x,
      y: height - 12,
      "text-anchor": "middle",
      class: "chart-label",
    });
    label.textContent = index === 7 ? "70+" : `${bin.start}`;
    svg.appendChild(label);

    linePoints.push({
      x,
      y: margin.top + innerHeight * (1 - rate / 100),
      rate,
      bin,
    });
  });

  const path = svgElement("path", {
    d: linePoints
      .map((point, index) => `${index ? "L" : "M"} ${point.x} ${point.y}`)
      .join(" "),
    class: "chart-line data-path-draw",
    pathLength: "1",
  });
  svg.appendChild(path);

  linePoints.forEach((point, index) => {
    const circle = svgElement("circle", {
      cx: point.x,
      cy: point.y,
      r: 3.6,
      fill: COLORS.teal,
      class: "chart-point data-point",
      style: `--point-delay:${index * 28}ms`,
    });
    addTooltipText(
      circle,
      `${point.bin.start}–${point.bin.end} 岁 · 生还率 ${formatPercent(point.rate)}`,
    );
    svg.appendChild(circle);
  });
}

export function renderFareChart(svg, rows) {
  const validRows = rows.filter(
    (row) =>
      Number.isFinite(row[FIELD.age]) &&
      row[FIELD.age] >= 0 &&
      Number.isFinite(row[FIELD.fare]) &&
      row[FIELD.fare] >= 0,
  );
  if (!validRows.length) {
    emptyChart(svg, "当前筛选下暂无有效票价与年龄");
    return;
  }

  clearSvg(svg);
  const width = 900;
  const height = 340;
  const margin = { top: 24, right: 24, bottom: 48, left: 88 };
  const innerWidth = width - margin.left - margin.right;
  const innerHeight = height - margin.top - margin.bottom;
  const maxAge = Math.max(90, ...validRows.map((row) => row[FIELD.age]));
  const maxLogFare = Math.log10(2100);
  const stride = Math.max(1, Math.ceil(validRows.length / 1100));
  const sample = validRows.filter((_, index) => index % stride === 0);
  const insightNode = document.querySelector("#fareInsight");
  if (insightNode) {
    const fares = validRows.map((row) => row[FIELD.fare]).sort((a, b) => a - b);
    const middle = medianValue(fares);
    const lowerRows = validRows.filter(
      (row) => row[FIELD.fare] <= middle,
    );
    const upperRows = validRows.filter(
      (row) => row[FIELD.fare] > middle,
    );
    const lowerRate = survivalRate(lowerRows);
    const upperRate = survivalRate(upperRows);
    insightNode.innerHTML = `票价中位数 <strong>£${middle.toFixed(
      2,
    )}</strong>；高票价组 ${formatPercent(upperRate)}，低票价组 ${formatPercent(
      lowerRate,
    )}，相差 ${(upperRate - lowerRate).toFixed(
      1,
    )} 个百分点。抽样显示 ${formatNumber(sample.length)} / ${formatNumber(
      validRows.length,
    )} 条。`;
  }

  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);

  const xScale = (age) => margin.left + (age / maxAge) * innerWidth;
  const yScale = (fare) =>
    margin.top +
    innerHeight -
    (Math.log10(Math.max(fare, 0) + 1) / maxLogFare) * innerHeight;

  [0, 20, 40, 60, 80].forEach((age) => {
    const x = xScale(age);
    svg.appendChild(
      svgElement("line", {
        x1: x,
        x2: x,
        y1: margin.top,
        y2: height - margin.bottom,
        class: age === 0 ? "chart-axis-line" : "chart-grid-line",
      }),
    );
    const label = svgElement("text", {
      x,
      y: height - 13,
      "text-anchor": "middle",
      class: "chart-label",
    });
    label.textContent = `${age}`;
    svg.appendChild(label);
  });

  [0, 10, 50, 200, 800, 2000].forEach((fare) => {
    const y = yScale(fare);
    svg.appendChild(
      svgElement("line", {
        x1: margin.left,
        x2: width - margin.right,
        y1: y,
        y2: y,
        class: "chart-grid-line",
      }),
    );
    const label = svgElement("text", {
      x: margin.left - 8,
      y: y + 3,
      "text-anchor": "end",
      class: "chart-label",
    });
    label.textContent = `£${fare}`;
    svg.appendChild(label);
  });

  const samplingLabel = svgElement("text", {
    x: width - margin.right,
    y: 14,
    "text-anchor": "end",
    class: "chart-label",
  });
  samplingLabel.textContent = `抽样显示 ${formatNumber(sample.length)} / ${formatNumber(validRows.length)} 条`;
  svg.appendChild(samplingLabel);

  sample.forEach((row, index) => {
    const survived = row[FIELD.survived] === 1;
    const circle = svgElement("circle", {
      cx: xScale(row[FIELD.age]),
      cy: yScale(row[FIELD.fare]),
      r: survived ? 2.35 : 2,
      fill: survived ? COLORS.survived : COLORS.died,
      opacity: survived ? 0.66 : 0.42,
      class: "chart-point data-point",
      style: `--point-delay:${Math.min(index * 1.5, 180)}ms`,
    });
    addTooltipText(
      circle,
      `${survived ? "生还" : "未生还"} · ${row[FIELD.age].toFixed(1)} 岁 · £${row[FIELD.fare].toFixed(2)}`,
    );
    svg.appendChild(circle);
  });

  const xTitle = svgElement("text", {
    x: width - margin.right,
    y: height - 13,
    "text-anchor": "end",
    class: "chart-label",
  });
  xTitle.textContent = "年龄";
  svg.appendChild(xTitle);
}

export function renderFamilyChart(svg, rows) {
  if (!rows.length) {
    emptyChart(svg, "当前筛选下暂无样本");
    return;
  }

  clearSvg(svg);
  const width = 420;
  const height = 210;
  const margin = { top: 15, right: 20, bottom: 30, left: 35 };
  const innerWidth = width - margin.left - margin.right;
  const innerHeight = height - margin.top - margin.bottom;
  const maxFamily = 11;
  const series = Array.from({ length: maxFamily }, (_, index) => {
    const familySize = index + 1;
    const familyRows = rows.filter(
      (row) => row[FIELD.familySize] === familySize,
    );
    return {
      familySize,
      count: familyRows.length,
      rate: survivalRate(familyRows),
    };
  });

  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  [0, 25, 50, 75, 100].forEach((tick) => {
    const y = margin.top + innerHeight * (1 - tick / 100);
    svg.appendChild(
      svgElement("line", {
        x1: margin.left,
        x2: width - margin.right,
        y1: y,
        y2: y,
        class: tick === 0 ? "chart-axis-line" : "chart-grid-line",
      }),
    );
    const label = svgElement("text", {
      x: margin.left - 7,
      y: y + 3,
      "text-anchor": "end",
      class: "chart-label",
    });
    label.textContent = tick === 0 || tick === 100 ? `${tick}%` : "";
    svg.appendChild(label);
  });

  const pointFor = (item, index) => ({
    x: margin.left + (index / (series.length - 1)) * innerWidth,
    y: margin.top + innerHeight * (1 - item.rate / 100),
  });

  const path = svgElement("path", {
    d: series
      .map((item, index) => {
        const point = pointFor(item, index);
        return `${index ? "L" : "M"} ${point.x} ${point.y}`;
      })
      .join(" "),
    class: "chart-line data-path-draw",
    pathLength: "1",
  });
  svg.appendChild(path);

  series.forEach((item, index) => {
    const point = pointFor(item, index);
    const circle = svgElement("circle", {
      cx: point.x,
      cy: point.y,
      r: 3.2,
      fill: COLORS.teal,
      class: "chart-point data-point",
      style: `--point-delay:${index * 25}ms`,
    });
    addTooltipText(
      circle,
      `${item.familySize} 人同行 · ${formatNumber(item.count)} 人 · ${formatPercent(item.rate, 2)}`,
    );
    svg.appendChild(circle);

    if ([0, 2, 4, 6, 8, 10].includes(index)) {
      const label = svgElement("text", {
        x: point.x,
        y: height - 10,
        "text-anchor": "middle",
        class: "chart-label",
      });
      label.textContent = `${item.familySize}`;
      svg.appendChild(label);
    }
  });
}

export function renderPortPanel(container, rows, dictionaries, activePort) {
  const translatedNames = {
    Southampton: "南安普顿",
    Cherbourg: "瑟堡",
    Queenstown: "皇后镇",
  };
  const cityNames = {
    Southampton: "England",
    Cherbourg: "France",
    Queenstown: "Ireland",
  };
  const dateLabels = {
    Southampton: "04.10",
    Cherbourg: "04.10",
    Queenstown: "04.11",
  };
  const overallRate = survivalRate(rows);
  const requestedIndex = activePort === "all" ? null : Number(activePort);
  const singleIndex =
    Number.isInteger(requestedIndex) &&
    requestedIndex >= 0 &&
    requestedIndex < dictionaries.embarked.length
      ? requestedIndex
      : null;
  const ports = dictionaries.embarked.map((name, index) => {
    const portRows = rows.filter((row) => row[FIELD.embarked] === index);
    const classes = [1, 2, 3].map((passengerClass, classIndex) => {
      const classRows = portRows.filter(
        (row) => row[FIELD.pclass] === passengerClass,
      );
      return {
        passengerClass,
        label: `${passengerClass}${passengerClass === 1 ? "st" : passengerClass === 2 ? "nd" : "rd"}`,
        count: classRows.length,
        color: NEWSPAPER_CLASS_COLORS[classIndex],
      };
    });
    const rate = survivalRate(portRows);
    return {
      name,
      translatedName: translatedNames[name] || name,
      city: cityNames[name] || "Port",
      date: dateLabels[name] || "",
      index,
      count: portRows.length,
      rate,
      delta: portRows.length ? rate - overallRate : NaN,
      classes,
    };
  });
  const visiblePorts =
    singleIndex === null ? ports : ports.filter((port) => port.index === singleIndex);
  const large = singleIndex !== null;

  function donutSvg(port) {
    const dimension = large ? 226 : 116;
    const center = dimension / 2;
    const radius = large ? 72 : 40;
    const ringWidth = large ? 22 : 13;
    const circumference = Math.PI * 2 * radius;
    const survivalRadius = large ? 92 : 50;
    const survivalCircumference = Math.PI * 2 * survivalRadius;
    let cumulative = 0;
    const segments = port.classes
      .filter((entry) => entry.count > 0)
      .map((entry) => {
        const length = (entry.count / port.count) * circumference;
        const dash = `<circle
          cx="${center}"
          cy="${center}"
          r="${radius}"
          fill="none"
          stroke="${entry.color}"
          stroke-width="${ringWidth}"
          stroke-dasharray="${Math.max(0, length - 1.5)} ${circumference}"
          stroke-dashoffset="${-cumulative}"
          transform="rotate(-90 ${center} ${center})"
        />`;
        cumulative += length;
        return dash;
      })
      .join("");
    const survivalDash = Number.isFinite(port.rate)
      ? (survivalCircumference * port.rate) / 100
      : 0;
    return `
      <svg
        viewBox="0 0 ${dimension} ${dimension}"
        width="100%"
        role="img"
        aria-label="${port.translatedName}，${formatNumber(port.count)} 人，生还率 ${formatPercent(port.rate)}"
        style="display:block;overflow:visible"
      >
        <circle
          cx="${center}"
          cy="${center}"
          r="${survivalRadius}"
          fill="none"
          stroke="rgba(243,242,238,0.18)"
          stroke-width="${large ? 4 : 3}"
        />
        <circle
          cx="${center}"
          cy="${center}"
          r="${survivalRadius}"
          fill="none"
          stroke="#ff7a58"
          stroke-width="${large ? 4 : 3}"
          stroke-linecap="round"
          stroke-dasharray="${survivalDash} ${survivalCircumference}"
          transform="rotate(-90 ${center} ${center})"
        />
        <circle
          cx="${center}"
          cy="${center}"
          r="${radius}"
          fill="none"
          stroke="rgba(243,242,238,0.16)"
          stroke-width="${ringWidth + 2}"
        />
        ${segments}
        <text
          x="${center}"
          y="${center - 2}"
          text-anchor="middle"
          fill="${NEWSPAPER_PAPER}"
          font-family="JetBrains Mono, monospace"
          font-size="${large ? 24 : 15}"
          font-weight="500"
        >${formatNumber(port.count)}</text>
        <text
          x="${center}"
          y="${center + (large ? 17 : 11)}"
          text-anchor="middle"
          fill="rgba(243,242,238,0.62)"
          font-family="JetBrains Mono, monospace"
          font-size="${large ? 9 : 7}"
        >PASSENGERS</text>
      </svg>
    `;
  }

  function legendHtml(port, stacked = false) {
    return port.classes
      .map((entry) => {
        const share = port.count ? (entry.count / port.count) * 100 : NaN;
        return `
          <div style="display:${stacked ? "grid" : "flex"};align-items:center;justify-content:space-between;gap:${stacked ? "2px" : "8px"};min-width:0">
            <span style="display:inline-flex;align-items:center;gap:5px;min-width:0;color:rgba(243,242,238,0.78);font-family:var(--mono);font-size:10px">
              <i aria-hidden="true" style="display:inline-block;width:7px;height:7px;border-radius:50%;background:${entry.color};box-shadow:0 0 0 1px rgba(243,242,238,0.16)"></i>
              ${entry.label}
            </span>
            <span style="color:${NEWSPAPER_PAPER};font-family:var(--mono);font-size:10px;white-space:nowrap">
              ${entry.count ? formatNumber(entry.count) : "—"} · ${entry.count ? formatPercent(share) : "—"}
            </span>
          </div>
        `;
      })
      .join("");
  }

  container.style.gridTemplateRows = large
    ? "minmax(0, 1fr)"
    : "repeat(3, minmax(0, 1fr))";
  container.innerHTML = visiblePorts
    .map((port) => {
      const active = activePort === String(port.index);
      const deltaText = Number.isFinite(port.delta)
        ? `${port.delta >= 0 ? "+" : ""}${port.delta.toFixed(1)} pp`
        : "—";
      const classSummary = port.classes
        .map((entry) => `${entry.label} ${formatNumber(entry.count)}`)
        .join("，");
      return `
        <button
          type="button"
          class="port-card ${active ? "is-active" : ""}"
          data-port="${port.index}"
          aria-pressed="${active}"
          aria-label="${port.translatedName}，${formatNumber(port.count)} 人，生还率 ${formatPercent(port.rate)}，${classSummary}"
          data-tooltip="${port.translatedName} · ${formatNumber(port.count)} 人 · ${formatPercent(port.rate)} · 较全体 ${deltaText}"
          style="
            display:grid;
            grid-template-columns:${large ? "minmax(0, 1fr)" : "112px minmax(0, 1fr)"};
            grid-template-rows:auto;
            align-items:center;
            gap:${large ? "12px" : "10px"};
            min-height:0;
            padding:${large ? "18px" : "10px 12px"};
            border:1px solid ${active ? "rgba(255,122,88,0.9)" : "rgba(243,242,238,0.2)"} !important;
            border-radius:0;
            color:${NEWSPAPER_PAPER};
            background:linear-gradient(145deg,#18313a,#0d161b 72%) !important;
            text-align:${large ? "center" : "left"};
            cursor:pointer;
          "
        >
          <div style="min-width:0;${large ? "width:min(100%,226px);margin:0 auto" : ""}">
            ${donutSvg(port)}
          </div>
          <div style="display:grid;gap:5px;min-width:0">
            <div style="display:flex;align-items:baseline;justify-content:${large ? "center" : "space-between"};gap:8px">
              <h4 style="margin:0;color:${NEWSPAPER_PAPER}!important;font-family:var(--display);font-size:${large ? "24px" : "16px"};font-weight:500">
                ${port.translatedName}
              </h4>
              <span style="color:rgba(243,242,238,0.56);font-family:var(--mono);font-size:9px">
                ${port.date}
              </span>
            </div>
            <div style="display:flex;align-items:baseline;justify-content:${large ? "center" : "flex-start"};gap:8px">
              <strong style="color:#ff7a58!important;font-family:var(--display);font-size:${large ? "38px" : "25px"};font-weight:500;line-height:1">
                ${port.count ? formatPercent(port.rate) : "—"}
              </strong>
              <span style="color:rgba(243,242,238,0.66);font-family:var(--mono);font-size:10px">
                ${deltaText} vs all
              </span>
            </div>
            <div style="display:grid;grid-template-columns:${large ? "repeat(3,minmax(0,1fr))" : "1fr"};gap:${large ? "8px" : "4px"};padding-top:6px;border-top:1px solid rgba(243,242,238,0.16)">
              ${legendHtml(port, large)}
            </div>
            <span style="color:rgba(243,242,238,0.46);font-family:var(--mono);font-size:8px">
              ${port.city} · ${formatNumber(port.count)} 人
            </span>
          </div>
        </button>
      `;
    })
    .join("");
}

export function renderRiskList(container, rows) {
  if (!rows.length) {
    container.innerHTML = '<p class="chart-annotation">当前筛选下暂无样本</p>';
    return;
  }
  const items = [
    ["听见警报", FIELD.alarmHeard],
    ["救生衣可用", FIELD.lifeJacket],
    ["获得艇位", FIELD.lifeboatAssigned],
    ["完成撤离", FIELD.evacuationCompleted],
  ];
  container.innerHTML = items
    .map(([label, index]) => {
      const count = rows.filter((row) => row[index] === 1).length;
      const share = (count / rows.length) * 100;
      return `
        <div class="risk-item">
          <span>${label}</span>
          <div class="risk-track"><i style="--value:${share.toFixed(1)}%"></i></div>
          <strong>${share.toFixed(1)}%</strong>
        </div>
      `;
    })
    .join("");
}

export function renderMobilityBars(container, rows, dictionaries) {
  const groups = dictionaries.mobility
    .map((name, index) => {
      const groupRows = rows.filter((row) => row[FIELD.mobility] === index);
      return { name, rows: groupRows, rate: survivalRate(groupRows) };
    })
    .filter((group) => group.rows.length)
    .sort((a, b) => b.rate - a.rate);

  if (!groups.length) {
    container.innerHTML = '<p class="chart-annotation">当前筛选下暂无样本</p>';
    return;
  }
  const translated = {
    Mobile: "行动自如",
    Assisted: "需要协助",
    Wheelchair: "轮椅出行",
  };
  container.innerHTML = groups
    .map(
      (group) => `
        <div class="mobility-item">
          <h4>
            <span>${translated[group.name] || group.name}</span>
            <strong>${formatPercent(group.rate)} · ${formatNumber(group.rows.length)} 人</strong>
          </h4>
          <div class="mobility-track"><i style="--value:${group.rate.toFixed(1)}%"></i></div>
        </div>
      `,
    )
    .join("");
}

export function renderScoreSummary(container, rows) {
  const strongLeakage = (
    window.__TITANIC_LEAKAGE_FIELDS__ || []
  ).includes("SurvivalProbabilityScore");
  const leakageBadge = strongLeakage
    ? '<div class="data-leakage-badge">结果字段 · 非先验条件</div>'
    : "";
  if (!rows.length) {
    container.innerHTML = `${leakageBadge}<div><span>当前样本</span><strong>—</strong></div>`;
    return;
  }
  const scoreRows = rows.filter(
    (row) => Number.isFinite(row[FIELD.survivalScore]) && row[FIELD.survivalScore] >= 0,
  );
  const survivedScores = scoreRows.filter(
    (row) => row[FIELD.survived] === 1,
  );
  const diedScores = scoreRows.filter((row) => row[FIELD.survived] === 0);
  const mean = (list) =>
    list.length
      ? list.reduce((sum, row) => sum + row[FIELD.survivalScore], 0) /
        list.length
      : NaN;

  container.innerHTML = `
    ${leakageBadge}
    <div>
      <span>生还者均分</span>
      <strong>${Number.isFinite(mean(survivedScores)) ? mean(survivedScores).toFixed(3) : "—"}</strong>
    </div>
    <div>
      <span>未生还者均分</span>
      <strong>${Number.isFinite(mean(diedScores)) ? mean(diedScores).toFixed(3) : "—"}</strong>
    </div>
  `;
}

export function renderSummaryTable(container, rows, dictionaries) {
  const labelMaps = {
    Sex: { Female: "女性", Male: "男性" },
    Pclass: { 1: "头等舱", 2: "二等舱", 3: "三等舱" },
    AgeBand: {
      Child: "儿童",
      Teen: "少年",
      Adult: "成人",
      Senior: "长者",
      Unknown: "年龄未知",
    },
    CabinType: {
      Suite: "套房",
      Balcony: "阳台舱",
      Oceanview: "海景舱",
      Interior: "内舱",
      Shared: "合住舱",
      Unknown: "舱型未知",
    },
    Embarked: {
      Southampton: "南安普顿",
      Cherbourg: "瑟堡",
      Queenstown: "皇后镇",
    },
  };
  const groupLabels = {
    Sex: "性别",
    Pclass: "舱等",
    AgeBand: "年龄段",
    CabinType: "舱型",
    Embarked: "登船港",
  };
  const specifications = [
    { key: "Sex", field: FIELD.sex, dictionary: dictionaries.sex },
    {
      key: "Pclass",
      field: FIELD.pclass,
      values: [
        { value: 1, label: "1" },
        { value: 2, label: "2" },
        { value: 3, label: "3" },
      ],
    },
    {
      key: "AgeBand",
      field: FIELD.ageBand,
      dictionary: dictionaries.ageBand,
    },
    {
      key: "CabinType",
      field: FIELD.cabinType,
      dictionary: dictionaries.cabinType,
    },
    {
      key: "Embarked",
      field: FIELD.embarked,
      dictionary: dictionaries.embarked,
    },
  ];
  const overallRate = survivalRate(rows);
  const bodyRows = [];

  for (const specification of specifications) {
    const values =
      specification.values ||
      specification.dictionary.map((label, value) => ({ value, label }));
    const groupRows = values
      .map(({ value, label }) => {
        const segment = rows.filter(
          (row) => row[specification.field] === value,
        );
        return {
          label,
          count: segment.length,
          survived: segment.reduce((sum, row) => sum + row[FIELD.survived], 0),
          rate: survivalRate(segment),
        };
      })
      .filter((item) => item.count);

    if (!groupRows.length) continue;
    bodyRows.push(`
      <tr class="table-group-row">
        <td colspan="5">${groupLabels[specification.key]}</td>
      </tr>
    `);
    groupRows
      .sort((a, b) => b.rate - a.rate)
      .forEach((item) => {
        const displayLabel =
          labelMaps[specification.key]?.[item.label] ||
          labelMaps[specification.key]?.[String(item.label)] ||
          item.label;
        bodyRows.push(`
          <tr>
            <td>${displayLabel}</td>
            <td>${formatNumber(item.count)}</td>
            <td>${formatNumber(item.survived)}</td>
            <td>${formatPercent(item.rate)}</td>
            <td>${item.rate - overallRate >= 0 ? "+" : ""}${(item.rate - overallRate).toFixed(1)}</td>
          </tr>
        `);
      });
  }

  if (!bodyRows.length) {
    container.innerHTML = '<p class="chart-annotation">当前筛选下暂无样本</p>';
    return;
  }

  container.innerHTML = `
    <table class="ledger-table">
      <thead>
        <tr>
          <th scope="col">分组</th>
          <th scope="col">样本</th>
          <th scope="col">生还</th>
          <th scope="col">生还率</th>
          <th scope="col">较总体</th>
        </tr>
      </thead>
      <tbody>${bodyRows.join("")}</tbody>
    </table>
  `;
}

export function renderDeckChart(svg, deckData, selectedDeck = null) {
  clearSvg(svg);
  if (!deckData.length) {
    emptyChart(svg, "当前筛选下暂无甲板样本");
    return;
  }

  const compact = window.matchMedia("(max-width: 900px)").matches;
  const width = compact ? 500 : 960;
  const height = compact ? 280 : 86;
  const margin = compact
    ? { top: 8, right: 66, bottom: 20, left: 82 }
    : { top: 4, right: 64, bottom: 4, left: 58 };
  const innerWidth = width - margin.left - margin.right;
  const rowHeight = compact ? 34 : 11;
  const barHeight = compact ? 17 : 7;
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);

  if (!compact) {
    const columnWidth = (width - 20) / deckData.length;
    const baseY = 62;
    const plotHeight = 43;
    svg.appendChild(
      svgElement("line", {
        x1: 10,
        x2: width - 10,
        y1: baseY + 1,
        y2: baseY + 1,
        class: "chart-axis-line",
      }),
    );

    deckData.forEach((item, index) => {
      const selected = selectedDeck === item.code;
      const dimmed = selectedDeck !== null && !selected;
      const color = DECK_COLOR_BY_CODE[item.code] || item.color;
      const left = 10 + index * columnWidth;
      const centerX = left + columnWidth / 2;
      svg.appendChild(
        svgElement("rect", {
          x: left + 3,
          y: 3,
          width: columnWidth - 6,
          height: height - 6,
          rx: 7,
          fill: selectedDeck === null ? color : selected ? color : "#f2f0f2",
          opacity: selectedDeck === null ? 0.1 : selected ? 0.2 : 1,
        }),
      );

      const label = svgElement("text", {
        x: centerX,
        y: 14,
        "text-anchor": "middle",
        class: "chart-label-strong",
      });
      label.textContent = item.code;
      svg.appendChild(label);

      const bar = svgElement("rect", {
        x: centerX - 12,
        y: baseY - (item.rate / 100) * plotHeight,
        width: 24,
        height: Math.max((item.rate / 100) * plotHeight, 2),
        rx: 3,
        fill: dimmed ? "#c5c3c9" : color,
        opacity: 1,
        class: `chart-bar deck-bar ${selected ? "is-selected" : ""}`,
        "data-deck-code": item.code,
        role: "button",
      });
      addTooltipText(
        bar,
        `${item.label} · 生还率 ${formatPercent(item.rate, 2)} · ${formatNumber(item.count)} 人`,
      );
      bar.setAttribute(
        "aria-label",
        `${item.label}生还率${formatPercent(item.rate, 2)}`,
      );
      svg.appendChild(bar);

      const value = svgElement("text", {
        x: centerX,
        y: baseY + 18,
        "text-anchor": "middle",
        class: "chart-value",
      });
      value.textContent = formatPercent(item.rate);
      svg.appendChild(value);
    });
    return;
  }

  [0, 50, 100].forEach((tick) => {
    const x = margin.left + (tick / 100) * innerWidth;
    svg.appendChild(
      svgElement("line", {
        x1: x,
        x2: x,
        y1: compact ? 0 : 2,
        y2: height - margin.bottom,
        class: tick === 0 ? "chart-axis-line" : "chart-grid-line",
      }),
    );
  });

  deckData.forEach((item, index) => {
    const y = margin.top + index * rowHeight;
    const selected = selectedDeck === item.code;
    const dimmed = selectedDeck !== null && !selected;
    const color = DECK_COLOR_BY_CODE[item.code] || item.color;
    const label = svgElement("text", {
      x: 0,
      y: y + (compact ? 14 : 8),
      class: "chart-label-strong",
    });
    label.textContent = compact ? `${item.code} 甲板` : item.code;
    svg.appendChild(label);

    if (compact) {
      const countLabel = svgElement("text", {
        x: 0,
        y: y + 29,
        class: "chart-label",
      });
      countLabel.textContent = `${formatNumber(item.count)} 人`;
      svg.appendChild(countLabel);
    }

    const bar = svgElement("rect", {
      x: margin.left,
      y: y + (compact ? 4 : 1),
      width: (item.rate / 100) * innerWidth,
      height: barHeight,
      rx: 2,
      fill: dimmed ? "#c5c3c9" : color,
      opacity: 1,
      class: `chart-bar deck-bar ${selected ? "is-selected" : ""}`,
      "data-deck-code": item.code,
      role: "button",
    });
    addTooltipText(
      bar,
      `${item.label} · 生还率 ${formatPercent(item.rate, 2)} · ${formatNumber(item.count)} 人`,
    );
    bar.setAttribute("aria-label", `${item.label}生还率${formatPercent(item.rate, 2)}`);
    svg.appendChild(bar);

    const value = svgElement("text", {
      x: width - margin.right + 12,
      y: y + (compact ? 17 : 9),
      class: "chart-value",
    });
    value.textContent = formatPercent(item.rate);
    svg.appendChild(value);
  });
}

export function renderDeckLegend(container, deckData, selectedDeck) {
  if (!deckData.length) {
    container.innerHTML = "";
    return;
  }
  container.innerHTML = deckData
    .map(
      (item) => {
        const color = DECK_COLOR_BY_CODE[item.code] || item.color;
        return `
        <button
          type="button"
          class="deck-zone-chip ${selectedDeck === item.code ? "is-active" : ""}"
          data-deck-code="${item.code}"
          style="--deck-color:${
            selectedDeck === null || selectedDeck === item.code
              ? color
              : "#c5c3c9"
          }"
          aria-pressed="${selectedDeck === item.code}"
        >
          <i aria-hidden="true"></i>
          <span>${item.code}</span>
          <strong>${formatPercent(item.rate)}</strong>
        </button>
      `;
      },
    )
    .join("");
}

export function renderDeckDetail(
  container,
  { deck = null, rows = [], allRows = [], dictionaries = null } = {},
) {
  if (!container) return;
  if (!deck) {
    container.innerHTML = "";
    return;
  }

  const deckMeta = DECK_ZONES.find((entry) => entry.code === deck);
  const deckIndex = Array.isArray(dictionaries?.deck)
    ? dictionaries.deck.indexOf(deck)
    : -1;
  if (!deckMeta || deckIndex < 0) {
    container.innerHTML = "";
    return;
  }

  const currentRows = Array.isArray(rows) ? rows : [];
  const totalRows = Array.isArray(allRows) ? allRows : [];
  const deckRows = currentRows.filter((row) => row[FIELD.deck] === deckIndex);
  if (!deckRows.length) {
    container.innerHTML =
      '<p class="panel-note">当前筛选下该甲板暂无样本。</p>';
    return;
  }

  const classColors = [
    "var(--data-violet)",
    "var(--data-pink)",
    "var(--data-sky)",
  ];
  const classLabels = ["1st", "2nd", "3rd"];
  const classData = [1, 2, 3].map((passengerClass, index) => {
    const group = deckRows.filter(
      (row) => row[FIELD.pclass] === passengerClass,
    );
    return {
      passengerClass,
      label: classLabels[index],
      color: classColors[index],
      rows: group,
      count: group.length,
      rate: group.length ? survivalRate(group) : NaN,
    };
  });
  const overallRate = totalRows.length ? survivalRate(totalRows) : NaN;
  const rateDelta = Number.isFinite(overallRate)
    ? survivalRate(deckRows) - overallRate
    : NaN;
  const deckShare = totalRows.length
    ? (deckRows.length / totalRows.length) * 100
    : NaN;
  const deltaText = Number.isFinite(rateDelta)
    ? `${rateDelta >= 0 ? "+" : ""}${rateDelta.toFixed(1)} pp`
    : "—";
  const composition = classData
    .filter((entry) => entry.count > 0)
    .map(
      (entry) => `
        <i
          aria-hidden="true"
          style="width:${(entry.count / deckRows.length) * 100}%;background:${entry.color}"
        ></i>
      `,
    )
    .join("");
  const compositionLabel = classData
    .filter((entry) => entry.count > 0)
    .map(
      (entry) =>
        `${entry.label} ${formatPercent((entry.count / deckRows.length) * 100)}`,
    )
    .join(" · ");

  container.innerHTML = `
    <div style="display:flex;justify-content:space-between;gap:8px;align-items:baseline">
      <span class="panel-note">船舱等级构成</span>
      <span class="panel-note">较全量 ${deltaText}</span>
    </div>
    <div
      class="deck-detail-composition"
      role="img"
      aria-label="${deckMeta.label}舱等构成：${compositionLabel}"
      style="display:flex;width:100%;height:10px;overflow:hidden;border-radius:9999px;background:var(--bone)"
    >
      ${composition}
    </div>
    <div
      style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px"
      aria-label="${deckMeta.label}各舱等生还率"
    >
      ${classData
        .map(
          (entry) => `
            <div style="min-width:0">
              <span class="panel-note" style="display:block">
                <i
                  aria-hidden="true"
                  style="display:inline-block;width:6px;height:6px;margin-right:5px;border-radius:50%;background:${entry.color}"
                ></i>
                ${entry.label}
              </span>
              <strong class="chart-value" style="display:block;margin-top:3px">
                ${entry.count ? formatPercent(entry.rate) : "—"}
              </strong>
              <small class="panel-note">${entry.count ? `${formatNumber(entry.count)} 人` : "无样本"}</small>
            </div>
          `,
        )
        .join("")}
    </div>
    <p class="panel-note">
      ${formatNumber(deckRows.length)} 人 · 占全量 ${formatPercent(deckShare)}
      · 全量基准 ${formatPercent(overallRate, 2)}
    </p>
  `;
}

export function renderRoleExperience(
  container,
  { role, rows = [], allRows = [], dictionaries = null } = {},
) {
  if (!container) return;
  container.style.minWidth = "0";
  container.style.maxWidth = "100%";
  container.style.overflow = "hidden";
  if (!role || !dictionaries?.ageBand) {
    container.innerHTML =
      '<p class="role-pending">当前样本中没有完全匹配的登船身份。</p>';
    return;
  }

  const ageBandIndex = dictionaries.ageBand.indexOf(role.ageBand);
  const currentRows = Array.isArray(rows) ? rows : [];
  const totalRows = Array.isArray(allRows) ? allRows : [];
  const matchedRows = currentRows.filter(
    (row) =>
      row[FIELD.sex] === role.sex &&
      row[FIELD.pclass] === role.pclass &&
      row[FIELD.ageBand] === ageBandIndex &&
      row[FIELD.embarked] === role.embarked,
  );

  if (!matchedRows.length) {
    container.innerHTML =
      '<p class="role-pending" role="status">当前样本中没有完全匹配的登船身份。</p>';
    return;
  }

  const matchedRate = survivalRate(matchedRows);
  const overallRate = totalRows.length ? survivalRate(totalRows) : NaN;
  const delta = Number.isFinite(overallRate) ? matchedRate - overallRate : NaN;
  const deltaText = Number.isFinite(delta)
    ? `${delta >= 0 ? "+" : ""}${delta.toFixed(1)} pp`
    : "—";
  const classData = [1, 2, 3].map((passengerClass, index) => {
    const group = matchedRows.filter(
      (row) => row[FIELD.pclass] === passengerClass,
    );
    return {
      passengerClass,
      label: `${passengerClass}${passengerClass === 1 ? "st" : passengerClass === 2 ? "nd" : "rd"}`,
      color: NEWSPAPER_CLASS_COLORS[index],
      count: group.length,
      share: (group.length / matchedRows.length) * 100,
    };
  });
  const deckData = DECK_ZONES.map((zone) => {
    const deckIndex = dictionaries.deck?.indexOf(zone.code) ?? -1;
    return {
      ...zone,
      count:
        deckIndex < 0
          ? 0
          : matchedRows.filter((row) => row[FIELD.deck] === deckIndex).length,
    };
  });
  const maxDeckCount = Math.max(1, ...deckData.map((entry) => entry.count));
  const fares = matchedRows
    .map((row) => row[FIELD.fare])
    .filter((value) => Number.isFinite(value) && value >= 0);
  const medianFare = medianValue(fares);
  const fareMissing = matchedRows.filter(
    (row) => !Number.isFinite(row[FIELD.fare]) || row[FIELD.fare] < 0,
  ).length;
  const ageMissing = matchedRows.filter(
    (row) => !Number.isFinite(row[FIELD.age]) || row[FIELD.age] < 0,
  ).length;

  const classSegments = classData
    .filter((entry) => entry.count > 0)
    .map(
      (entry) =>
        `<i aria-hidden="true" style="display:block;width:${entry.share}%;height:100%;background:${entry.color}"></i>`,
    )
    .join("");
  const classLegend = classData
    .map(
      (entry) => `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;min-width:0">
          <span style="display:inline-flex;align-items:center;gap:6px;font-family:var(--mono);font-size:11px">
            <i aria-hidden="true" style="display:block;width:7px;height:7px;border-radius:50%;background:${entry.color}"></i>
            ${entry.label}
          </span>
          <span style="font-family:var(--mono);font-size:11px;white-space:nowrap">
            ${entry.count ? formatNumber(entry.count) : "—"} · ${entry.count ? formatPercent(entry.share) : "—"}
          </span>
        </div>
      `,
    )
    .join("");
  const deckBars = deckData
    .map(
      (entry) => `
        <div style="display:grid;grid-template-rows:auto 34px auto;gap:3px;justify-items:center;min-width:0" aria-label="${entry.label} ${formatNumber(entry.count)} 人">
          <span style="font-family:var(--mono);font-size:10px;font-weight:600">${entry.code}</span>
          <span style="display:flex;align-items:flex-end;width:100%;height:34px;background:rgba(23,32,39,0.08)">
            <i style="display:block;width:100%;height:${entry.count ? Math.max(3, (entry.count / maxDeckCount) * 100) : 0}%;background:var(--route)"></i>
          </span>
          <small style="font-family:var(--mono);font-size:8px;color:var(--charcoal);white-space:nowrap">${entry.count ? formatNumber(entry.count) : "0"}</small>
        </div>
      `,
    )
    .join("");

  container.innerHTML = `
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:14px;align-items:start">
      <section style="min-width:0;padding-top:7px;border-top:1px solid var(--fine-rule)">
        <p class="panel-note">同组样本</p>
        <p style="display:flex;align-items:baseline;gap:7px;margin:4px 0 0">
          <strong style="font-family:var(--display);font-size:32px;font-weight:500;line-height:1">${formatNumber(matchedRows.length)}</strong>
          <span>人</span>
        </p>
        <p style="margin:5px 0 0">
          生还率 <strong style="font-family:var(--mono);font-size:16px">${formatPercent(matchedRate)}</strong>
        </p>
      </section>
      <section style="min-width:0;padding-top:7px;border-top:1px solid var(--fine-rule)">
        <p class="panel-note">与全体基准相比</p>
        <p style="margin:4px 0 0">
          <strong style="font-family:var(--display);font-size:30px;font-weight:500;color:var(--route)">${deltaText}</strong>
        </p>
        <p style="margin:5px 0 0">
          同组 ${formatPercent(matchedRate)} · 全体 ${formatPercent(overallRate)}
        </p>
      </section>
      <section style="min-width:0;padding-top:7px;border-top:1px solid var(--fine-rule)">
        <p class="panel-note">甲板分布</p>
        <div style="display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px;margin-top:6px" aria-label="匹配样本的 A 到 G 甲板分布">
          ${deckBars}
        </div>
      </section>
    </div>
    <div style="display:grid;gap:6px;margin-top:12px;padding-top:9px;border-top:1px solid var(--fine-rule)">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px">
        <span class="panel-note">舱等构成</span>
        <span class="panel-note">当前合成样本</span>
      </div>
      <div
        role="img"
        aria-label="匹配样本舱等构成：${classData.map((entry) => `${entry.label} ${entry.count} 人`).join("，")}"
        style="display:flex;width:100%;height:8px;overflow:hidden;border-radius:9999px;background:rgba(23,32,39,0.08)"
      >
        ${classSegments}
      </div>
      <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px">
        ${classLegend}
      </div>
    </div>
    <p class="panel-note" style="margin:10px 0 0;padding-top:8px;border-top:1px solid var(--fine-rule)">
      中位票价 ${Number.isFinite(medianFare) ? `£${medianFare.toFixed(2)}` : "—"}
      · 票价缺失 ${formatNumber(fareMissing)}
      · 年龄缺失 ${formatNumber(ageMissing)}
      · 结果仅描述当前合成样本，不作历史因果推断。
    </p>
  `;
}
