# titanic-visualization
## 0.通过VSCode与GitHub进行项目协作
#### 前置必备：VSCode软件、Git（https://git-scm.com/）
打开 VS Code。
按 `Ctrl + Shift + P`。
搜索 `Git: Clone`。
在搜索框输入相应的 GitHub 仓库地址。
选择本地电脑上的存储位置。
点击 `Open`。

### 0.1本地VSC更新代码协作流程
#### 以下均在VSC终端中运行
开始工作前拉取最新代码
```bash
   git pull
   ```
在自己的 VS Code 里修改代码
例如 B 修改 `charts.js`，C 修改 `voyage-map.js`。
完成后提交修改
```bash
   git add .
   git commit -m "Add survival charts"
   ```
推送到 GitHub
```bash
   git push
   ```
其他成员拉取更新
```bash
   git pull
   ```
### 0.2如何在共享仓库中创建分支
打开 VS Code ，新建终端，依据不同工作分工，分别输入：
```bash
# A 创建分支
git switch -c feature/data-analysis

# B 创建分支
git switch -c feature/charts

# C 创建分支
git switch -c feature/frontend
```
注意：创建后，第一次需要推送到 GitHub：
```bash
git push -u origin feature/data-analysis
```
每个人把命令中的分支名称替换成自己的即可。

### 0.3 日常协作流程 
在`feature`中提交代码与更新，最终统一申请合并到`main`
>A 完成数据清洗，把代码提交到 `feature/data-analysis`。
>
>B 完成生还率图表，把代码提交到 `feature/charts`。
>
>C 完成网页和地图，把代码提交到 `feature/frontend-map`。
>
>完成后，大家通过 GitHub 的 Pull Request（简称 PR）申请把自己的分支合并到 `main`。


## 1.仓库与项目结构
目前项目结构如下：
```text
titanic-visualization/
│
├── data/
│   ├── raw/
│   ├── processed/
│   └── external/
│
├── analysis/
│
├── assets/
│   ├── images/
│   ├── models/
│   └── icons/
│
├── css/
│
├── js/
│
├── docs/
│
└── index.html
```
### 1.1仓库管理建议：
```
A
	feature/data-analysis
	数据清洗、统计分析
	负责目录data/、analysis/、以及docs/
B
	feature/charts
	统计图表、交互
	负责目录js/charts.js、js/filters.js、css/
C
	feature/frontend
	网页、地图、3D
	负责目录index.html、js/main.js、js/voyage-map.js、以及js/ship-model.js
完成后合并（Merge）到main
```
注意不要三个人同时修改 `index.html`、`main.js` 这些核心文件，尽量明确负责人。


## 2.拉取github更新到本地
已推送到 GitHub 的 main 分支，同组成员拉取 main 后就会获得同样的网站文件，包括 index.html、CSS、JS、数据、字体和文档。
```
git fetch origin
git switch main
git pull origin main
```
或者重新克隆：
```
git clone https://github.com/zhuqianh/titanic-visualization.git
```
若要修改提交则参照上文，注意修改相应文件地址
