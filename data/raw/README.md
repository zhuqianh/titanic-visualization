# 原始数据说明

## 文件

- 主数据：`titanic_large_dataset(1).csv`
- 数据字典：`titanic_large_dataset_data_dictionary.csv`
- 原始质量报告：`titanic_large_dataset_quality_report.csv`

## 主数据校验信息

- 行数：20,001（含表头），其中数据行 20,000
- 列数：141
- 文件大小：23,048,267 bytes
- SHA-256：`EC94E4A6D761603B517C5EF261E978CA47F247BFA7BBF3232EE97B0A168E54D0`

## Git 策略

主数据约 23 MB，不直接提交到普通 Git 历史。建议放到团队共享网盘、
GitHub Release、Git LFS 或对象存储，并在获取后使用上面的 SHA-256 校验。

数据字典和原始质量报告体积较小，可提交到仓库作为数据来源证据。

## 复现

把主数据放回本目录后，在项目根目录执行：

```powershell
python analysis/preprocess_titanic.py --output-dir .
```

如果文件不在默认位置，使用 `--input` 显式指定路径。
