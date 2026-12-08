# Agent A 指令：为现代数据图像提供语义清晰的数据

## 0. 目标

让数据包成为"现代数据图像"的可信底座：数字可动态更新、口径可追溯、结果泄漏字段不再被误读为因果解释。

**审美前提**：这次不改动数据口径与字段结构，只增加语义元数据，供图表和页面消费。

## 1. 文件边界

允许修改：

- `analysis/preprocess_titanic.py`
- `analysis/validate_dashboard_contract.py`
- `analysis/analysis_findings.json`
- `analysis/analysis_summary.csv`
- `analysis/data_quality_checks.json`
- `analysis/field_catalog.csv`
- `data/processed/dashboard_data.json`
- `data/processed/titanic_clean_selected.csv`
- `docs/analysis_brief.md`
- `docs/phase1_data_preprocessing.md`

不负责：页面、视觉、地图、3D、图表样式。禁止修改 `index.html`、`js/*.js`、`css/*.css`。

## 2. 必须保持的契约（零改动）

- `dashboard_data.json` 根对象固定为 `meta` / `dictionaries` / `rows`。
- `rows` 为 20,000 行、每行严格 32 个值，字段顺序与 `js/data-contract.js` 的 `EXPECTED_FIELDS` 完全一致。
- `Survived` 为 0/1；`Pclass` 为 1/2/3；布尔字段 0/1、缺失 -1；分类字段存字典索引。
- `Sex` 字典固定为 `["Female", "Male"]`，顺序不可变。
- 年龄缺失保留为 -1，不能当作 0 岁。
- 筛选语义为性别、舱等、年龄段、登船港的 AND 组合，按当前筛选行重算生还率。

## 3. 具体任务

### 3.1 把硬编码数字搬进数据包

在 `meta` 下新增 `narrative` 对象，写入以下字段（数值须由 rows 重算得到，不得手填）：

| 字段 | 值 | 说明 |
| --- | --- | --- |
| `overallSurvived` | 5485 | 总体生还人数 |
| `classRatio` | 7.49 | 头等生还率 ÷ 三等生还率 |
| `portSpreadPct` | 2.20 | 三港口生还率极差（百分点） |
| `ageMissing` | 600 | AgeBand=Unknown 的条数 |
| `knownAges` | 19400 | 有年龄记录的条数 |

用途：替换页面里写死在 HTML 的 `5,485` / `7.49×` / `2.19` / `600` / `19,400`，由 Agent B/C 从数据读取。

### 3.2 显式标注结果泄漏字段

在 `meta` 下新增 `leakageFields` 数组，至少包含：

```text
lifeboatAssigned, survivalScore, evacuationCompleted, rescueTime,
emergencyPriority, mobility, alarmHeard, lifeJacket, decisionTime
```

在 `analysis_findings.json` 中记录实测相关性，供页面风险提示引用：

- `LifeboatAssigned=1` 组：5191 人全部生还，生还率 100%。
- `LifeboatAssigned=0` 组：14809 人中 294 人生还，生还率 1.99%。
- `SurvivalProbabilityScore` 均值：生还组 0.717，未生还组 0.191。

每条记录必须附上说明："结果字段，仅作流程记录，不作因果解释。"

### 3.3 合成数据声明

- `meta.source` 明确标注为 synthetic（当前值 `titanic_large_dataset(1).csv`，需补充来源说明）。
- `docs/analysis_brief.md` 写明这是合成样本而非真实 1912 年史料，避免"纪实档案"的误读。

### 3.4 港口口径说明

在 `analysis_brief.md` 写清：三个登船港口生还率分别为 Southampton 27.44%、Cherbourg 28.10%、Queenstown 25.90%，极差仅 2.20 个百分点；港口适合地理叙事，不足以解释阶层差异。此口径供 Agent C 在航程章节引用。

### 3.5 可复现

- `preprocess_titanic.py` 输出上述所有新增字段。
- `validate_dashboard_contract.py` 增加对 `narrative` 与 `leakageFields` 的校验，并核对 `narrative` 数值与 rows 重算结果一致。
- 原始主数据约 23 MB，不提交到普通 Git 历史，按 `data/raw/README.md` 的 SHA-256 约定分发。

## 4. 验收标准

1. `python analysis/validate_dashboard_contract.py` 通过。
2. JSON 可解析，`narrative` 五个数值与 rows 重算结果完全一致。
3. rows 行数、每行长度、字典顺序、字段顺序零改动。
4. `leakageFields` 覆盖所有结果字段，`analysis_findings.json` 含实测相关系数。
5. 不修改任何前端文件。

## 5. 协作顺序

本角色先行产出 `meta.narrative` 与 `meta.leakageFields`，Agent B/C 再消费；完成后交给集成层合并。
