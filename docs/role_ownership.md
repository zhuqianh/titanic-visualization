# 三角色分工与提交边界

## 分支

| 角色 | 分支 | 主要职责 | 不负责 |
| --- | --- | --- | --- |
| A 数据分析 | `feature/data-analysis` | 清洗、质量检查、字段编码、分组统计、前端数据包 | 页面、视觉、地图、3D |
| B 图表 | `feature/charts` | 数据契约、筛选语义、图表计算与呈现、图表样式 | 页面框架、航程状态、3D 生命周期 |
| C 前端与地图 | `feature/frontend-map` | 页面结构、全局状态、航程图、船体 3D、图片素材 | 修改数据口径、修改图表统计结果 |
| 集成 | `feature/integration` | 合并 A/B/C，添加项目级文档和报告脚本，完整回归 | 代替角色分支长期开发 |

## 文件边界

### A 数据分析

- `analysis/preprocess_titanic.py`
- `analysis/analysis_findings.json`
- `analysis/analysis_summary.csv`
- `analysis/data_quality_checks.json`
- `analysis/field_catalog.csv`
- `data/processed/dashboard_data.json`
- `data/processed/titanic_clean_selected.csv`
- `data/raw/README.md`
- `docs/phase1_data_preprocessing.md`
- `docs/analysis_brief.md`

原始主数据约 23 MB，不直接提交到普通 Git 历史。数据字典和原始质量报告可提交，
主数据通过共享网盘、Release、Git LFS 或对象存储分发，并使用 `data/raw/README.md`
中的 SHA-256 校验。

### B 图表

- `js/data-contract.js`
- `js/charts.js`
- `css/styles.css` 中的 `.chart-*`、`.legend-*`、`.kpi-*`、`.risk-*`、
  `.mobility-*`、`.score-*`

`css/styles.css` 当前仍包含整站样式。视觉改版时应拆成页面样式与图表样式，
避免 B 和 C 同时修改同一大文件。

### C 前端、地图与 3D

- `index.html`
- `js/main.js`
- `js/voyage-map.js`
- `js/ship-model.js`
- `assets/`
- `docs/phase2_frontend_foundation.md`
- `docs/how_to_run.md`

### 集成层

- `analysis/build_stage1_report.py`
- `analysis/build_stage2_report.py`
- `docs/role_ownership.md`
- `docs/frontend_redesign_intake.md`
- `docs/collaboration_git.md`
- `.gitignore`

## 数据契约

页面只消费 `data/processed/dashboard_data.json`，不读取原始 CSV 或清洗明细 CSV。

根对象固定为：

```text
meta
dictionaries
rows
```

`rows` 是 20,000 个二维数组，每行严格 32 个值。字段顺序定义在
`js/data-contract.js`，并由 `validateDashboardPayload` 在浏览器载入时校验。

必须保持的口径：

- `Survived` 为 0/1。
- `Pclass` 为 1/2/3。
- 布尔字段为 0/1，缺失为 -1。
- 分类字段存字典索引，不存文本。
- `Sex` 字典固定为 `Female`、`Male`。
- 年龄缺失保留为 -1，不能当作 0 岁。
- 筛选继续采用 AND 语义：性别、舱等、年龄段、登船港。
- 生还率按当前筛选行重新计算。
- 救生艇、撤离完成、救援时间和生存概率分数是结果泄漏字段，不作因果解释。

## 航程图口径

航程图与港口卡片保留“全量登船基线”，用于比较三个港口，不随性别、舱等和
年龄段筛选重新计算。港口点击仍然进入同一个 `embarked` 筛选状态。
页面文案必须明确这一口径，避免声称所有筛选会同步改变港口节点。
