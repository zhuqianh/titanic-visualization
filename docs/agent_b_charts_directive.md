# Agent B 指令：把图表改成现代感的动态数据图像

## 0. 目标与审美前提

**旧载体 × 新图像**：纸张是 1912 年的，数据是 2026 年的。

图表和 3D 必须用现代语言——干净的高对比数据色、等宽数字、生长动画、入场渐显、数值滚动、hover 发光与浮层、平滑过渡。它们应像"嵌在旧报纸版面里的一块现代显示屏"。

**禁止**：给图表加网点/做旧滤镜、把数据色压成灰褐、让图表模仿印刷瑕疵。载体做旧，数据不做旧。

## 1. 文件边界

允许修改：

- `js/data-contract.js`（仅只读引用，不改口径与字段顺序）
- `js/charts.js`
- `js/chart-lab.js`
- `css/data-color.css`（数据令牌独占）

不负责：页面框架、航程状态、3D 生命周期。禁止修改 `index.html`、`js/main.js`、`js/ship-model.js`、`js/voyage-map.js`。

**CSS 冲突规避**：`css/design-system.css`、`css/editorial.css`、`css/voyage-edition.css` 归 Agent C；B 只从这些文件读取 `--paper-*` 等载体令牌，不修改。字体变量已由 Agent C 在 `docs/agent_c_typography_directive.md` 统一，B 不改字体定义。

## 2. 具体任务

### 2.1 统一配色语义

当前性别、舱等 1/2/3、甲板 A–G、港口各有独立配色，图例散落在不同面板。收敛到一张语义表，全部从 `css/data-color.css` 的 CSS 变量读取：

- 性别：女性、男性各一色，全站一致。
- 舱等：1/2/3 三色，与甲板色带、港口卡片共用同一语义映射。
- 甲板：A–G 色带与 3D 船体、热力矩阵、条形图一一对应。
- 提供色盲友好的替代方案，避免仅靠颜色区分。

### 2.2 现代质感

图表容器改为高对比"数据 plate"：浅色实底或深色玻璃卡片、细网格、等宽数字。移除任何网点/做旧滤镜，让图表看起来像清晰显示屏，与纸张纹理形成材质对比。

### 2.3 动效

- 条形从 0 生长、路径 `stroke-dashoffset` 生长、散点 stagger 渐显。
- 数值滚动计数。
- 筛选切换时平滑过渡，避免整页重绘闪烁。
- hover 高亮与 tooltip。
- `prefers-reduced-motion: reduce` 下全部关闭。

### 2.4 去重

第 6 章桑基图（SEX→CLASS→OUTCOME）与第 7 章马赛克图（CLASS×SEX→OUTCOME）编码同一关系。保留一个"身份→结果"主图，另一个换成不同视角，例如年龄×票价密度。热力矩阵保留。

### 2.5 抽样标注

`renderFareChart` 当前用 `stride = Math.max(1, Math.ceil(validRows.length / 1100))` 抽样（约 1,100 / 19,437 条）。必须在图注写明"抽样显示约 1,100 / 19,437 条"，避免读者误以为是全量。

### 2.6 文案动态化

- `classInsight`、`fareInsight`、`lifeboatInsight`、`scoreSummary` 及各 diagram 的 title/body 全部从 rows 重算。
- 全局数字从 Agent A 的 `meta.narrative` 读取。
- 删除对 `2.19` / `5485` / `7.49` / `600` / `19,400` 的硬编码。

### 2.7 结果泄漏字段降级

- 救生艇 100% 不再做主视觉大数字，改为小字 + 警示角标。
- 概率分数分布图加"结果字段"标签，说明不是船上可观测的先验条件。
- 风险提示文案与 Agent A 的 `leakageFields` 保持一致。

### 2.8 无障碍

- SVG `role="img"` + `<desc>`。
- 键盘可达（含 Enter/Space 触发图表交互）。
- 对比度 ≥ 4.5:1。
- 图注与 tooltip 提供文字替代。

## 3. 接口契约（不得改动）

- `FIELD` 索引、`EXPECTED_FIELDS`、`validateDashboardPayload` 的校验规则。
- `filterPassengers` 的 AND 语义。
- `renderKpis`、`renderClassSexChart`、`renderFareChart`、`renderPortPanel`、`renderSummaryTable`、`renderAgeRidgeDiagram`、`renderSankeyDiagram` 等 `render*` 函数签名。
- 图表挂载点 id 与 `data-*` 属性。

## 4. 验收标准

1. `node --check js/charts.js` 与 `node --check js/chart-lab.js` 通过。
2. 筛选联动后所有图表数值正确，无硬编码残留。
3. 桌面 1600×900 与移动 390×844 截图无溢出、无重叠。
4. 系统开启"减少动态效果"后，入场动画关闭但图表完整可读。
5. 配色从 CSS 变量读取，`grep -n 'data-' css/data-color.css` 能看到统一令牌。
6. 不修改 Agent C 拥有的文件。

## 5. 协作顺序

等待 Agent A 产出 `meta.narrative` 与 `meta.leakageFields` 后开始；与 Agent C 并行；完成后交给集成层合并。
