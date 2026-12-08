# 泰坦尼克号可视化项目 阶段一数据说明

## 数据范围

- 原始数据：titanic_large_dataset(1).csv
- 原始规模：20,000 行，141 列
- 清洗后分析字段：34 个
- 重复 PassengerId：0
- 总体生还率：27.43%（5,485 人）

## 数据性质

这是 20,000 行合成数据，不是官方或真实的 1912 年乘客名册。所有字段只用于
合成场景下的可视化、筛选和分析演示，不应被表述为历史事实或因果证据。

## 港口口径

登船港生还率为描述性、未调整口径。当前三个港口的生还率极差为
2.19 个百分点，适合地理叙事，但不足以解释阶层差异。

## 已完成处理

1. 统一空值口径，清洗字段两端空格。
2. 规范 Sex 与 Embarked 的类别名称。
3. 布尔字段转换为 0/1，保留缺失为 null。
4. 派生 AgeBand 与 FareBand。
5. 将救生艇、救援时间、撤离完成与生存概率分数标记为结果泄漏字段。
6. 生成分组统计、字段角色、数据质量检查和前端精简数据。

## 主要结论

- 女性生还率 49.10%，男性 15.86%。
- 头等舱生还率 67.94%，三等舱 9.07%。
- 三个登船港口的生还率差异较小，港口本身不适合作为单独解释变量。
- 舱型、甲板与空间位置是更值得做空间可视化的维度。

## 使用限制

数据集为合成数据，不应被视为官方泰坦尼克号乘客名册。救生艇、撤离完成和
SurvivalProbabilityScore 与结果高度相关，只适合放进流程或模型视图，不能解释为因果关系。

## 产出文件

- `data/processed/titanic_clean_selected.csv`
- `data/processed/dashboard_data.json`
- `analysis/analysis_summary.csv`
- `analysis/analysis_findings.json`
- `analysis/data_quality_checks.json`
- `analysis/field_catalog.csv`
