import { FIELD, survivalRate } from "./data-contract.js";
import { formatNumber, formatPercent } from "./charts.js";

const SVG_NS = "http://www.w3.org/2000/svg";

const PORT_META = {
  Southampton: {
    label: "Southampton",
    cn: "南安普顿",
    x: 826,
    y: 153,
    labelX: 846,
    labelY: 141,
    align: "start",
  },
  Cherbourg: {
    label: "Cherbourg",
    cn: "瑟堡",
    x: 782,
    y: 190,
    labelX: 798,
    labelY: 205,
    align: "start",
  },
  Queenstown: {
    label: "Queenstown",
    cn: "皇后镇",
    x: 704,
    y: 142,
    labelX: 686,
    labelY: 124,
    align: "middle",
  },
};

function node(name, attributes = {}) {
  const svgNode = document.createElementNS(SVG_NS, name);
  for (const [key, value] of Object.entries(attributes)) {
    if (value !== undefined && value !== null) svgNode.setAttribute(key, value);
  }
  return svgNode;
}

export class VoyageMap {
  constructor(svg, onPortSelect) {
    this.svg = svg;
    this.onPortSelect = onPortSelect;
    this.dictionaries = null;
    this.rows = [];
    this.activePort = "all";
  }

  update(rows, dictionaries, activePort = "all") {
    this.rows = rows;
    this.dictionaries = dictionaries;
    this.activePort = activePort;
    this.render();
  }

  render() {
    const svg = this.svg;
    while (svg.firstChild) svg.removeChild(svg.firstChild);

    const defs = node("defs");
    defs.innerHTML = `
      <pattern id="voyage-grid" width="56" height="56" patternUnits="userSpaceOnUse">
        <path d="M 56 0 L 0 0 0 56" fill="none" stroke="rgba(255,255,255,0.07)" stroke-width="1"/>
      </pattern>
      <filter id="route-glow" x="-20%" y="-20%" width="140%" height="140%">
        <feGaussianBlur stdDeviation="2.5" result="blur"/>
        <feMerge>
          <feMergeNode in="blur"/>
          <feMergeNode in="SourceGraphic"/>
        </feMerge>
      </filter>
      <clipPath id="voyage-clip">
        <rect x="0" y="0" width="1000" height="430" rx="2"/>
      </clipPath>
    `;
    svg.appendChild(defs);

    const grid = node("rect", {
      x: 0,
      y: 0,
      width: 1000,
      height: 430,
      fill: "url(#voyage-grid)",
    });
    svg.appendChild(grid);

    this.drawCoastlines(svg);
    this.drawRoute(svg);
    this.drawIceberg(svg);
    this.drawPorts(svg);
    this.drawCompass(svg);
  }

  drawCoastlines(svg) {
    const northAmerica = node("g", {
      fill: "rgba(255,255,255,0.055)",
      stroke: "rgba(255,255,255,0.16)",
      "stroke-width": 1,
    });
    northAmerica.innerHTML = `
      <path d="M-30 34 C46 47 88 72 89 106 C131 113 152 139 147 168
        C172 183 190 206 171 227 C154 244 117 237 96 261
        C79 283 91 318 51 338 C23 353 -17 348 -40 331 L-40 -10 Z"/>
      <path d="M15 327 C67 319 91 335 108 370 C116 389 93 402 72 389
        C48 374 30 360 9 351 Z"/>
    `;
    svg.appendChild(northAmerica);

    const europe = node("g", {
      fill: "rgba(255,255,255,0.07)",
      stroke: "rgba(255,255,255,0.17)",
      "stroke-width": 1,
    });
    europe.innerHTML = `
      <path d="M1018 -18 L1018 389 C987 367 963 354 946 324
        C914 317 891 295 892 268 C864 258 848 235 855 213
        C824 198 814 177 822 152 C800 132 815 107 838 104
        C841 77 869 56 898 62 C919 39 954 33 972 49
        C995 44 1010 27 1018 -18 Z"/>
      <path d="M747 171 C770 160 789 169 793 191 C795 215 775 236 751 230
        C727 222 723 184 747 171 Z"/>
      <path d="M660 113 C684 96 709 102 719 122 C725 142 708 160 685 157
        C661 154 646 131 660 113 Z"/>
    `;
    svg.appendChild(europe);

    const southAmerica = node("path", {
      d: "M244 399 C266 374 302 370 325 385 C348 401 342 425 317 436 L277 436 C253 429 234 417 244 399 Z",
      fill: "rgba(255,255,255,0.03)",
      stroke: "rgba(255,255,255,0.1)",
      "stroke-width": 1,
    });
    svg.appendChild(southAmerica);

    const labels = [
      { x: 70, y: 204, text: "NORTH AMERICA" },
      { x: 911, y: 151, text: "EUROPE" },
      { x: 352, y: 278, text: "NORTH ATLANTIC" },
    ];
    labels.forEach((label) => {
      const text = node("text", {
        x: label.x,
        y: label.y,
        fill: "rgba(255,255,255,0.22)",
        "font-family": "Cascadia Mono, monospace",
        "font-size": 8,
        "letter-spacing": "2",
      });
      text.textContent = label.text;
      svg.appendChild(text);
    });
  }

  drawRoute(svg) {
    const route =
      "M 826 153 C 800 147 789 159 782 190 C 757 177 733 154 704 142 C 585 104 438 144 315 208 C 280 226 244 240 210 246";

    svg.appendChild(
      node("path", {
        d: route,
        fill: "none",
        stroke: "rgba(255,255,255,0.17)",
        "stroke-width": 1,
      }),
    );

    const line = node("path", {
      d: route,
      fill: "none",
      stroke: "#e6a18d",
      "stroke-width": "1.6",
      "stroke-dasharray": "7 6",
      "stroke-linecap": "round",
      filter: "url(#route-glow)",
    });
    svg.appendChild(line);

    const ship = node("g", {
      filter: "url(#route-glow)",
    });
    ship.innerHTML = `
      <circle r="6" fill="#c85d43"/>
      <path d="M -8 0 L 7 -4 L 4 0 L 7 4 Z" fill="#fff7e8"/>
      <animateMotion dur="13s" repeatCount="indefinite" rotate="auto"
        path="${route}"/>
    `;
    svg.appendChild(ship);

    const iceberg = node("g", {
      transform: "translate(498 207)",
    });
    iceberg.innerHTML = `
      <path d="M -11 9 L -4 -13 L 2 -3 L 9 -17 L 15 8 Z"
        fill="rgba(208,232,232,0.17)" stroke="rgba(208,232,232,0.55)" stroke-width="1"/>
      <text x="0" y="26" text-anchor="middle" fill="rgba(255,255,255,0.38)"
        font-family="Cascadia Mono, monospace" font-size="7" letter-spacing="1">ICE FIELD</text>
    `;
    svg.appendChild(iceberg);

    const newYork = this.makeEndPoint(210, 246, "New York", "纽约", "end", -14, 9);
    svg.appendChild(newYork);
  }

  drawIceberg(svg) {
    const dangerZone = node("circle", {
      cx: 498,
      cy: 206,
      r: 63,
      fill: "none",
      stroke: "rgba(208,232,232,0.11)",
      "stroke-dasharray": "2 8",
    });
    svg.appendChild(dangerZone);
  }

  drawPorts(svg) {
    if (!this.dictionaries) return;
    const total = Math.max(this.rows.length, 1);

    this.dictionaries.embarked.forEach((name, index) => {
      const meta = PORT_META[name];
      if (!meta) return;
      const portRows = this.rows.filter((row) => row[FIELD.embarked] === index);
      const share = portRows.length / total;
      const radius = 8 + Math.sqrt(share) * 16;
      const active = this.activePort === String(index);
      const group = node("g", {
        transform: `translate(${meta.x} ${meta.y})`,
        class: `map-port ${active ? "is-active" : ""}`,
        role: "button",
        tabindex: "0",
        "aria-label": `${meta.cn}，样本 ${formatNumber(portRows.length)}，生还率 ${formatPercent(survivalRate(portRows))}`,
      });
      group.dataset.port = String(index);
      group.dataset.tooltip = `${meta.cn} · ${formatNumber(portRows.length)} 人 · 生还率 ${formatPercent(survivalRate(portRows))}`;

      const halo = node("circle", {
        r: radius + 7,
        fill: active ? "rgba(230,161,141,0.12)" : "rgba(255,255,255,0.025)",
        stroke: active ? "rgba(230,161,141,0.7)" : "rgba(255,255,255,0.16)",
        "stroke-width": 1,
      });
      group.appendChild(halo);

      const circle = node("circle", {
        r: radius,
        fill: active ? "#c85d43" : "#dc8b72",
        stroke: "#102c3a",
        "stroke-width": 3,
      });
      group.appendChild(circle);

      const count = node("text", {
        y: 3,
        "text-anchor": "middle",
        fill: "#fff9ee",
        "font-family": "Cascadia Mono, monospace",
        "font-size": radius > 16 ? 8 : 7,
        "font-weight": 600,
      });
      count.textContent = formatNumber(portRows.length);
      group.appendChild(count);

      svg.appendChild(group);

      const portLabel = node("text", {
        x: meta.labelX,
        y: meta.labelY,
        "text-anchor": meta.align,
        fill: active ? "#fff8ec" : "rgba(255,255,255,0.75)",
        "font-family": "Iowan Old Style, Baskerville, serif",
        "font-size": 13,
      });
      portLabel.textContent = meta.cn;
      svg.appendChild(portLabel);

      const subLabel = node("text", {
        x: meta.labelX,
        y: meta.labelY + 12,
        "text-anchor": meta.align,
        fill: "rgba(255,255,255,0.34)",
        "font-family": "Cascadia Mono, monospace",
        "font-size": 7,
        "letter-spacing": "1",
      });
      subLabel.textContent = meta.label.toUpperCase();
      svg.appendChild(subLabel);
    });
  }

  makeEndPoint(x, y, label, cn, align, offsetX, offsetY) {
    const group = node("g", { transform: `translate(${x} ${y})` });
    group.innerHTML = `
      <circle r="5" fill="#f2f0e8"/>
      <circle r="10" fill="none" stroke="rgba(255,255,255,0.22)"/>
    `;
    const text = node("text", {
      x: offsetX,
      y: offsetY,
      "text-anchor": align,
      fill: "rgba(255,255,255,0.8)",
      "font-family": "Iowan Old Style, Baskerville, serif",
      "font-size": 13,
    });
    text.textContent = cn;
    group.appendChild(text);
    const sub = node("text", {
      x: offsetX,
      y: offsetY + 12,
      "text-anchor": align,
      fill: "rgba(255,255,255,0.32)",
      "font-family": "Cascadia Mono, monospace",
      "font-size": 7,
      "letter-spacing": "1",
    });
    sub.textContent = label.toUpperCase();
    group.appendChild(sub);
    return group;
  }

  drawCompass(svg) {
    const group = node("g", { transform: "translate(938 336)" });
    group.innerHTML = `
      <circle r="28" fill="none" stroke="rgba(255,255,255,0.12)"/>
      <circle r="19" fill="none" stroke="rgba(255,255,255,0.08)"/>
      <path d="M 0 -25 L 5 0 L 0 4 L -5 0 Z" fill="#e6a18d"/>
      <path d="M 0 25 L 5 0 L 0 -4 L -5 0 Z" fill="rgba(255,255,255,0.2)"/>
      <text x="0" y="-34" text-anchor="middle" fill="rgba(255,255,255,0.42)"
        font-family="Cascadia Mono, monospace" font-size="8">N</text>
    `;
    svg.appendChild(group);
  }

  bindEvents(root) {
    const selectPort = (event) => {
      const target = event.target.closest("[data-port]");
      if (!target) return;
      const value = target.dataset.port;
      this.onPortSelect?.(this.activePort === value ? "all" : value);
    };
    root.addEventListener("click", selectPort);
    root.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      const target = event.target.closest("[data-port]");
      if (!target) return;
      event.preventDefault();
      this.onPortSelect?.(
        this.activePort === target.dataset.port ? "all" : target.dataset.port,
      );
    });
  }
}
