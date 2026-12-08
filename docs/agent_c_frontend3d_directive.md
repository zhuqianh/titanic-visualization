# Agent C 指令：旧报纸版面 + 现代动态图像

## 0. 目标与审美前提

**旧载体 × 新图像**：纸张是 1912 年的，数据是 2026 年的。

- **旧的部分**：`paper-texture.jpg`、米白纸底、墨黑、Bodoni 衬线大标题、南墨宋中文标题、花体英文报头、报头期号日期、栏线、跑头、印刷字号层次。
- **新的部分**：图表和 3D 用现代语言——高对比数据色、等宽数字、生长动画、数值滚动、hover 发光、平滑过渡。它们像"嵌在旧报纸版面里的一块现代显示屏"。
- **禁止**：给图表加网点/做旧滤镜、把数据色压成灰褐、让 3D 也仿古。载体做旧，数据不做旧。

字体统一另见 `docs/agent_c_typography_directive.md`，与本指令同属 Agent C，可并行执行。

## 1. 文件边界

允许修改：

- `index.html`
- `js/main.js`
- `js/ship-model.js`
- `js/voyage-map.js`
- `css/design-system.css`、`css/editorial.css`、`css/voyage-edition.css`
- `assets/`

不负责：修改数据口径、修改图表统计结果、修改 `css/data-color.css`（归 Agent B）。

**注意**：项目当前已有未提交改动（`index.html`、`js/charts.js`、`js/main.js`、`js/ship-model.js`、`docs/design_system_implementation.md`）。开工前先 `git status` 与 `git diff` 确认他人改动，不要覆盖。

## 2. 具体任务

### 2.1 最高优先级——恢复报头与章节导航

`css/voyage-edition.css:123-126` 写着 `.masthead, .story-nav { display: none !important; }`，导致报头、8 章导航、上一页/下一页、自动播放、全屏按钮全部不可见，而 `js/main.js` 给它们绑定了大量交互。页脚还提示 `P 自动播放 · F 全屏`，但按钮根本不在界面上。

- 删除该规则，让报头与章节导航在桌面完整显示。
- 手机端改为横向滚动胶囊导航，替代隐藏的 `story-nav`。
- 让 P/F 快捷键有可见按钮对应。

### 2.2 封面加数据钩子

首屏当前是纯海报（大标题 + 历史照片），没有任何数字。叠 2–3 个"现代动态数字"：生还率 `27.4%`、样本 `20,000`、头等/三等 `7.49×`。滚动计数 + 发光效果，压在报纸版面上，第一眼建立"旧纸新屏"印象。数字从 `meta.narrative` 读取，不硬编码。

### 2.3 令牌分层

CSS 变量拆成两组：

- `--paper-*`：载体（纸张、墨色、版式、衬线）。
- `--data-*`：图像（数据色、对比度、发光），由 Agent B 在 `css/data-color.css` 定义。

报纸只承载文字版式，图表与 3D 区域用 plate 托底，边界清晰。

### 2.4 筛选器全局化

当前筛选器只在第 2 章，却影响全站（航程、3D 船体、撤离、结构、登船证）。用户在第 5 章想改条件必须翻回第 2 章。

- 把筛选器提升到顶栏或固定侧栏，任何章节可改。
- 显示当前筛选摘要（性别/舱等/年龄/港口 + 样本数）。
- 全站联动保持接口不变，不改动 `filters` 状态结构与 `update()` 流程。

### 2.5 3D 船体

- 保留现有甲板聚焦、夜航模式、离屏暂停（`IntersectionObserver`）与 `visibilitychange` 控制。
- 甲板色带与 Agent B 的新数据令牌对齐。
- WebGL 初始化失败时，降级为带数据标注的船体剖面图，而不是复用同一张历史照片。
- 旋转/点击反馈加微动效，尊重 `prefers-reduced-motion`。
- `TitanicShip` 公开方法（`constructor`、`setDeckData`、`selectDeck`、`setView`、`setNight`、`resize`、`destroy`）签名不变。

### 2.6 移动端

- 照片用 `object-position` 显示整船，当前 390px 截图只剩烟囱和船体中部。
- 底部航线导航替代隐藏的 `story-nav`。
- 滚轮翻页改为显式翻页按钮 + swipe；当前 `js/main.js:701` 的滚轮拦截容易误翻页。
- 无横向溢出，字号 ≥ 11px。

### 2.7 清理死代码

- `js/main.js:81` 的 `dom.medianAge` 查询 `#medianAge`（HTML 中不存在）。
- `js/main.js:1004` 的 `initNavigation()` 查询 `.nav-links a`（HTML 中不存在）。
- `js/chart-lab.js:311` 查询 `.story-nav a`（实际是 button 且整体隐藏）。
- `index.html:61` 的 `spreadTotal` 初始值 `06`（实际 8 章，JS 会覆盖为 08）。
- `css/voyage-edition.css:1912` 的 540px 以下隐藏第 6–8 章按钮规则。

### 2.8 叙事结构

- 把"方法与局限"从第 8 章的 `<details>` 折叠区提升到档案页首屏卡片。
- 封面可见"合成样本"标注，避免 1912 纪实误读。
- 港口章节引用 Agent A 的口径：极差仅 2.2 个百分点，适合地理叙事、不解释阶层差异。

## 3. 接口契约（不得改动）

- 数据契约：`dashboard_data.json` 的字段顺序与字典编码。
- 四项筛选的 AND 语义与重置行为。
- 图表挂载点、筛选器属性、港口选择、船体控制接口。
- 结果泄漏字段的风险提示。
- 桌面与手机无横向溢出的约束。

## 4. 验收标准

1. 桌面 1600×900 与移动 390×844 截图：报头、章节导航、翻页/播放/全屏按钮全部可见可用。
2. 筛选器在任意章节可见且全站联动。
3. 3D 离屏暂停仍有效，WebGL 失败时有带数据标注的降级图。
4. 键盘可完整导航（← → / PageUp/PageDown / P / F）。
5. 系统开启"减少动态效果"后动效关闭但内容完整。
6. 无横向溢出，无控制台 404。

## 5. 协作顺序

与 Agent B 并行；字体统一任务见 `docs/agent_c_typography_directive.md`。完成后交给集成层 `feature/integration` 合并并跑完整回归（8 章、筛选、键盘、空结果、桌面+移动）。
