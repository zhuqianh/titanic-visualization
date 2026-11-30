import { FIELD, survivalRate } from "./data-contract.js";
import { DECK_ZONES } from "./deck-config.js";

const SVG_NS = "http://www.w3.org/2000/svg";

function dictionaryIndex(values, label) {
  const expected = String(label).toLowerCase();
  return values.findIndex((value) => String(value).toLowerCase() === expected);
}

const COLORS = {
  ink: "#1d1d1b",
  inkSoft: "#69645f",
  faint: "#7a746d",
  grid: "rgba(29,29,27,0.16)",
  line: "rgba(29,29,27,0.45)",
  paper: "#e2dedb",
  female: "#b45243",
  male: "#3d6d85",
  survived: "#b7462f",
  died: "#667680",
  teal: "#4e7d73",
  ochre: "#b07a36",
  total: "#cdc6be",
};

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
      value: formatNumber(rows.length),
      small: "人",
      detail: `占全部样本 <strong>${formatPercent(share)}</strong>`,
    },
    {
      label: "当前生还率",
      icon: "activity",
      value: currentRate.toFixed(1),
      small: "%",
      detail:
        rows.length === 0
          ? "当前筛选下暂无样本"
          : `较全量 <strong>${rateDelta >= 0 ? "+" : ""}${rateDelta.toFixed(1)} pp</strong>`,
    },
    {
      label: "女性 − 男性",
      icon: "scale",
      value: Number.isFinite(sexGap) ? sexGap.toFixed(1) : "—",
      small: Number.isFinite(sexGap) ? "pp" : "",
      detail:
        femaleRows.length && maleRows.length
          ? `女性 <strong>${formatPercent(femaleRate)}</strong> / 男性 <strong>${formatPercent(maleRate)}</strong>`
          : "筛选后缺少一侧样本",
    },
    {
      label: "头等舱 / 三等舱",
      icon: "layers-3",
      value: Number.isFinite(classRatio) ? `${classRatio.toFixed(1)}×` : "—",
      small: "",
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
          <div class="kpi-value">${card.value}<small>${card.small}</small></div>
          <p class="kpi-detail">${card.detail}</p>
        </article>
      `,
    )
    .join("");

  if (window.lucide) window.lucide.createIcons({ attrs: { "stroke-width": 1.6 } });
}

export function renderClassSexChart(svg, rows, dictionaries) {
  if (!rows.length) {
    emptyChart(svg, "当前筛选下暂无乘客样本");
    return;
  }

  clearSvg(svg);
  const width = 760;
  const height = 342;
  const margin = { top: 20, right: 70, bottom: 34, left: 124 };
  const innerWidth = width - margin.left - margin.right;
  const classTitles = { 1: "头等舱", 2: "二等舱", 3: "三等舱" };
  const femaleIndex = dictionaryIndex(dictionaries.sex, "female");
  const maleIndex = dictionaryIndex(dictionaries.sex, "male");
  const groupHeight = 92;
  const barHeight = 19;
  const barGap = 10;

  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  const defs = svgElement("defs");
  const clip = svgElement("clipPath", { id: "class-bars-clip" });
  clip.appendChild(
    svgElement("rect", {
      x: margin.left,
      y: margin.top,
      width: innerWidth,
      height: 280,
    }),
  );
  defs.appendChild(clip);
  svg.appendChild(defs);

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
      y: height - 12,
      "text-anchor": "middle",
      class: "chart-label",
    });
    label.textContent = `${tick}%`;
    svg.appendChild(label);
  });

  [1, 2, 3].forEach((passengerClass, groupIndex) => {
    const groupRows = rows.filter(
      (row) => row[FIELD.pclass] === passengerClass,
    );
    const femaleRows = groupRows.filter(
      (row) => row[FIELD.sex] === femaleIndex,
    );
    const maleRows = groupRows.filter((row) => row[FIELD.sex] === maleIndex);
    const top = margin.top + groupIndex * groupHeight + 4;
    const centerY = top + 28;

    const title = svgElement("text", {
      x: 0,
      y: centerY - 7,
      class: "chart-label-strong",
    });
    title.textContent = `${classTitles[passengerClass]}`;
    svg.appendChild(title);

    const count = svgElement("text", {
      x: 0,
      y: centerY + 11,
      class: "chart-label",
    });
    count.textContent = `${formatNumber(groupRows.length)} 人`;
    svg.appendChild(count);

    [
      { rows: femaleRows, color: COLORS.female, label: "女性", offset: 0 },
      {
        rows: maleRows,
        color: COLORS.male,
        label: "男性",
        offset: barHeight + barGap,
      },
    ].forEach((series) => {
      const rate = survivalRate(series.rows);
      const barWidth = (rate / 100) * innerWidth;
      const y = top + series.offset;
      const bar = svgElement("rect", {
        x: margin.left,
        y,
        width: Math.max(barWidth, 0),
        height: barHeight,
        rx: 2,
        fill: series.color,
        class: "chart-bar",
        "fill-opacity": series.rows.length ? 1 : 0.18,
      });
      addTooltipText(
        bar,
        `${classTitles[passengerClass]}${series.label} · ${
          series.rows.length ? formatPercent(rate) : "无样本"
        } · ${formatNumber(series.rows.length)} 人`,
      );
      svg.appendChild(bar);

      const value = svgElement("text", {
        x: margin.left + innerWidth + 12,
        y: y + 14,
        class: "chart-value",
      });
      value.textContent = series.rows.length
        ? formatPercent(rate)
        : "—";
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
    class: "chart-line",
  });
  svg.appendChild(path);

  linePoints.forEach((point) => {
    const circle = svgElement("circle", {
      cx: point.x,
      cy: point.y,
      r: 3.6,
      fill: COLORS.teal,
      class: "chart-point",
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
  const width = 840;
  const height = 300;
  const margin = { top: 18, right: 20, bottom: 36, left: 46 };
  const innerWidth = width - margin.left - margin.right;
  const innerHeight = height - margin.top - margin.bottom;
  const maxAge = Math.max(90, ...validRows.map((row) => row[FIELD.age]));
  const maxLogFare = Math.log10(2100);
  const stride = Math.max(1, Math.ceil(validRows.length / 1100));
  const sample = validRows.filter((_, index) => index % stride === 0);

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

  sample.forEach((row) => {
    const survived = row[FIELD.survived] === 1;
    const circle = svgElement("circle", {
      cx: xScale(row[FIELD.age]),
      cy: yScale(row[FIELD.fare]),
      r: survived ? 2.35 : 2,
      fill: survived ? COLORS.survived : COLORS.died,
      opacity: survived ? 0.66 : 0.42,
      class: "chart-point",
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
    class: "chart-line",
  });
  svg.appendChild(path);

  series.forEach((item, index) => {
    const point = pointFor(item, index);
    const circle = svgElement("circle", {
      cx: point.x,
      cy: point.y,
      r: 3.2,
      fill: COLORS.teal,
      class: "chart-point",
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

  container.innerHTML = dictionaries.embarked
    .map((name, index) => {
      const portRows = rows.filter((row) => row[FIELD.embarked] === index);
      return `
        <button
          type="button"
          class="port-card ${activePort === String(index) ? "is-active" : ""}"
          data-port="${index}"
        >
          <h4>${translatedNames[name] || name}</h4>
          <strong>${formatPercent(survivalRate(portRows))}</strong>
          <p>${cityNames[name] || "Port"} · ${dateLabels[name] || ""} · ${formatNumber(portRows.length)} 人</p>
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
  if (!rows.length) {
    container.innerHTML = "<div><span>当前样本</span><strong>—</strong></div>";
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

  const width = 760;
  const height = 268;
  const margin = { top: 8, right: 70, bottom: 20, left: 104 };
  const innerWidth = width - margin.left - margin.right;
  const rowHeight = 35;
  const barHeight = 18;
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);

  [0, 25, 50, 75, 100].forEach((tick) => {
    const x = margin.left + (tick / 100) * innerWidth;
    svg.appendChild(
      svgElement("line", {
        x1: x,
        x2: x,
        y1: 0,
        y2: height - margin.bottom,
        class: tick === 0 ? "chart-axis-line" : "chart-grid-line",
      }),
    );
  });

  deckData.forEach((item, index) => {
    const y = margin.top + index * rowHeight;
    const selected = selectedDeck === item.code;
    const label = svgElement("text", {
      x: 0,
      y: y + 14,
      class: "chart-label-strong",
    });
    label.textContent = `${item.code} 甲板`;
    svg.appendChild(label);

    const countLabel = svgElement("text", {
      x: 0,
      y: y + 29,
      class: "chart-label",
    });
    countLabel.textContent = `${formatNumber(item.count)} 人`;
    svg.appendChild(countLabel);

    const bar = svgElement("rect", {
      x: margin.left,
      y: y + 4,
      width: (item.rate / 100) * innerWidth,
      height: barHeight,
      rx: 1,
      fill: item.color,
      opacity:
        selectedDeck === null || selected ? 1 : 0.28,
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
      y: y + 17,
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
      (item) => `
        <button
          type="button"
          class="deck-zone-chip ${selectedDeck === item.code ? "is-active" : ""}"
          data-deck-code="${item.code}"
          style="--deck-color:${item.color}"
          aria-pressed="${selectedDeck === item.code}"
        >
          <i aria-hidden="true"></i>
          <span>${item.code}</span>
          <strong>${formatPercent(item.rate)}</strong>
        </button>
      `,
    )
    .join("");
}
