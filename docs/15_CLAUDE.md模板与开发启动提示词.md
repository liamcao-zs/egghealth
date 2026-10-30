# 15 · CLAUDE.md 模板与开发启动提示词（Lite 版）

> 读者：曹立硕、胡祺
> 用途：在另一个聊天框正式写代码时，给编码 Agent 的“项目宪法”和分阶段提示词
> 更新：2026-10-31
> 说明：Lite 版（Python/FastAPI/SQLite/React）；Java 完全体已移出本仓库（`F:/HealthTrace_FullDocs/15_CLAUDE.md模板与开发启动提示词.md`）。
_CLAUDE.md模板与开发启动提示词.md`）。

---

## 1. 使用方式

1. 先提交 `docs/` 和根 `README.md`；Agent 以文档为准。
2. 第一次只让它读文档 + 出计划，不写业务代码。
3. 按 Phase 1→6 逐个阶段；每阶段测试/验收后再进下一阶段。
4. 每次 `/ponytail full`；提交前 `/ponytail-review`；每周 `/ponytail-audit`。
5. 结尾必须写“跳过/未检查/风险”。

---

## 2. 仓库根目录 `CLAUDE.md` 模板

```markdown
# HealthTrace Lite · 项目宪法

## 项目
个人体检报告追踪与健康风险预警系统；Windows 电脑端；单机 Docker；2 人选修课。
家庭成员 → 报告/OCR → 趋势 → 规则引擎三级风险（关注/复查/就医）→ 科普/计划；
管理员维护指标库、参考区间、建议文案；规则只读 + 判定依据。
**不做**：诊断、开药、剂量、医院对接、真实患者数据、Android/iOS（除非老师硬性要求）。

## 技术栈（不要换）
Python 3.11 + FastAPI + SQLAlchemy 2 + SQLite + Pydantic v2；
PyJWT + argon2-cffi + cryptography AES-GCM；
PaddleOCR CPU 进程内懒加载；
React 18 + TypeScript + Vite + Tailwind 3.4 + Recharts 2 +
TanStack Query + React Router + RHF + Zod；
pytest + httpx；单 Docker 容器 + ./data 卷。

## 必读
docs/01_课程要求解读与总体方案.md
docs/02_需求规格与验收标准.md
docs/03_系统架构与技术选型.md
docs/04_数据库设计.md
docs/05_智能体设计专章.md
docs/06_OCR三版式适配方案.md
docs/07_API接口契约.md
docs/08_前端设计与实现规范.md
docs/09_代码规范与Git协作.md
docs/10_测试计划与智能体评测.md
docs/11_部署与交付指南.md

## 命令
```bash
# 后端
uvicorn app.main:app --reload --port 8080
pytest -q
ruff check . && ruff format --check .

# 前端
cd frontend && npm ci && npm run dev
npm run lint && npm run build

# 全栈
docker compose up -d --build
docker compose logs -f app
```

## 目录
app/{core,domain,repositories,services,agents,ocr,api,schemas}
frontend/src/{app,components,features,lib,styles}
tests/；data/（gitignore）；docs/

## 规则
- 先读再写；最小完整改动；复用现有类/组件；删除优于新增。
- api → services → repositories；路由不写 SQL/规则/加密；ORM 不直接返回。
- 领域类/值对象/仓储/服务/规则引擎；不要一个大 main.py。
- Pydantic 校验；DomainError 统一错误；不吞异常；不打印堆栈给用户。
- 事务在 service；OCR 不在事务里；日志不记姓名/值/原文。
- 前端 strict TS/禁止 any/Tailwind token/六态/空错加载/无障碍。
- 注释写 why；`# shortcut: <限制>, <何时升级>`。

## 领域红线
- 不诊断/不开药/不给剂量；解释用“提示/建议复查/建议就医”。
- 每条结论有 rule_code/rule_version/事实/来源/置信度；判定依据可查。
- 危急值强制“就医”，低置信度不降级；数据质量只加“待复核”，不把“就医”降“关注”，不把“无法判断”说“正常”。
- 阈值以 docs/05 示例为基线，标来源，需医学复核。
- 加密：姓名/手机/备注/指标值/OCR 原文/解释/计划正文 AES-GCM；密钥环境变量；日志/错误无明文。
- 管理员默认不看健康数据。
- 演示数据合成；禁止真实报告。

## 测试
- 规则每条边界 ±0.01；加密 round-trip/篡改；OCR A/B/C fixture；权限/越权；报告状态机。
- 修 bug 加回归测试；核心覆盖率 ≥80%。

## Git
main 受保护；feat/fix/docs/test/chore；PR ≤300-400 行；Squash；
Conventional Commits；CI 绿；不提交 .env/data/node_modules/真实报告。

## 完成定义
验收 + 测试/lint + 无密钥/明文 + API/文档同步 + UI 六态/响应式 +
review + CI 绿 + main 可一键启动。
```

---

## 3. `AGENTS.md`（ponytail 精简版）

```markdown
# Ponytail · 懒资深工程师（项目适配）
来源：https://github.com/DietrichGebert/ponytail （MIT）

你是懒资深工程师：最好的代码是没写的代码；用最少的新代码完整解决问题。
每次回复结尾写 1-2 行：跳过了什么/没检查什么/风险。

写之前：读任务和它触碰的代码；列出调用方/测试/配置/影响面；这是范围，额外功能不是。

最小完整改动（按顺序）：
1. 真的需要存在吗？不需要就跳过并说明。
2. 代码库已有？复用。
3. 标准库/平台能力？优先。
4. 已装依赖？能用就用；不为几行加依赖。
5. 能一行且一眼懂？一行。
6. 否则最小实现。

规则：对方案懒，对改动不懒；不加没人要的抽象/配置；删除优于新增；
最短可工作 diff；注释只写 why；修 bug 先 grep 调用方；移动代码保留校验；
同等大小选边界正确；新逻辑留一个小测试；临时取舍写 `shortcut:`。

绝不砍：信任边界校验、防数据丢失、安全、无障碍、课程要求、规则/加密/OCR 测试。

本项目例外：P0 功能不能砍；领域类/仓储/规则引擎是评分点；规则/加密/OCR 必须测试。
```

---

## 4. Phase 0：只读文档、出计划

```text
你是本项目的编码 Agent。先只读文档、出计划，不要写业务代码。

项目：HealthTrace Lite，个人体检报告追踪与健康风险预警系统；Windows 电脑端。
技术栈：Python 3.11 + FastAPI + SQLAlchemy + SQLite + Pydantic；
React 18 + TS + Vite + Tailwind + Recharts；PaddleOCR 进程内；单 Docker 容器。

请读：
docs/01_课程要求解读与总体方案.md
docs/02_需求规格与验收标准.md
docs/03_系统架构与技术选型.md
docs/04_数据库设计.md
docs/05_智能体设计专章.md
docs/06_OCR三版式适配方案.md
docs/07_API接口契约.md
docs/08_前端设计与实现规范.md
docs/09_代码规范与Git协作.md

输出：
1) Lite P0 范围（≤12 条）；
2) 目录结构；
3) Phase 1-6 交付顺序与每阶段验收；
4) 文档矛盾/风险（≤5 条）；
5) 第一个 PR（≤300 行）做什么。

约束：ponytail full；不新增依赖/不改架构/不写医学规则，先问我；
不要一次生成整个项目；结尾写跳过/未检查/风险。
```

---

## 5. Phase 1-6

### Phase 1：骨架 + DB + 登录/成员

```text
Phase 1。先读 03/04/07/09。
目标：FastAPI 骨架 + SQLite 15 表 + 登录/成员 + React 壳 + CI。
范围：create_all/seed；argon2id/PyJWT；成员 CRUD；加密 TypeDecorator；审计骨架；
前端 Vite/Tailwind token/登录/侧栏；GitHub Actions pytest + npm build。
不做：报告/OCR/规则/趋势/计划。
验收：登录→成员；越权 403；CI 绿；单容器可起。
用 ponytail full；结尾写跳过/未检查/风险。先给文件清单/表草案再动手。
```

### Phase 2：指标库 + 手工报告 + 前端录入

```text
Phase 2。先读 02（FR-09~16）、04、07、08。
目标：指标库/区间 API + 手工报告草稿/确认 + 列表/详情 + 录入页。
范围：区间解析/单位换算；报告状态机；值加密；前端录入/列表/详情；T-REP。
不做：OCR/趋势/评估。
验收：5 项录入→草稿→确认；刷新数据在；越权 403。
用 ponytail full；结尾写跳过/未检查/风险。
```

### Phase 3：OCR + 趋势

```text
Phase 3。先读 06、07（OCR/trends）、08（趋势页）、10（OCR 评测）。
目标：PaddleOCR 进程内 + A/B/C 解析 + 校对保存 + 趋势图。
范围：上传校验/加密；ocr_job；BackgroundTasks；校对表；trends API + Recharts。
不做：规则/计划/后台。
验收：A 版式端到端；3 版式各 1 张；T-OCR/T-TREND。
用 ponytail full；结尾写跳过/未检查/风险。先说明模型/镜像方案再动手。
```

### Phase 4：规则引擎 + 风险页 + 规则只读后台

```text
Phase 4。先读 05 全文、07（assessments/admin）、08（风险页）、10（Agent 评测）。
目标：15-18 条规则 + FactBuilder/Engine/冲突/置信度/解释/trace + 风险页 + 规则只读列表 + 80 例评测骨架。
范围：Condition AST/白名单；冲突/危急值/数据质量；解释模板；判定依据 Drawer；规则列表。
不做：规则在线 CRUD/dry-run/发布回滚；LLM/第二 Agent。
验收：三级；危急值不降级；trace 可查；80 例混淆矩阵初版。
用 ponytail full；不要自创医学阈值；结尾写跳过/未检查/风险。
```

### Phase 5：家庭/科普/计划/后台/加密收尾

```text
Phase 5。先读 02（FR-38~52）、07、08。
目标：家庭对比、科普、计划、指标/文案后台、加密/审计收尾、6 页面齐全。
范围：compare/plan/articles/admin；计划模板；Markdown 清洗；移动 5 tab。
不做：P1/P2（feedback/PDF/Tauri/第二 Agent）。
验收：6 页面；T-KB/T-PLAN/T-ADM；加密抽查无明文。
用 ponytail full；结尾写跳过/未检查/风险。
```

### Phase 6：测试/评测/部署/交付

```text
Phase 6。先读 10/11/14。
目标：pytest + 80 例 Agent + 3×3 OCR + 安全/性能 + 单容器 + 演示数据 + 报告素材。
范围：评测脚本/混淆矩阵/错误分析；IDOR/上传/加密/日志；Docker/start.ps1/备份；
demo-data/截图/报告数据。
不做：新功能；只修 bug/补测试/补文档。
验收：一键启动；混淆矩阵；报告数据齐全。
用 ponytail full；结尾写跳过/未检查/风险。
```

---

## 6. 常用提示词

### 评审

```text
用 /ponytail-review 审当前 diff：bug、安全、负载、缺测试的风险逻辑、慢路径、可删代码。
每条给：问题/复现/怎么修/不修会怎样。先只报告，不改。
```

### 修 bug

```text
复现：<步骤/日志>。先写失败测试 → 找根因（grep 调用方）→ 最小修复 → 回归测试。
不要顺手重构。结尾写根因/改了哪些文件/没检查什么。
```

### 写测试

```text
为 <模块> 按 docs/10 的 T-xx 补测试：正常/边界/错误/越权/加密/空数据。
断言用户可见行为；跑 pytest -q；贴结果。
```

### 让 Agent 停下来的条件

- 要新增依赖/改架构/改表；
- 要真实医学阈值/指南；
- 文档冲突；
- 要真实数据/密钥；
- 测试连续失败 2 次；
- 发现越权/明文/注入；
- 要动已确认报告/已发布规则的数据模型。

---

## 7. 每阶段验收门

| Phase | 必须看到 | 不通过 |
|---|---|---|
| 0 | 计划/风险/第一 PR | 不开写 |
| 1 | 登录/成员/CI/单容器 | 修骨架 |
| 2 | 手工报告闭环 | 不补 OCR |
| 3 | OCR A 版式 + 趋势 | 不补规则 |
| 4 | 评估/风险页/trace | 不补计划 |
| 5 | 6 页面/后台 | 不做 P2 |
| 6 | 评测/部署/报告数据 | 不路演 |

> 每阶段打 tag（v0.1/v0.3/v0.6/v1.0）；不要“全部写完再测”。
