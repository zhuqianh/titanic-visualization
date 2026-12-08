# Agent C 指令：字体体系统一（旧载体 × 新图像）

## 0. 审美前提——不要改掉什么

这次改动的目的是**统一正文与收敛变量定义**，不是把页面改成现代风。

必须保留：

- `Nanxi Ink Song`（南墨宋）作为**中文标题**字体——这是设计的灵魂，不动。
- `Bleeding Cowboys` 作为**英文报头花体**——旧报纸感的关键，不动。
- `Bodoni Moda` 作为英文大标题与 KPI 数字的衬线字体。
- `JetBrains Mono` 作为数字、坐标轴、kicker、标签的等宽字体。

唯一要纠正的：南墨宋目前被误用进了**正文**字体栈，导致中文正文是书法体、英文正文是 Inter 无衬线，气质打架、长段落难读。南墨宋只留给标题。

## 1. 现状诊断

字体变量在四个文件里重复定义，加载顺序为 editorial → design-system → data-color → voyage-edition，后者覆盖前者：

| 文件 | 定义的变量 | 是否生效 |
| --- | --- | --- |
| `css/editorial.css:51-55` | `--display`/`--body`/`--mono` | ❌ 被覆盖 |
| `css/design-system.css:69-71` | `--display`/`--body`/`--mono` | ❌ 被覆盖 |
| `css/styles.css:22-25` | `--sans`/`--serif`/`--mono` | ❌ 文件未被 index.html 加载，纯死代码 |
| `css/voyage-edition.css:29-36` | `--display`/`--headline`/`--script`/`--cn-title`/`--cn-sans`/`--body`/`--mono` | ✅ 全站实际生效 |

结论：真正生效的只有 `voyage-edition.css` 一套，其余三处定义是冗余/死代码；且 `--body` 误用了南墨宋。

## 2. 目标字体栈（变量名一个都不改）

在 `css/design-system.css` 的 `:root` 中统一定义下面七个变量，其它文件只引用、不再定义：

```css
:root {
  --display: "Bodoni Moda", "Source Serif 4", Georgia, serif;
  --headline: "Bodoni Moda", "Source Serif 4", Georgia, serif;
  --script: "Bleeding Cowboys", "Segoe Script", cursive;
  --cn-title: "Nanxi Ink Song", "Songti SC", "STSong", "SimSun", serif;
  --cn-sans: "Source Serif 4", "Songti SC", "STSong", "SimSun", serif;
  --body: "Source Serif 4", "Songti SC", "STSong", "SimSun", serif;
  --mono: "JetBrains Mono", "Cascadia Mono", monospace;
}
```

字体分工：

| 变量 | 字体 | 用途 | 现有引用数 |
| --- | --- | --- | --- |
| `--script` | Bleeding Cowboys | 报头 wordmark、loading mark | 2 |
| `--cn-title` | Nanxi Ink Song | 中文大标题 h1/h2 | 12 |
| `--display` / `--headline` | Bodoni Moda | 英文标题、KPI 大数字 | 33 / 3 |
| `--body` / `--cn-sans` | Source Serif 4 + 中文宋体 | 段落、说明、注释 | 33 / 0 |
| `--mono` | JetBrains Mono | 数字、坐标轴、kicker、标签 | 90 |

要点：

- 正文中文从南墨宋改为系统宋体：`Songti SC`（macOS）→ `STSong` → `SimSun`（Windows 兜底）→ `serif`。
- 英文正文从 `Inter` 改为 `Source Serif 4`，与中文宋体同为衬线，气质统一。
- `--cn-sans` 目前无人引用，保留定义即可，不要删除。

## 3. 具体改动（按顺序）

1. **收敛定义**：在 `css/design-system.css` 的 `:root` 写入第 2 节的全部七个变量。
2. **删除重复定义**：
   - 删 `css/editorial.css:51-55` 的 `--display`/`--body`/`--mono` 三行（保留该文件其余颜色与间距变量）。
   - 删 `css/voyage-edition.css:29-36` 的七个字体变量定义行（保留相邻的颜色变量）。
   - `css/styles.css` 不改（未被加载，属于独立遗留文件）。
3. **保留 @font-face**：`editorial.css:2-38` 与 `voyage-edition.css:2-18` 的 `@font-face` 声明留在原位，不要移动或删除。
4. **字号下限**：把 kicker、figcaption、tooltip 等 `font-size: 8px`/`9px` 的小字统一提到 `11px` 起，避免压在纸张纹理上读不清。用全局搜索 `font-size: 8px|9px` 定位。
5. **不要动**：HTML 结构、`js/*.js`、数据文件、颜色变量、图表挂载点。

## 4. 验收标准

1. 桌面 1600×900 截图：中文标题仍是南墨宋水墨感，英文报头仍是花体；第 2 章正文段落为衬线宋体、不再是书法体。
2. 移动端 390×844 截图：正文字号 ≥11px，无横向溢出，中文不出现方框豆腐块（SimSun 兜底生效）。
3. `index.html` 加载的四个样式文件里，字体变量只在 `design-system.css` 定义一次：`grep -rnE -- '--(display|headline|script|cn-title|cn-sans|body|mono)[[:space:]]*:' css/*.css` 应只在 `design-system.css` 和未加载的 `styles.css` 中出现。
4. 浏览器控制台无 404（字体文件路径不变）。
5. 不修改任何 `var(--xxx)` 引用点——变量名零改动，页面 170 多处引用保持原样。

## 5. 边界与禁止事项

- 不修改数据口径、筛选语义、图表统计结果。
- 不改动 `TitanicShip`、航程图、`render*` 函数的接口。
- 不把南墨宋用于正文、不把花体用于正文。
- 不删除 `@font-face` 声明或字体文件。
- 不提交本次改动到主分支；在分工分支上完成后交给集成层验收。
