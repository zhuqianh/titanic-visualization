# Agent A 数据契约自动化

## 目标

`analysis/validate_dashboard_contract.py` 用于在数据生成后、前端接入前检查
`data/processed/dashboard_data.json`。校验失败时脚本写出失败报告并返回
退出码 1，便于本地运行和自动化流程阻断不合格数据。

校验规则来自以下现有文件：

- `js/data-contract.js`：前端字段顺序、索引和关键分类字典。
- `analysis/preprocess_titanic.py`：20,000 行数据的编码与缺失值口径。
- `docs/phase1_data_preprocessing.md`：数据范围、缺失和生还率口径。
- `docs/analysis_brief.md`：年龄缺失和分析解释限制。

## 必须满足的契约

| 检查项 | 固定要求 |
| --- | --- |
| 根结构 | 顶层对象包含 `meta`、`dictionaries`、`rows` |
| 行数 | 20,000 行 |
| 字段数 | `meta.fields` 与前端契约一致，每行 32 个值 |
| 目标值 | `Survived` 的值为数值 0/1；当前 JSON 输出为 0.0/1.0 |
| 舱等 | `Pclass` 仅允许 1/2/3 |
| 年龄缺失 | `Age=-1`，且恰好 600 行 |
| 生还统计 | 5,485 人生还，生还率 27.425% |
| 分类字典 | 关键字典存在且非空，所有分类行下标可解码 |
| 甲板字典 | `deck` 与 `shipDeck` 均包含 A-G，顺序一致，行编码有效 |
| 年龄分组 | `Age=-1` 与 `AgeBand=Unknown` 一一对应 |
| 动态叙事 | `meta.narrative` 五个数字均由 `rows` 重算，不依赖手填常量 |
| 结果泄漏 | `meta.leakageFields` 包含 4 个强泄漏字段且无重复 |
| 合成声明 | `meta.source` 以 `synthetic:` 开头，并带 `data_classification` 与说明 |

关键分类字典为：

`sex`、`ageBand`、`fareBand`、`embarked`、`deck`、`cabinType`、
`mobility`、`socialClass`、`wealth`、`responseBehavior`、
`stressResponse`。

其中 `deck`、`mobility`、`wealth`、`responseBehavior` 是前端使用的别名，
分别对应 `ShipDeck`、`MobilityStatus`、`WealthCategory`、
`EmergencyResponseBehavior` 字段。

`meta.leakageFields` 使用与 32 字段契约相同的 PascalCase 名称：

`LifeboatAssigned`、`EvacuationCompleted`、`RescueTime`、
`SurvivalProbabilityScore`。

这 4 个字段与结果或流程结果强绑定，页面必须把它们作为风险提示或流程记录
展示，不能作为因果解释或普通预测特征。`meta.contextualFields` 另列
`EmergencyPriority`、`MobilityStatus`、`EmergencyAlarmHeard`、
`LifeJacketAvailable`、`DecisionTimeSeconds` 五个弱关联背景字段。
`analysis_findings.json` 的 `leakage_audit` 保存全部 9 个字段的分组生还率、
均值、相关系数和逐字段说明。

预处理脚本会统一将数值字段写为 JSON 数值，因此当前 `Survived` 实际为
0.0/1.0。校验器按数值语义接受 0 或 1 的整数型浮点值，但仍拒绝布尔值、
其他小数和越界值；分类字典下标继续要求为非负整数。

## 默认运行

在项目根目录执行：

```powershell
python analysis/validate_dashboard_contract.py
```

默认输入和报告路径均相对脚本所在项目解析：

- 输入：`data/processed/dashboard_data.json`
- 报告：`analysis/dashboard_contract_report.json`

脚本不依赖第三方包，也不会修改输入数据。

## 自定义路径

```powershell
python analysis/validate_dashboard_contract.py `
  --input path/to/dashboard_data.json `
  --output path/to/dashboard_contract_report.json
```

`--input` 和 `--output` 都可单独使用；相对路径按当前工作目录解析。
输出目录不存在时会自动创建。

## 报告结构

报告包含：

- `status`：`pass` 或 `fail`。
- `summary`：检查数量、行数、生还数、生还率、年龄缺失数等摘要。
- `checks`：每项检查及其实际值。
- `failures`：失败检查 ID 和标签。

当前成功基线应显示 23/23 项通过、20,000 行、5,485 人生还、
生还率 27.425%、年龄缺失 600 条。

`meta.narrative` 当前应输出：

- `overallSurvived=5485`
- `classRatio=7.49`
- `portSpreadPct=2.19`
- `ageMissing=600`
- `knownAges=19400`

`portSpreadPct` 来自三个登船港生还率极差 2.1925 个百分点，两位小数显示为
2.19，不应手填为 2.20。

## 维护约定

如果预处理字段顺序、字典名称或固定数据规模发生变化，需要同步检查
`js/data-contract.js`、`analysis/preprocess_titanic.py` 与本校验器，再重新生成
数据并运行校验。校验器有意重复声明关键常量，使前端契约、预处理结果和报告
可以相互独立核对；代价是字段顺序或字典名称变化时必须同步维护。

## 跨文件契约核对

当前核对结果：

- Python 校验器的 32 个字段与 `js/data-contract.js` 的 `EXPECTED_FIELDS`
  完全一致，顺序也一致。
- Python 校验器的 11 个必需字典与前端 `REQUIRED_DICTIONARIES` 完全一致。
- `analysis/preprocess_titanic.py` 的 `dashboard_fields` 与上述 32 字段顺序一致。

重复维护风险：

- 32 字段顺序同时存在于前端契约、Python 校验器和预处理脚本中，新增、删除或
  重排字段时必须同步修改三处。
- 11 个必需字典在前端和 Python 校验器中各有一份副本；字典名称变化会导致
  两套校验结果不一致。
- `deck`、`mobility`、`wealth`、`responseBehavior` 等前端别名同时依赖预处理
  的别名写出逻辑、Python 分类映射和前端字段映射，名称改动需要联合检查。
- 5,485 人、27.425% 和 600 条年龄缺失是当前真实数据的快照常量。上游数据
  合法更新后，这些常量会主动触发失败，需要先确认变化来源，再按新口径更新
  契约，不能直接改最终 JSON。
- Python 校验器比前端运行时校验更严格：前端只检查字段、行宽、必需字典和
  性别顺序，未执行完整的分类下标、非法 `Survived`、固定生还数和年龄缺失
  一致性检查。命令行校验应作为数据发布前的最终关口。

测试 `analysis/test_validate_dashboard_contract.py` 会检查前后端字段和必需字典
副本是否一致，降低字段顺序或字典名称静默漂移的风险。

## 路径可移植性

`analysis/preprocess_titanic.py` 默认从项目根目录解析
`data/raw/titanic_large_dataset(1).csv`，不依赖当前工作目录，也不写死盘符。
其他同学将仓库放在任意位置后，只要保持项目内数据目录结构即可复现；如果原始
文件放在其他位置，可使用 `--input` 显式覆盖。当前不需要修改路径逻辑。

## 测试命令

在项目根目录执行：

```powershell
python -m unittest discover -s analysis -p "test_*.py" -v
```

也可以只运行数据契约测试：

```powershell
python -m unittest analysis.test_validate_dashboard_contract -v
```

测试只将构造的失败数据写入系统临时目录，不修改真实数据或正式报告。

## 测试通过标准

- 真实数据校验返回退出码 0，报告显示 23/23 项通过。
- 行宽错误被 `rows.width` 拦截。
- 非法 `Survived` 被 `values.survived` 拦截。
- 非法分类下标被 `dictionaries.indexes` 拦截。
- 错误生还总数被 `values.survived_total` 拦截。
- 动态叙事数字被篡改时由 `meta.narrative` 拦截。
- 缺少泄漏字段时由 `meta.leakage_fields` 拦截。
- 合成来源声明缺失时由 `meta.synthetic_source` 拦截。
- 所有失败用例的 CLI 退出码都必须非零。
- 前端 32 字段和 11 个必需字典与 Python 校验器逐项一致。

## 失败处理流程

1. 先运行真实数据校验，再用 `--input` 指向失败数据，并使用 `--output` 将
   诊断报告写到临时位置。
2. 按 `failures` 中的检查 ID 判断问题类型：结构、字段顺序、字典范围、
   非法目标值或固定统计口径。
3. 如果是意外数据问题，修复原始数据或预处理逻辑后重新生成处理数据；不要
   手工修改 `data/processed/dashboard_data.json`。
4. 如果是合法上游变化导致统计常量或字段契约变化，先停止发布并报告影响；
   经确认后再同步前端契约、预处理逻辑、校验常量和文档。
5. 修复后依次运行完整 `unittest`、真实数据校验和前端接入检查，三者都通过
   才能继续使用该数据版本。

该数据集为合成数据，校验通过只代表结构、编码和当前统计口径一致，不代表字段
具有因果含义，也不代表数据对应真实泰坦尼克号乘客总体。
