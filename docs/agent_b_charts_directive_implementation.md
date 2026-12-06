# Agent B 图表现代化实现说明

## 修改文件

- `js/charts.js`
- `js/chart-lab.js`
- `css/data-color.css`
- 本说明文档

未修改 `index.html`、`js/main.js`、`js/ship-model.js`、`js/voyage-map.js` 或数据契约。

## 统一配色

`css/data-color.css` 新增统一语义令牌：

- `--data-sex-female` / `--data-sex-male`
- `--data-class-1` / `-2` / `-3`
- `--data-deck-a` 至 `--data-deck-g`
- `--data-survived` / `--data-died`
- `--data-text` / `--data-muted` / `--data-grid` / `--data-axis`
- `--data-plate-*`

JavaScript 通过 `getComputedStyle()` 读取这些变量，避免图表、港口、热力矩阵和甲板图各维护一套颜色。

另提供 `:root[data-color-vision="deuteranopia"]` 色盲友好令牌覆盖。所有分类同时保留文字标签、位置、数值或形状编码。

## 数据 plate

图表框统一为高对比数据 plate：

- 实色底板和细网格
- 清晰边框与轻量阴影
- 表格数字使用 tabular numerals
- 深色港口图保留独立深色 plate

未给图表添加网点、做旧或印刷故障滤镜。

## 动效

- `.chart-bar` / `.deck-bar`：缩放生长。
- `.chart-point` / `.data-point`：错峰入场。
- `.data-path-draw`：路径绘制。
- `.data-plate-in`：数据单元入场。
- KPI 与动态数字使用 `animateNumber()` 滚动计数。
- hover/focus 使用轻微的发光与过渡。
- `prefers-reduced-motion: reduce` 下全部动画、过渡和位移关闭，内容保持完整。

## 去重

保留身份分类流图 `renderSankeyDiagram()`。

`renderMarimekkoDiagram()` 保留原导出名称以兼容调用方，但内部改为
“年龄 × 对数票价”的双密度 plate：

- Survived / Not survived 两个小多图
- 年龄横轴、对数票价纵轴
- 颜色越深表示密度越高
- 单元格可聚焦、可点击并通过 tooltip 显示人数

这样第 6 章与第 7 章不再编码同一套
`SEX × CLASS → OUTCOME` 关系。

集成注意：第 7 章 `index.html` 中仍由 Agent C 维护的静态 kicker
`CLASS × SEX` 和标题“人群的横截面”需要改为年龄 × 票价相关文案。
B 已动态更新该图的 readout 与 SVG 描述，但不越权修改 `index.html`。

## 抽样标注

`renderFareChart()` 使用实际抽样数量在图内显示：

```text
抽样显示 N / M 条
```

`N` 和 `M` 均由当前数据计算，不再写死。

## 动态文案与数字

- B 文件内已移除 `2.19`、`5485`、`7.49`、`600`、`19,400` 等硬编码数字。
- `renderKpis()` 从 `allRows` 计算叙事数字，供页面中的事实摘要动态更新。
- `classInsight` 从当前舱等 × 性别组合重算。
- `fareInsight` 从当前有效票价、高低组和抽样规模重算。
- 年龄已知数、缺失数、字段数量和样本总量均从当前 rows / payload 计算。

当前 `dashboard_data.json` 尚未包含 `meta.narrative` 和
`meta.leakageFields`，因此实现保留计算回退，并支持通过
`window.__TITANIC_NARRATIVE__` 注入 Agent A 的元数据。

## 结果泄漏字段降级

- 救生艇大数字降低字号，并增加“结果字段”角标。
- 概率分数面板增加“结果字段 · 非先验条件”标签。
- 分数均值和关联信息继续从 rows 重算。
- 未使用泄漏字段做解释性图表或因果文案。

## 无障碍

- 图表 SVG 继续使用 `role="img"` 和 desc。
- 可交互条、点、密度单元保留键盘 Enter/Space。
- tooltip 提供数值与单位文字替代。
- 颜色不是唯一编码，标签、数字和位置继续保留。
