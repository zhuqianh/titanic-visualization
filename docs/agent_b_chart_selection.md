# 舱等 × 性别条形图选择态

## 范围

本次改动只涉及 `js/charts.js` 中 `renderClassSexChart(svg, rows, dictionaries)`
的内部交互和可访问性状态，并新增本文档。未修改页面结构、全局筛选、CSS、三维
船体、数据契约或数据文件。

## 数据口径

- 六个条形仍按当前筛选后的 `rows` 聚合。
- 舱等沿用 `FIELD.pclass` 的 `1 / 2 / 3`。
- 性别索引沿用数据字典中的 `female / male`。
- 每条生还率仍由 `survivalRate()` 根据当前筛选样本重新计算。
- 函数签名、调用方式和图表数据接口不变。

## 交互逻辑

- 鼠标单击有样本的单条数据时进入选择态。
- 条形获得键盘焦点后，按 Enter 或 Space 执行相同的选择逻辑。
- 再次激活已选中的条形会取消选择，恢复所有条形的分类颜色。
- 选中条形保持女性粉色或男性蓝色，并增加墨色描边。
- 其他有样本条形改为灰色 `#c5c3c9`，让选中项和背景数据形成明确对比。
- 选择只影响本图的显示状态，不改变全局筛选，也不改变其他图表的数据。
- 选择状态保存在本次 `renderClassSexChart()` 调用内；筛选重绘或图表进入空状态
  后会自然重置，不保留已经失效的旧分组。

## 可访问性

- 有样本的条形使用 `role="button"`、`tabindex="0"` 和 `aria-pressed`。
- `aria-label` 包含舱等、性别、生还率、样本数、当前选择状态及键盘操作提示。
- 无样本条形标记为 `aria-disabled="true"`，并从 Tab 顺序中移除。
- 选择态同时使用颜色、描边、`aria-pressed` 和文本标签，不单独依赖颜色传达状态。
- 原有 `data-tooltip` 机制继续工作；选中后提示文本追加“已选中”。

## 验证与风险

- 使用 `node --check js/charts.js` 做语法检查。
- 未修改 CSS，因此交互状态依赖 SVG 属性及现有 `.deck-bar` 焦点样式。
- 选择态是图表内的临时状态，不持久化、不写入 URL，也不会跨筛选或刷新恢复。
- 零样本条形不可选择，避免键盘停留在不可见的数据标记上。

## 甲板 3D 详情面板

### 接口

Agent C 通过 `chartRenderers.renderDeckDetail(container, context)` 调用：

```js
renderDeckDetail(container, {
  deck,
  rows,
  allRows,
  dictionaries,
});
```

- `deck` 为 `A`–`G` 或 `null`。
- `rows` 是当前筛选后的乘客数据。
- `allRows` 是未筛选的全量数据，用于全体生还率基准。
- `dictionaries` 用于把甲板代码映射到 `FIELD.deck` 的数值索引。

### 行为

- `deck` 为 `null` 时清空容器，继续依赖 `.deck-detail-panel:empty` 隐藏面板。
- 当前甲板没有样本时显示空状态，不伪造 0% 生还率。
- 选中甲板后显示甲板人数、占全量比例和相对全量生还率差。
- 舱等构成条使用 1st / 2nd / 3rd 的固定数据色。
- 舱等明细同时显示样本数和生还率；零样本舱等显示 `—`。
- 所有统计均从当前筛选后的甲板行重新聚合，不改变原有统计口径。
- 函数只负责渲染，不管理选中状态；甲板状态仍由 `main.js` 的
  `selectedDeck` 统一维护。

### 接入说明

- `renderDeckDetail` 从 `js/charts.js` 导出，`main.js` 通过现有
  `import * as chartRenderers` 调用。
- 不需要新增自定义事件，也不需要修改数据契约。
- 面板初始为空时由现有 CSS 自动隐藏。
