# 09 · 代码规范与 Git 协作（Lite 版）

> 读者：曹立硕、胡祺、编码 Agent
> 用途：Python/React 代码风格、ponytail、GitHub 首次协作
> 更新：2026-10-31
> 说明：本文件是 Lite 版（Python/FastAPI/SQLite）；Java 完全体规范已移出本仓库（`F:/HealthTrace_FullDocs/09_代码规范与Git协作.md`）。

---

## 1. 总原则

1. **先读再写**：改代码前读调用方、测试、配置、影响面。
2. **最小完整改动**：只写任务需要的；不预留“以后可能”的抽象/配置/依赖。
3. **复用优先**：已有组件/服务/模式先用；删除优于新增。
4. **边界不能省**：校验、错误处理、安全、无障碍、数据不丢。
5. **有逻辑就有测试**：规则/加密/OCR 解析/权限必须测。
6. **小步提交**：一个 PR 一件事；main 始终可跑。

> 课程要求的功能不是“多余功能”；Lite 砍的是加分项，不是题目硬要求。

---

## 2. ponytail（懒资深工程师）

- 安装（Claude Code）：

```text
/plugin marketplace add DietrichGebert/ponytail
/plugin install ponytail@ponytail
```

- 用法：`/ponytail full`；提交前 `/ponytail-review`；每周 `/ponytail-audit`；`/ponytail-debt` 收 `shortcut:`。
- 六级阶梯：需要存在吗 → 代码库已有吗 → 标准库/平台能做吗 → 已装依赖能做吗 → 能一行吗 → 最小实现。
- 绝不砍：信任边界校验、防数据丢失、安全、无障碍、课程要求、规则/加密/OCR 测试。
- 临时取舍写：`# shortcut: <限制>, <何时升级>`。
- 每次回复结尾写：跳过了什么/没检查什么/风险。

> 不要用“最小”把 OCR 3 版式、规则可查、加密、成员不限砍掉；这些是题目硬要求。

---

## 3. Python 规范

### 3.1 基础

- Python 3.11；`ruff` 格式化/检查；`mypy` 可选；行宽 100；4 空格。
- 类型注解：公共函数/服务/仓储必须标注；`from __future__ import annotations` 可选。
- 不用 `print` 调试；用 `logging`。
- 不允许裸 `except:`；捕获具体异常。
- 不用可变默认参数；不用 `eval/exec`。

### 3.2 命名

| 元素 | 规则 | 例 |
|---|---|---|
| 模块/包 | snake_case | `risk_service.py` |
| 类 | PascalCase | `RiskAssessment`、`FactBuilder` |
| 函数/变量 | snake_case | `assess_report()`、`confidence` |
| 常量 | UPPER_SNAKE | `MAX_RULES` |
| 私有 | 前缀 `_` | `_decrypt_value()` |
| 测试 | `test_<行为>_when_<条件>` | `test_returns_revisit_when_glucose_7` |
| Pydantic DTO | PascalCase + Request/Response | `ReportCreateRequest` |

- 不用拼音；中文只在注释/文案。

### 3.3 目录/分层

```text
api/（路由） → services/（用例/事务） → repositories/（SQLAlchemy） → SQLite
                    │
                    ├→ domain/（实体/值对象/规则）
                    └→ agents/（规则引擎）
```

- 路由不写 SQL/规则/加密；只校验+调用+返回 DTO。
- service 管事务；一个用例一个方法。
- repository 封装 session/查询；不返回 ORM 对象给路由（转 DTO）。
- domain 不依赖 FastAPI/SQLAlchemy；用 dataclass/普通类。
- 跨模块只通过 service；不直接 import 别的 repository。

### 3.4 领域类与值对象

```python
@dataclass(frozen=True)
class MetricValue:
    number: float
    unit: str
    def __post_init__(self):
        if not self.unit: raise ValueError("unit required")
```

- 实体用类 + 行为方法（`report.confirm()`），不要到处 set dict。
- 值对象 `MetricValue`/`ReferenceRange`/`RiskLevel`/`Confidence` 带校验。
- 枚举用 `enum.StrEnum`（Python 3.11）或 `Literal`。
- 不把 ORM 对象直接当 API 响应；用 Pydantic schema。

### 3.5 校验/异常

- API 边界：Pydantic `Field(min_length=..., ge=..., le=...)`。
- 领域不变量：`__post_init__`/工厂里 `raise ValueError`。
- 业务异常：

```python
class DomainError(Exception):
    def __init__(self, code: str, message: str, status: int = 400): ...
```

- 全局 handler 返回 `{code,message,traceId}`；不返回堆栈。
- 不吞异常；外部 OCR 失败转 `OcrUnavailable`，保留原因。

### 3.6 事务/SQLAlchemy

- `Session` 依赖注入；请求结束关闭。
- service 里 `with session.begin():` 或显式 commit/rollback。
- 不在事务里跑 OCR（先提交 job，再后台执行）。
- 查询避免 N+1；趋势按成员+指标一次拉取。
- SQL 参数化；禁止 f-string 拼 SQL。

### 3.7 日志/时间/数值

- `logging.getLogger(__name__)`；参数化 `logger.info("assessment %s %dms", id, ms)`。
- 不记录姓名/手机/指标值/OCR 原文；只 ID/耗时/状态。
- 时间存 UTC ISO；展示 `Asia/Shanghai`；体检日期 `date`。
- 医学值用 `float` 够 Lite；显示按指标 precision 格式化；不要用二进制浮点做等值比较（用 tolerance）。
- 金额不涉及。

### 3.8 安全

- 密码 argon2id；JWT HS256；密钥 `.env`。
- 每个资源校验成员归属；管理员默认不看健康数据。
- 上传 magic bytes/大小/页数；文件名 UUID；路径规范化。
- Markdown 用 `bleach`/`nh3` 清洗；前端 DOMPurify。
- 加密列用统一 `EncryptedText` TypeDecorator，禁止各处手写 AES。

---

## 4. React/TypeScript 规范

- strict TS；禁止 `any`；边界用 `unknown` + Zod。
- 文件 kebab-case；组件 PascalCase；hooks `use-xxx.ts`。
- 服务端状态 TanStack Query；UI 状态 Context/URL；不引入 Redux。
- 表单 React Hook Form + Zod。
- Tailwind token；禁止 hex/内联样式（图表尺寸除外）；`cn()` 合并类。
- 组件六态/空/错/加载；375/768/1280 不破版。
- 语义标签/`label`/`focus-visible`/`aria`；颜色不是唯一信息。
- 图表 `role="img"` + `aria-label` + 下方表格。
- 不 `dangerouslySetInnerHTML`，除非 DOMPurify。
- 测试：Vitest + RTL + MSW；按角色/文本查询，不按 class。

> 详细 token/页面/图表规范见 [08](08_前端设计与实现规范.md)。

---

## 5. 测试规范

- pytest；`tests/` 按模块；fixture 合成数据。
- 必测：规则引擎（每条规则边界 ±0.01）、加密 round-trip/篡改、OCR 解析（A/B/C fixture）、权限/越权、报告状态机、区间解析/单位换算。
- 测试命名 `test_..._when_...`；一个测试一个主题。
- 不 mock 被测对象；mock OCR/时钟。
- 修 bug 加回归测试。
- 覆盖率：核心 `agents/`、`core/crypto.py`、`services/risk_service.py` ≥80%；整体不强制。

---

## 6. Git 与 GitHub（两人第一次）

### 6.1 要不要上传？要，私有仓库

- 课程要 Git 仓库；私有仓库不公开代码；两人协作/备份/CI/贡献证据。
- 不提交 `.env`、密钥、真实报告、`data/`、`node_modules`、`__pycache__`。

### 6.2 初始化

```bash
cd /f/RJGCkeshe
git init
git branch -M main
git add .
git commit -m "chore: initial docs and Lite skeleton"
git remote add origin https://github.com/<owner>/healthtrace.git
git push -u origin main
```

1. GitHub New repository → **Private** `healthtrace`。
2. Settings → Collaborators → 邀请胡祺（Write）。
3. Settings → Branches → 保护 `main`：Require PR、1 approval、CI 绿、禁 force/删除。
4. Issues labels：`feat bug docs test agent ocr ui security deploy P0 P1 P2`。
5. Projects：Backlog/Doing/Review/Done；Milestones W1-W6。

### 6.3 分支/提交

- 分支：`feat/<scope>`、`fix/<scope>`、`docs/<scope>`、`test/<scope>`、`chore/<scope>`；≤3 天。
- 提交：Conventional Commits：

```text
feat(risk): add fasting glucose rules

- add GLU_7 / GLU_11 rules
- boundary tests 6.99/7.0/7.01
- rule version lite-2026.11

Closes #12
```

- PR ≤300-400 行；描述：做了什么/为什么/怎么测/风险/截图；Squash merge；删分支。
- 至少 1 人 review；作者不能自批；CI 绿才合并。
- 不直接 push main（W1 可放宽，W2 起严格）。

### 6.4 首次协作命令

```bash
git clone https://github.com/<owner>/healthtrace.git
cd healthtrace
git checkout -b feat/report-entry
# 写代码
git add -p
git commit -m "feat(report): add manual report form"
git push -u origin feat/report-entry
# GitHub 开 PR → review → Squash merge → 删分支

git checkout main
git pull --rebase origin main
```

冲突：

```bash
git rebase main
# 解决 → git add → git rebase --continue
git push --force-with-lease   # 只自己的分支，绝不 force main
```

### 6.5 分工与贡献

- 曹：后端/Agent/OCR/部署；胡：前端/测试/文档/演示。
- 两人都要有实质提交；胡祺至少做：前端页面、测试用例、报告排版、演示视频、演示数据。
- 贡献量 Excel 可先自己填大概，按实际写，不要编 50/50；智能体单列。模板见 [团队贡献量模板.csv](团队贡献量模板.csv)。

### 6.6 CI

```yaml
# .github/workflows/ci.yml
on: [pull_request, push]
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-python@v5
        with: { python-version: "3.11" }
      - run: pip install -r requirements.txt
      - run: pytest -q
  frontend:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: "20" }
      - run: cd frontend && npm ci && npm run lint && npm run build
```

- PR 必绿；缓存 pip/npm。

### 6.7 密钥/隐私

- `.env` 永不提交；`.env.example` 占位。
- 误提交密钥：立即轮换 → 清理历史（git filter-repo/BFG）→ 通知协作者。
- 演示数据合成；老师看仓库：邀请 Read 或给 Release zip。

### 6.8 GitHub 访问不稳定

- Gitee 镜像（push 两边），GitHub 为主；或 `git bundle create healthtrace.bundle --all` 给老师/备份。

---

## 7. Definition of Done

- [ ] 验收标准满足（02/01）
- [ ] `ruff`/`pytest`/`npm run lint && npm run build` 通过
- [ ] 新逻辑有测试；边界/错误路径
- [ ] 无明文 PII/值日志；无密钥
- [ ] API/前端类型同步
- [ ] UI 六态/空/错/加载/响应式
- [ ] 文档/注释/`shortcut:` 更新
- [ ] 至少 1 人 review；CI 绿
- [ ] main 可一键启动

---

## 8. 评审清单（15 条）

1. 改动是否等于任务范围？有没有夹带重构？
2. 是否复用现有类/组件？
3. 输入校验/空值/超长/单位是否处理？
4. 成员归属/角色是否校验？
5. 敏感字段是否加密？日志是否泄露？
6. 事务边界是否正确？OCR 是否在事务外？
7. 异常是否被吞/泄露堆栈？
8. SQL 是否参数化/索引/无 N+1？
9. 规则是否有来源/边界测试/版本？
10. OCR 是否有 fixture/置信度/失败回退？
11. 前端是否用 token/组件，而非 hex/复制样式？
12. 六态/空/错/加载/375/1280 是否齐？
13. 键盘/焦点/对比度/图表替代？
14. 文案是否陈述句、无营销、无诊断口吻？
15. 是否更新 API/DB/文档/迁移？失败时用户看到什么？

---

## 9. 反模式

- 直接 push main；大 PR 挂一周；PR 混格式化。
- 提交 `.env`/`data/`/`node_modules`/真实报告。
- 路由里写 SQL/规则/加密；一个 `main.py` 塞所有接口。
- 规则写成 if 堆；加密“以后加”；OCR 失败只报错。
- 空状态写“暂无数据”；颜色当唯一风险信号。
- 为加分堆 LLM/第二 Agent/Android，把主流程拖垮。
