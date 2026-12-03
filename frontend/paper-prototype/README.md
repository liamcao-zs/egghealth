# 纸艺前端原型（静态参考实现）

来源：Open Design 项目 `41194b10-9616-48f5-b98c-60ea692d653b`，2026-11-18 复制入库。
性质：**设计参考/独立原型**，使用本地演示数据，不接后端、不参与 `npm run build`。

## 打开方式

- 直接双击 `index.html`（无构建、无依赖）；或
- `npm run dev` 后访问 <http://localhost:5173/paper-prototype/index.html>

演示登录：`13800138000` / `kangji2026`（原型内任意合法手机号+6 位密码也可进入）。

## 内容

| 文件 | 说明 |
| --- | --- |
| `index.html` | 单页骨架、手绘 SVG 图标库、10 个视图、6 个 dialog |
| `styles/paper.css` | token、基础组件、外壳、响应式、reduced-motion |
| `styles/pages.css` | 逐页纸艺样式与页面级断点 |
| `app.js` | 演示数据、hash 路由、OCR 流程、SVG 趋势图、表单校验 |
| `assets/paper/grain.svg` | 纸纹贴图 |

## 与正式前端的关系

- 正式应用仍是 `frontend/src/` 的 React + 真实 API；
- 本目录只作为逐页移植的视觉与交互基准；
- 移植时保留原型的排版、材质、动效；数据与交互逻辑必须接回 React/Query/API，不能把 `app.js` 的演示数据带进正式包。

## 注意

- 原型里的姓名、指标值都是合成演示数据；
- 原型页面没有权限控制，不要把它当正式登录入口；
- 原型不包含那支 20 秒短片。
