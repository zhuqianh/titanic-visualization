# 三角色 Git 协作流程

## 分支用途

```text
main
├── feature/data-analysis
├── feature/charts
├── feature/frontend-map
└── feature/integration
```

角色分支从 `main` 创建，只提交各自文件。`feature/integration` 依次合并三个角色，
用于完整页面回归和最终交付，不代替角色分支继续开发。

## 建议合并顺序

1. `feature/data-analysis`：先固定数据口径和前端数据包。
2. `feature/charts`：在数据契约基础上更新图表和表格组件。
3. `feature/frontend-map`：完成页面框架、地图和 3D 集成。
4. `feature/integration`：执行完整浏览器回归。

每个角色分支单独发起 Pull Request。合并到 `main` 后，其他角色再同步最新
`main`，不要直接修改别人的大文件。

## 本地命令

```powershell
git switch main
git pull
git switch feature/data-analysis
git merge main
```

图表和前端角色同理，把分支名替换成自己的分支。

## 原始数据

不要提交 `data/raw/titanic_large_dataset(1).csv`。使用共享网盘、GitHub Release
或 Git LFS，并按照 `data/raw/README.md` 校验 SHA-256。

## 冲突处理

- `dashboard_data.json` 只由 A 更新。
- `js/data-contract.js`、`js/charts.js` 和图表样式只由 B 更新。
- `index.html`、`js/main.js`、地图和船体文件只由 C 更新。
- 需要跨角色的改动先在集成分支验证，再拆回对应分支。
