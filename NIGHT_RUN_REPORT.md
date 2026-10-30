# HealthTrace Lite · 夜间自主执行报告

> 执行日期：2026-10-31
> 项目路径：`F:\RJGCkeshe`
> 执行方式：按 docs/01、02、03、04、05、06、07、08、09、10、11、14、15 的 Lite 方案，Phase 0→6 小步推进。
> 最终状态：**Phase 1–5 的 P0 主流程已实现并通过测试；Phase 6 的测试、80 例评测、3×3 解析器评测、演示数据已完成；Docker 镜像未实际构建（Docker daemon 不可用），真实 PaddleOCR 推理未验证。**
> Git：已本地 init/commit/tag，未 push GitHub。

---

## 1. 最终结论

- 后端 15 张表、登录/成员、指标库/区间、手工报告、OCR 任务与 A/B/C 解析器、趋势、18 条规则、风险分级与 trace、科普、计划、家庭对比、后台指标/区间/文案/规则只读/审计/统计，均已落地。
- 前端 6 个主页面 + 概览 + 登录 + 4 个后台页面，TypeScript strict + Vite 构建通过；初始 JS gzip 约 124KB，Recharts 已拆为趋势页懒加载 chunk（约 109KB gzip）。
- 自动化测试：`pytest` **88 passed**；前端 `npm run build` 通过；`docker compose config` 通过。
- 80 例 Agent 评测：accuracy 1.0、macro-F1 1.0、就医 recall 1.0、false reassurance 0。**这是合成规则一致性评测，不是临床验证，也不是独立标注集。**
- OCR 3×3 解析器 fixture 评测：A/B/C 的 row F1、value exact、field F1 均为 1.0。**这是解析器 fixture，不是 PaddleOCR 真机推理。**
- 演示数据：3 名成员、12 份报告、12 份评估、3 份本周计划、10 篇科普、9 张 OCR 合成图。

---

## 2. 如何启动

### 本地（当前机器推荐）

```powershell
cd F:\RJGCkeshe
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt

pytest -q

cd frontend
npm install
npm run build
cd ..

uvicorn app.main:app --host 127.0.0.1 --port 8080
```

- 浏览器：`http://localhost:8080`
- 健康检查：`http://localhost:8080/api/v1/health`
- 开发前端：`cd frontend && npm run dev`（`http://localhost:5173`，Vite 代理 `/api` 到 8080）
- 演示账号（仅 dev/demo 环境）：
  - USER：`demo / Demo@2026`
  - ADMIN：`admin / Admin@2026`
- `.env` 已在本地生成并 gitignore；**不要提交**。丢失 `APP_CRYPTO_KEY` 会导致已有密文不可读。

### Docker（本机未验证）

```powershell
.\scripts\start.ps1
# 或
docker compose up -d --build
```

- 单容器，`./data` 卷，端口 8080。
- 默认 `INSTALL_OCR=false`；需要 OCR 运行时设置 `INSTALL_OCR=true` 再构建。
- 本机 Docker Desktop daemon 未启动，**镜像没有实际 build/run**；仅 `docker compose config` 通过。
- Dockerfile 目标 Python 3.11；本机只有 Python 3.12，未实际验证 3.11 镜像构建。

---

## 3. 已完成 Phase 与验收结果

| Phase | 状态 | 实际完成 / 真实验收 |
|---|---|---|
| 0 文档与计划 | 完成 | 读 docs/01–11、14、15；计划写入本文件；未等确认继续 |
| 1 骨架/DB/登录/成员 | 完成 | 15 表、WAL、foreign_keys=ON、登录锁定、USER/ADMIN、成员 CRUD/隔离、React 壳/登录、Dockerfile/compose、CI |
| 2 指标库/手工报告 | 完成 | 30 个指标、参考区间解析、单位换算、草稿/确认、H/L/N 与人工覆盖、列表筛选、详情、原文件、录入页 |
| 3 OCR + 趋势 | 完成（模型未装） | 上传校验、AES 加密存储、ocr_job、BackgroundTasks、A/B/C 解析、置信度、校对/apply/retry、失败回退手工；趋势 API/图/表/摘要 |
| 4 规则引擎 + 风险页 | 完成 | 18 条外置规则、5 类分支覆盖、FactBuilder、冲突消解、置信度、危急值、trace、风险页、后台规则只读、80 例评测 |
| 5 家庭/科普/计划/后台/安全 | 完成 | 家庭对比、10 篇科普、7 天计划、指标/区间/文案 CRUD、审计/统计、AES-GCM 抽查、文件加密、建议文案接入风险动作 |
| 6 测试/评测/部署/报告 | 部分完成 | pytest 88、80 例评测、3×3 解析器评测、9 张 OCR 合成图、演示/重置脚本、README、本报告；Docker 实际构建和真实 OCR 未验证 |

### 真实验收命令结果

```text
pytest -q
88 passed, 1 warning in 16.49s
# warning: starlette TestClient anyio.abc.BlockingPortal deprecation

cd frontend && npm run build
✓ TypeScript strict passed
✓ 912 modules transformed
dist/index-*.js        408.80 kB / gzip 124.04 kB
dist/trends-page-*.js  391.64 kB / gzip 108.81 kB
dist/index-*.css        22.16 kB / gzip   5.00 kB

python scripts/evaluate_agent.py
cases=80 accuracy=1.0 macroF1=1.0 seeDoctorRecall=1.0 falseReassurance=0

python scripts/evaluate_ocr.py
A: rows=9/9  rowF1=1.0 valueExact=1.0 fieldF1=1.0
B: rows=11/11 rowF1=1.0 valueExact=1.0 fieldF1=1.0
C: rows=9/9  rowF1=1.0 valueExact=1.0 fieldF1=1.0
```

### 运行时抽查

```text
GET /api/v1/health -> {"status":"ok","db":"ok","ocr":"unavailable"}
GET / -> 200（FastAPI 托管构建后的 React）
GET /openapi.json -> 200（APP_ENV=dev；Docker 默认 APP_ENV=docker 时关闭）
demo 登录 -> 3 名成员；陈默 4 份报告、4 份评估、1 份本周计划
admin 登录 -> 18 条规则；/api/v1/members -> 403（管理员默认不看健康数据）
SQLite -> 15 张业务表；PRAGMA foreign_keys=1；journal_mode=wal
```

---

## 4. 主要接口/页面

### 后端

- `/api/v1/auth/*`、`/members`、`/members/{id}/summary`、`/members/compare`
- `/indicators`、`/members/{id}/reports`、`/reports/*`（含 `/revisions`、`/confirm`、`/file`、`/assess`）
- `/members/{id}/ocr-jobs`、`/ocr-jobs/*`（job/result/apply/retry）
- `/members/{id}/trends`
- `/assessments/*`、`/members/{id}/assessments/latest`
- `/members/{id}/plans`、`/plan-items/*`
- `/articles/*`
- `/admin/indicators`、`/admin/ranges`、`/admin/advice`、`/admin/rules`、`/admin/audit-logs`、`/admin/stats`

### 前端

登录、概览、报告列表、报告录入/编辑、OCR 上传/校对、报告详情、趋势、风险与判定依据 Drawer、家庭档案与横向对比、科普列表/详情、健康计划、指标库/规则集/建议文案/审计日志后台。

---

## 5. 加密、权限、审计

- AES-256-GCM 字段：姓名、身高/体重、电话/备注、机构/备注、指标值/原文/证据、OCR 原名/完整结果、评估 trace、结论/解释/建议、计划正文/来源说明。
- 文件：报告原图/PDF 加密为 `.enc`，只经鉴权接口解密；文件名随机 UUID。
- 密码 Argon2id；JWT HS256；登录 5 次失败锁定 10 分钟；USER/ADMIN 分离；管理员默认不能访问成员/报告/评估/计划。
- 报告确认后只读；修订生成新草稿并写 `supersedes_report_id`；删除成员软删 + 报告作废 + 文件清理。
- 审计：登录、报告查看、文件查看、删除、OCR 上传/保存、评估、计划、后台变更；日志不含健康值。
- 数据库抽查：姓名、指标值、评估解释、计划正文、trace 均为 `v1:` 密文；`test_security.py` 覆盖。

---

## 6. 已知缺口 / 跳过项 / 风险

### 6.1 硬缺口

1. **真实 PaddleOCR 未运行**：本机 Python 3.12 下 `pip install -r requirements-ocr.txt` 的 dry-run 在 pandas 构建阶段失败（`pkg_resources`），未安装 Paddle。`GET /api/v1/health` 当前 `ocr:"unavailable"`；上传会失败并提示“可先手工录入”。
2. **Docker 镜像未实际构建**：本机 Docker daemon 未启动；只验证了 `docker compose config`。无法声明“干净机器 5 分钟内可登录”已验收。
3. **OCR 3×3 是解析器 fixture 评测**：9 张合成图已生成，但评测用模拟 OCR 文本块验证 A/B/C 解析器，不是 PaddleOCR 对图片的真实识别结果。不能把 1.0 当作真实 OCR 精度。
4. **无浏览器 E2E/截图/axe/Lighthouse**：前端通过了 strict TS 与 build，但没有 Playwright、无真实浏览器走查；响应式/视觉/六态仍需人工验收。
5. **本机 Python 3.12，不是锁定的 3.11**；Dockerfile 用 3.11，但未 build 验证。

### 6.2 功能取舍（按 Lite 文档）

- 规则后台只读（无在线编辑/dry-run/发布/回滚），符合 docs/01、03、07 的 Lite 决策；docs/02 的 FR-34 是通用版要求，未执行。
- 规则 18 条，覆盖阈值/趋势/组合/上下文/数据质量；未包含 HGB/eGFR/ALT 2–5× 等更多规则。
- Agent 80 例为合成规则一致性评测，未做双人独立标注、Cohen's kappa、70/30 划分；指标 1.0 **不代表临床准确性**。
- 反馈（已预约/已复查）、成员导出、审计保留 180 天、规则命中统计的完整报表未实现（P1/加分项）。
- OCR 校对前的原图预览未做；保存报告后可在报告详情查看原图。
- 计划是规则模板，不做药物、剂量、频次；妊娠/高龄只给保守提示。
- Markdown 由前端安全渲染为 React 文本，后端剥离 HTML；未引入 DOMPurify。
- 未运行 ruff/mypy；没有前端 Vitest/RTL 测试。
- 未对 OCR 模型做 Docker 模型烘焙；`INSTALL_OCR=true` 属未验证路径。

### 6.3 医学与合规风险

- 所有阈值均为 docs/05 示例，**没有医学背景人员复核**；不得当作临床标准。
- 参考区间为示例，真实使用需按实验室报告配置。
- 风险文案避免诊断/开药/剂量，但解释模板和建议文案仍需医学审查。
- 演示数据全部合成；未使用真实患者数据。
- 管理员默认隔离已实现；如果未来做受控支持访问，必须补审计与授权。

---

## 7. 每阶段“跳过/未检查/风险”

### Phase 1
- 跳过：OAuth、密码找回、多账号家庭共享、CI 远程实际运行。
- 没检查：Docker 容器启动、Windows 干净机、浏览器登录 UI。
- 风险：本机 Python 3.12；SQLite 单 worker 约束；登录锁定为进程内存（重启重置）。

### Phase 2
- 跳过：报告批量导入、PDF 导出、参考区间导入/导出。
- 没检查：20 项指标录入 <3 分钟的真实计时、移动端录入体验。
- 风险：单位换算只覆盖 docs/04 列出的已知指标；未知单位只标待复核。

### Phase 3
- 跳过：真实 PaddleOCR 模型下载/推理、PP-Structure 表格结构、PDF 文本层高级表格抽取。
- 没检查：真实图片的 A/B/C 准确率、OCR 单页耗时、扫描 PDF 渲染。
- 风险：OCR 失败只能手工录入；OCR 评测 1.0 仅是解析器 fixture；`requirements-ocr.txt` 在 Python 3.12 下不可直接安装。

### Phase 4
- 跳过：规则在线 CRUD/dry-run/发布/回滚、规则命中统计报表、第二 Agent/LLM。
- 没检查：临床标注一致性、macro-F1 在独立测试集上的泛化、p95 压测。
- 风险：80 例是合成规则一致性评测；18 条规则覆盖有限；阈值未经医学复核。

### Phase 5
- 跳过：反馈闭环、成员导出、计划完成率统计、审计保留策略、规则发布。
- 没检查：家庭对比大表格移动端、后台页面真实浏览器操作、无障碍 axe。
- 风险：建议文案接入后可能覆盖规则原文案，需管理员谨慎维护；家庭对比“最近异常 Top 5”是规则推导，不是临床优先级。

### Phase 6
- 跳过：Docker build/run、PaddleOCR 真机、Playwright E2E、axe/Lighthouse、性能压测、贡献量 Excel。
- 没检查：单容器 5 分钟登录、重启持久化、备份恢复演练、375/1280 真机截图。
- 风险：Docker 未验证；真实 OCR 未验证；“一键部署”目前只有脚本和 compose 配置，没有构建证据。

---

## 8. 明早建议先做的 3 件事

1. **先验证 Docker**：启动 Docker Desktop，执行 `docker compose up -d --build`，确认 `/api/v1/health` 和登录；再决定是否设置 `INSTALL_OCR=true` 构建 PaddleOCR，并跑 9 张合成图。若构建失败，保留 `INSTALL_OCR=false` 并明确演示“OCR 失败 → 手工录入”的降级路径。
2. **做一次真实浏览器走查**：登录 → 成员 → 手工录入 5 项 → 确认 → 风险/判定依据 → 趋势 → 计划 → 科普 → 后台指标/文案/审计；在 1280 和 375 宽度各看一遍，修布局/六态/可访问性问题。
3. **医学与评测复核**：请有医学背景的人逐条复核 18 条规则、参考区间、解释/建议文案和 80 例标签；把“合成规则一致性评测”改成老师能接受的表述，补充真实/独立标注（如时间允许）和报告第 11/16 章数据。

---

## 9. 其他说明

- ponytail 插件 `/ponytail` 在本会话不可用；已按 docs/09 的 AGENTS.md 精简规则执行，并在 `AGENTS.md`/`CLAUDE.md` 落地。
- `.env` 未提交；`data/`、`frontend/dist/`、`node_modules`、`__pycache__`、`eval-output/` 均已 gitignore。
- Git tag：`phase-1`、`phase-2`、`phase-3`、`phase-4`、`phase-5`；Phase 6 完成后打 `phase-6`。
- 最后已停止 uvicorn 后台进程；仓库保持可读，`data/healthtrace.db` 保留合成演示数据。
- 未 push GitHub。
