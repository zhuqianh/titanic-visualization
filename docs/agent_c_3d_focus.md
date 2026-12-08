# Agent C：3D 甲板聚焦与渲染节能说明

## 范围

- 修改文件：`js/ship-model.js`、`js/main.js`、`index.html`、`css/voyage-edition.css`
- 新增文件：`docs/agent_c_3d_focus.md`
- 未修改：图表统计口径、`js/charts.js` 和数据文件
- 保持 `TitanicShip` 的公开方法及构造参数不变

## 视觉效果

1. 选中甲板使用不透明材质，避免与半透明船体和其它甲板色带混合后发灰。
2. 选中甲板提升到独立的高渲染顺序，并叠加不受深度遮挡的彩色线框轮廓，转头或观察角度变化时仍能快速识别。
3. 未选中的甲板降到低透明度灰色，不再与主甲板争夺颜色注意力。
4. 聚焦状态下，船体、上层建筑、烟囱、桅杆、窗灯等结构材质统一切换为低透明度灰色；退出聚焦时恢复原色、透明度和顶点色配置。
5. 船体轮廓线仅在聚焦状态下显示，辅助保持整船外形。
6. 夜间模式更新窗灯基础颜色时会同步更新灰模基准状态，避免切换夜间模式后退出聚焦时恢复成旧颜色。

## 性能控制

1. 使用 `IntersectionObserver` 监视 3D 容器；容器离屏时取消当前 `requestAnimationFrame`，不再持续计算相机、材质脉冲或提交 WebGL 绘制。
2. 监听 `document.visibilitychange`；浏览器标签页隐藏时同样停止动画循环，恢复可见后重新启动时钟和渲染循环。
3. 不支持 `IntersectionObserver` 的环境会保留页面可见性控制，并以持续渲染作为兼容回退。
4. 相机球坐标和偏移向量改为复用实例，减少每帧临时对象分配。
5. `destroy()` 会停止动画、移除页面可见性监听并断开观察器，避免组件销毁后继续持有渲染任务。

## 兼容性与风险

- `constructor(container, options)`、`setDeckData()`、`selectDeck()`、`setView()`、`setNight()`、`resize()`、`destroy()` 的调用方式保持不变。
- 选中甲板从透明改为不透明会减少该甲板的混合依赖；每个甲板的材质仍由其左右侧带和顶带共享，这是现有模型结构下的预期行为。
- 新增每条甲板轮廓会带来少量额外 draw call。轮廓只在选中状态下可见，常态开销有限。
- 离屏暂停会冻结水面起伏、星光和自动旋转画面；重新进入视口后从当前场景状态继续，不会补算离开期间的动画时间。
- 若页面宿主不触发标准页面可见性事件或 IntersectionObserver 回调，渲染循环会沿用最后一次可见状态。

## Agent B 交接接口

- 3D 容器：`#shipScene` 继续由 `TitanicShip` 独占；二维 fallback 使用同一舞台内的 `#shipFallback`，失败时不会留下空白。
- 侧栏统计容器：`#deckDetailPanel`，由 `renderDeckDetail(container, { deck, rows, allRows, dictionaries })` 渲染。
- 甲板选择事件：
  ```js
  window.addEventListener("titanic:deck-select", (event) => {
    // event.detail.deck: "A" | "B" | ... | "G" | null
  });
  ```
- 事件触发时机：首次初始化、点击图例/二维条形/3D 甲板、再次点击已选甲板取消、筛选导致当前甲板无样本时。
- 稳定读取与操作 API：
  ```js
  window.titanicDeck.eventName; // "titanic:deck-select"
  window.titanicDeck.getSelection(); // 当前甲板代码或 null
  window.titanicDeck.select("C"); // 选中指定甲板
  window.titanicDeck.clear(); // 取消选择
  ```
- 移动端保留 3D；仅在 WebGL 初始化失败时切换到数据化 A–G 剖面。降级行使用相同甲板代码、颜色、人数与生还率，并复用同一选择状态。
- 事件 detail 只包含甲板代码，不携带统计口径。人数、舱等构成、N、生还率与全体基准由 B 从现有数据契约计算。

## 验证

- 语法检查：`node --check js/ship-model.js`
- 已在 `1600×900`、`1424×720`、`1024×768`、`390×844` 进行浏览器回归。
- 已验证甲板选择与再次点击取消、`titanic:deck-select` 事件、侧视/船艏/俯视、夜航、离屏暂停与重新进入恢复。
- 已强制 WebGL 创建失败验证 A–G 数据化 fallback；七层甲板均使用当前筛选下的人数与生还率。
- 手机端保留 3D；swipe 可翻章，普通滚轮不会误触发翻章，章节导航与全局筛选条可横向滚动。
