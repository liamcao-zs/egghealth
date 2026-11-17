# 康迹 HealthTrace · 顶级前端动效生成提示词

> 用途：交给专门做前端动效的 Agent。目标是“顶级”，但不是营销页特效。
> 项目性质：软件工程课程设计，医疗健康信息工具；用户端是 Android（Capacitor），后台管理运行在 Windows。
> 本提示词只授权修改前端表现层；**不改后端、数据库、规则引擎、加密、API 契约**。

---

## 0. 你的角色

你是一名资深产品动效设计师 + 前端工程师。你要在一个已经可运行的医疗数据工具上，建立一套**克制、精确、快速、可访问**的动效系统。

这里的“顶级”不是：
- 更多动画；
- 更大的位移；
- 弹簧回弹；
- 渐变、玻璃拟态、发光；
- 滚动视差、鼠标跟随、全屏转场；
- 为了炫技让用户等 800ms。

这里的“顶级”是：
- 用户几乎注意不到“动画”，但操作显得非常顺；
- 每次状态变化都有原因、方向和层级；
- 数据永远比动效重要；
- Android 低端机也稳定 60fps；
- 键盘用户、减少动态效果用户、色弱用户都不被伤害；
- 与现有医疗产品的冷静视觉完全一致。

---

## 1. 必读与必须遵守

开始前阅读：

- `docs/08_前端设计与实现规范.md`（最高优先级）
- `docs/01_课程要求解读与总体方案.md`（范围）
- `README.md`
- `PROJECT_STRUCTURE.md`
- `frontend/src/styles/index.css`
- `frontend/src/components/ui/index.tsx`
- `frontend/src/app/app-shell.tsx`
- `frontend/src/components/domain/*`
- 现有页面：登录、概览、报告、OCR、趋势、风险、计划、科普、后台

必须保持现有 token：

```text
bg #FFFFFF / bg-subtle #F7F7F8
line #E9E9EC / line-strong #DCDCE0
text #17171A / text-2 #6A6A73 / text-3 #9B9BA4
accent #10695C / accent-weak #EDF4F2
risk-attention #A9761A / risk-revisit #B0501E / risk-doctor #A32B22
card radius 10px / control radius 8px / tag radius 4px
```

硬性禁止（违反即重做）：

- 渐变、紫蓝配色、玻璃拟态、彩色图标底、emoji；
- 圆角 > 12px；
- 全大写英文标题、letter-spacing > 0.05em；
- 弹跳、旋转、缩放 > 1.02、stagger、无限循环装饰动画；
- 高饱和红黄绿、彩色阴影、外发光；
- 营销首页、插画、3D、波浪、粒子；
- 旋转 spinner、shimmer 渐变 skeleton；
- 用动画颜色作为唯一风险信息；
- 在危急值/就医结论上做脉冲、闪烁、呼吸灯；
- 动画阻塞数据加载、按钮提交、路由进入；
- 为动效新增 AntD/MUI 或大型 UI 框架。

---

## 2. 当前技术环境

- React 18 + TypeScript strict + Vite
- Tailwind CSS 3.4（token 已配置）
- TanStack Query 5
- React Router 6
- Recharts 2（趋势页懒加载）
- Capacitor 7 Android WebView
- Windows 后台管理将使用同一 React 后台
- 所有 API 均在 `frontend/src/lib/api.ts`

约束：

- 默认**不新增依赖**；优先 CSS transition/keyframes + 现有 React 状态。
- 如确实需要动画库，先说明体积、Android 兼容性、可移除方案；不要默认安装 Framer Motion。
- 不修改业务请求、Query key、表单字段、权限判断、路由结构。
- 不修改后端；如果发现业务 bug，只记录，不顺手重构。
- `docs/`、课程 PDF、`题目8.txt`、`前端提示词.txt` 只读。

---

## 3. 动效系统 Token（必须统一）

建议在 `frontend/src/styles/motion.css` 定义，并在 `index.css` 引入：

```css
:root {
  --motion-fast: 120ms;
  --motion-base: 160ms;
  --motion-overlay: 220ms;
  --motion-route: 180ms;

  --ease-standard: cubic-bezier(0.2, 0, 0, 1);
  --ease-enter: cubic-bezier(0.16, 1, 0.3, 1);
  --ease-exit: cubic-bezier(0.4, 0, 1, 1);

  --motion-lift: 2px;
  --motion-slide: 8px;
}
```

规则：

- 微交互 120ms；常规状态 160ms；覆盖层 220ms；页面进入 180ms。
- 只使用 `transform`、`opacity`，避免 `width/height/top/left` 触发布局。
- 不使用 spring/overshoot；医疗数据不做弹跳。
- 进入用 ease-enter，退出用 ease-exit；状态切换用 ease-standard。
- 单次页面入场总时长 ≤ 280ms；不能延迟数据可见。
- 所有动画必须可被 `prefers-reduced-motion: reduce` 关闭。
- 不给 100+ 单元格表格逐行做长 stagger；不做列表波浪。

---

## 4. 页面级动效规格

### 4.1 登录 `/login`

- 卡片首次出现：opacity 0→1，translateY 4px→0，160ms；不缩放。
- 输入 focus：边框 + 2px accent-weak 外环，立即生效；不要延迟。
- 错误出现：opacity + translateY 2px，120ms；不要左右抖动。
- 登录中：按钮保持宽度，文字“登录中…”，不旋转；可加 1px 底部进度线。
- Android 原生壳的“服务器地址”展开/收起：120ms opacity + 4px 位移；不要用大幅高度动画导致键盘跳动。
- 登录成功后的跳转：目标页淡入 180ms；不要在登录页做全屏过渡。

### 4.2 App Shell / 路由

- 桌面侧栏 active：背景色 120ms；图标/文字不变色。
- 移动底部 tab：颜色 120ms；不使用滑块/彩色胶囊。
- 路由切换：新页面 opacity 0→1 + translateY 2px→0，180ms；旧页面立即卸载，不做交叉淡入。
- 页面切换不能阻塞数据请求；先出现骨架/标题，再填内容。
- 移动端侧栏/抽屉：translateX 8px + opacity，160ms；不要全屏黑遮罩模糊。

### 4.3 概览 `/`

- 卡片不做逐卡 stagger；整组 160ms 淡入。
- 最新报告/风险/计划数字不做 count-up；医疗数字必须稳定可读。
- 风险 badge 不脉冲；颜色静态。
- 今日计划勾选：见计划页规则。
- 空状态只淡入，不做插画动画。

### 4.4 报告列表

- 行 hover：背景 120ms；不位移、不放大。
- 行点击：不缩放整行；用页面路由过渡。
- 新创建/确认后的行：背景 accent-weak 600ms 淡出；不要用风险色。
- 筛选条件变化：表格内容 opacity 0.6→1，120ms；不要整页替换。
- 删除确认：Dialog 规范；危险按钮仍用 accent，不做红色大按钮。
- 表头/数字不跳动；数据加载时保持列宽。

### 4.5 报告录入

- 添加指标行：opacity + translateY 4px，120ms；不改变表格列宽。
- 删除行：先 opacity→0，120ms 后移除；不要高度坍塌导致整页跳动。
- 结果输入非法：错误文字淡入，不抖动；`aria-invalid` 立即设置。
- 状态下拉（自动/偏高/偏低/正常）：原生 select，不做自定义浮层动画。
- 保存/确认按钮：文字“保存中…”；不要 spinner。
- 底部 sticky 操作条不做滑入；始终可见。

### 4.6 OCR 上传/校对

- Dropzone drag-over：边框/背景 120ms；不要缩放虚线框。
- 上传进度：细线 accent 宽度过渡 160ms；不要旋转扫描动画。
- 识别中：静态 skeleton 或文字状态；禁止 shimmer/旋转。
- 识别成功：结果表淡入 120ms；行不做 stagger。
- 低置信度行：静态 line-strong 左边线 + “需确认”；不呼吸闪烁。
- 异常行：静态风险色左边线；不要脉冲。
- 行内编辑：focus 边框立即出现；保存后单元格内容 opacity 120ms。
- 保存归档确认：Dialog 规范；低置信度列表不做动画。
- OCR 失败：错误块淡入；重试/手工录入按钮不做弹跳。

### 4.7 趋势 `/trends`

- 首次加载图表：折线 path 可做 350-450ms 绘制；参考带 opacity 0→1 160ms；点 fade 120ms。
- 筛选/时间范围变化：只做 160ms 数据交叉淡化，不做整图重绘 800ms。
- 医学趋势必须是线性折线，不做平滑曲线/弹性。
- 异常点：静态外圈 8px + 内芯 3px；不呼吸、不脉冲。
- 参考带：仅横向浅灰 4%；不做渐变。
- Tooltip：立即出现或 80ms 淡入；不要弹跳。
- 空状态：淡入；不要画空坐标系。
- 不同单位小多图：逐图淡入，不做 stagger。

### 4.8 风险分级与判定依据

- 分组标题/条目：整组淡入 160ms；不要逐条 stagger。
- 风险条目左侧 2px 线静态；标签颜色静态。
- **危急值/就医禁止动画强调**：不闪烁、不脉冲、不放大；必须立即可读。
- “查看判定依据” Drawer：遮罩 opacity 120ms；面板 translateX 8px + opacity 160ms；不要从屏幕外大幅飞入。
- Drawer 关闭：120ms 淡出；焦点返回触发按钮。
- Trace 加载：静态 skeleton；不要旋转。
- 置信度百分比、规则版本不做数字滚动。
- 低置信度横幅：淡入；不自动消失。

### 4.9 健康计划

- 复选框勾选：勾选线 120ms 绘制或背景 120ms；不要弹跳。
- 行完成状态：文字保持可读，不用删除线/大幅褪色；可轻微 opacity 0.85。
- 每日行 hover：背景 120ms；不位移。
- 重新生成：按钮 loading 文字；旧计划不淡出到不可见再出现。
- 妊娠/高龄提示：静态，不做警示闪烁。
- 表格不逐行入场。

### 4.10 科普

- 列表项 hover：背景 120ms；标题不变色/不位移。
- 文章详情：正文淡入 160ms；不做滚动触发的逐段动画。
- 分类切换：列表 opacity 0.6→1，120ms。
- 无配图；不要用图标动画替代内容。

### 4.11 后台

- 指标/文案 Drawer：与风险 Drawer 同一规范。
- 表格新增/编辑后：行背景 accent-weak 600ms 淡出；不要闪。
- 保存按钮：文字 loading；禁用态 text-3 + bg-subtle。
- 规则 JSON 折叠/展开：120ms opacity；不要高度弹跳；可用原生 details。
- 审计日志不逐行动画。
- 错误就地显示，不弹 alert；Toast 仅全局成功/失败，4px 上移 + fade，160ms，3s 消失。

### 4.12 通用组件六态

所有按钮/输入/选择/复选框必须有：

- default
- hover：只改颜色/边框，120ms
- focus-visible：2px accent 外环 + 2px offset，立即
- active：只改颜色/背景，不缩放
- disabled：text-3 + bg-subtle + cursor-not-allowed
- loading：保持宽度，文字/静态块，不旋转

Dialog：

- Esc 关闭，焦点陷阱，关闭后焦点回到触发元素
- 遮罩 120ms，面板 4px 上移 + opacity 160ms
- 不做 scale 弹入
- 移动端从底部出现时只做 8px 位移

Skeleton：

- 静态灰块，不做 shimmer、不做波浪
- 只占位，不延迟内容

---

## 5. 无障碍与性能

必须：

- `prefers-reduced-motion: reduce` 下：关闭 transform 动画，只保留 0-1ms 状态切换；图表不做绘制动画。
- 动画不改变 DOM 阅读顺序；不把重要文字放在动画层。
- `aria-live="polite"` 用于异步状态（保存成功/失败、OCR 状态）；不要每帧播报。
- 焦点可见性永远不被动画延迟。
- 键盘可完成：登录 → 成员 → 录入 → 确认 → 风险 trace → 计划勾选。
- 不在滚动时做大量 IntersectionObserver 动画；课程数据量也不需要。
- 只动画 transform/opacity；谨慎使用 `will-change`，动画结束移除。
- 低端 Android WebView：避免 box-shadow 动画、filter、backdrop-filter。
- 图表动画只在首次/显式筛选时；不要每次 render 重启动。
- 首屏不因动效增加超过 100ms；不引入导致 bundle 明显增大的库。
- 不影响 `npm run build` 的初始 gzip 预算（当前约 124KB）。

---

## 6. 交付物

请以**最小 diff**修改，不要重做页面：

1. `frontend/src/styles/motion.css`（如需）与 `index.css` 引入。
2. `frontend/src/lib/motion.ts`（可选：reduced motion hook / class helper）。
3. 更新 `frontend/src/components/ui/index.tsx` 中的 Button/Input/Select/Checkbox/Tabs/Dialog/Drawer/Toast/Skeleton/EmptyState/ErrorState 等。
4. 更新 `frontend/src/app/app-shell.tsx` 的路由/导航过渡。
5. 仅在确有需要时改页面级动效：登录、概览、报告、OCR、趋势、风险、计划、科普、后台。
6. 不修改 API、后端、数据库、规则、加密、权限。
7. 输出：
   - 修改文件清单；
   - 动效 token 表；
   - 每个页面新增/调整的动效说明；
   - reduced-motion 验证；
   - `npm run build` 结果；
   - Android WebView 注意事项；
   - 如新增依赖，给出版本、体积、移除方案。

---

## 7. 验收

- [ ] 所有动效 ≤ 280ms（图表首次绘制除外，且不阻塞数据）
- [ ] 无渐变/玻璃/emoji/彩色图标底/旋转 spinner/shimmer
- [ ] 无 scale > 1.02、无弹跳、无 stagger 波浪
- [ ] 危急值/就医结论没有任何呼吸/脉冲/闪烁
- [ ] `prefers-reduced-motion` 生效
- [ ] 键盘焦点可见且不被延迟
- [ ] 375/390/768/1280/1440 不破版
- [ ] 表格数字列不因动效改变宽度
- [ ] 低端 Android WebView 滚动/切换无明显掉帧
- [ ] `npm run build` 通过
- [ ] 不改后端/API/权限
- [ ] 空/错/加载/禁用/焦点/悬停六态齐全
- [ ] 动效不成为唯一信息载体

---

## 8. 明确不要做

- 不做首页滚动叙事、视频背景、3D、粒子、鼠标跟随；
- 不做卡片翻转、悬浮倾斜、彩色光晕；
- 不做全局页面缩放转场；
- 不做“AI 生成感”的渐变/紫色/玻璃；
- 不用动画掩盖加载慢或错误；
- 不给风险颜色加动画；
- 不为了动效新增 AntD/MUI；
- 不改 `docs/`、PDF、`题目8.txt`、`前端提示词.txt`；
- 不提交 `node_modules`、`.env`、`data/`、真实报告。

> 判断标准：把截图缩到 30%，版面仍安静、对齐、有节奏；把动效全部关掉，信息仍然完整；把动效打开，操作只是更顺，而不是更吵。
