# Agent B：04 航程构成与 08 登船角色实现

## 修改范围

- `js/charts.js`
  - 重写 `renderPortPanel(container, rows, dictionaries, activePort)`
  - 新增并导出 `renderRoleExperience(container, context)`
- 本说明文档。
- 未修改页面结构、数据契约、预处理数据、3D 模块或登船证身份区。

## 04 航程构成

### 数据口径

- 使用 `FIELD.embarked` 定位港口。
- 使用 `FIELD.pclass` 将每名乘客分为 1st / 2nd / 3rd。
- 使用 `FIELD.survived` 计算生还率。
- 圆环面积表示当前样本人数。
- 全体基准为传入 `rows` 的整体生还率。

### 展示行为

- `activePort === "all"` 时显示三个港口小多图。
- 选择单个港口时显示一张大型圆环。
- 每张图显示 N、舱等构成、生还率以及相对全体基准的百分点差。
- 圆环外轨道表示生还率，不把生还率映射为整块颜色。
- 点击卡片继续使用现有 `data-port` 筛选联动。
- 报纸配色固定为：
  - 1st `#ff4b2b`
  - 2nd `#9a9286`
  - 3rd `#172027`
- 港口图使用独立深色底板和纸色文字，不依赖页面父级背景。

## 08 角色体验

### 接口

```js
renderRoleExperience(container, {
  role,
  rows,
  allRows,
  dictionaries,
});
```

`main.js` 已通过 `chartRenderers.renderRoleExperience` 自动调用。

### 匹配规则

同时满足以下条件：

- `FIELD.sex === role.sex`
- `FIELD.pclass === role.pclass`
- `FIELD.ageBand === dictionaries.ageBand.indexOf(role.ageBand)`
- `FIELD.embarked === role.embarked`

### 输出

- 匹配样本 N 和生还率。
- 全体样本生还率、百分点差。
- 匹配样本的舱等构成。
- A–G 甲板分布。
- 中位票价。
- 票价缺失数和年龄缺失数。
- 零匹配时显示明确空状态，不生成虚假百分比。

角色分析分为“同组样本”“与全体基准相比”“甲板分布”三部分，底部补充舱等构成和数据完整性。

## 数据与风险

- 所有计算均基于当前传入行，不读取结果泄漏字段解释因果。
- 页面文案明确这些结果是当前合成样本中的匹配结果，不代表真实历史统计。
- 角色变化和全局筛选变化会由 `main.js` 重新调用渲染函数。
