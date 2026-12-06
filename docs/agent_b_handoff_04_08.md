# Agent B：04 航程构成与 08 登船角色

## 当前前端接口

- 04 航程页容器：`#portPanel`
- 08 角色页数据容器：`#roleAnalysis`
- 登船证身份区：`#rolePassIdentity`，由 Agent C 维护。
- 角色选择事件：`window` 上的 `titanic:role-select`
- 事件 detail：`{ role }`
- role 字段：

```js
{
  sex: 0 | 1,        // 0 = female, 1 = male
  pclass: 1 | 2 | 3,
  ageBand: "Child" | "Teen" | "Adult" | "Senior",
  embarked: 0 | 1 | 2
}
```

## 04 航程页任务

将右侧港口卡片的纯数字摘要升级为“港口构成”图。推荐使用圆环图或小多图，
不要只显示三个大数字。

统计口径：

- 数据源：`FIELD.pclass`、`FIELD.embarked`、`FIELD.survived`
- 当 `filters.embarked === "all"` 时：三个港口各做一张小圆环图。
- 当已选择单个港口时：该港口做一张较大的圆环图。
- 每张圆环按 1st / 2nd / 3rd 舱等分组，面积表示当前样本人数。
- 中心显示该港口的 N。
- 图例同时显示人数与舱等占比。
- 生还率不能继续用整块颜色表示，改为圆环外的轨道、指针或单独一行读数。
- 保留“全体基准”，并显示与全体基准的百分点差。
- 点击圆环/图例仍应调用现有登船港筛选。
- 图表配色使用报纸体系：1st `#ff4b2b`、2nd `#9a9286`、3rd `#172027`；
  文本使用纸色 `#f3f2ee`，只为港口图准备。
- 04 页背景由 Agent C 处理为深蓝到暮橙复合色，Agent B 只负责图内内容。

## 08 角色体验任务

Agent C 已完成身份选择和登船证外壳。Agent B 需要实现：

```js
renderRoleExperience(container, {
  role,
  rows,
  allRows,
  dictionaries,
});
```

其中 `container` 为 `#roleAnalysis`，`rows` 是受全局筛选影响的行，
`allRows` 是完整样本，`dictionaries` 是现有字段字典。

需要输出的指标：

- 匹配 `sex + pclass + ageBand + embarked` 的样本 N。
- 匹配组的生还率。
- 全体样本生还率与百分点差。
- 匹配组的 1st / 2nd / 3rd 构成。
- 匹配组的甲板分布（A-G，使用 `FIELD.deck` 与 `dictionaries.deck`）。
- 匹配组的中位票价与票价缺失数。
- 匹配组的年龄缺失数。
- 当 N = 0 时显示“当前样本中没有完全匹配的登船身份”，不要伪造百分比。

展示要求：

- 不修改登船证头部、票号和身份区。
- 指标写入 `#roleAnalysis`。
- 用“同组样本”“与全体基准相比”“甲板分布”三部分组织，不要做普通 dashboard KPI。
- 甲板分布使用小型条形轨道或甲板缩略条，标签必须可读。
- 所有结论只能描述当前合成样本，不能写成真实历史统计或因果结论。
- 角色变化和全局筛选变化时都应重新计算。
- 如果 Agent B 从 `js/charts.js` 导出 `renderRoleExperience`，Agent C 会自动调用；
  也可以通过 `window.renderRoleExperience` 临时挂载。

## 验收

- 04 单港口与全部港口两种状态均有可读的构成图。
- 08 四类筛选组合都能生成登船证并得到稳定的同组分析。
- N 为 0 有明确空状态。
- 桌面 `1424×720`、`1024×768` 与手机 `390×844` 无文字遮挡。
- 不使用结果泄漏字段解释因果。
