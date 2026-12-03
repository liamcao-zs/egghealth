<p align="center">
  <img src="docs/assets/banner.png" alt="EggHealth · 家庭体检报告册" width="100%">
</p>

<p align="center">
  <a href="https://github.com/liamcao-zs/egghealth/actions/workflows/ci.yml"><img src="https://github.com/liamcao-zs/egghealth/actions/workflows/ci.yml/badge.svg" alt="ci"></a>
  <img src="https://img.shields.io/badge/tests-90%20passed-1f6f5c" alt="tests">
  <img src="https://img.shields.io/badge/Python-3.11%20%7C%203.12-3776AB?logo=python&logoColor=white" alt="python">
  <img src="https://img.shields.io/badge/FastAPI-0.115-009688?logo=fastapi&logoColor=white" alt="fastapi">
  <img src="https://img.shields.io/badge/React-18-20232A?logo=react&logoColor=61DAFB" alt="react">
  <img src="https://img.shields.io/badge/SQLite-15%20tables-003B57?logo=sqlite&logoColor=white" alt="sqlite">
  <img src="https://img.shields.io/badge/PaddleOCR-3.1-FF6F00" alt="paddleocr">
  <img src="https://img.shields.io/badge/Android-Capacitor%207-3DDC84?logo=android&logoColor=white" alt="android">
  <img src="https://img.shields.io/badge/license-MIT-23211D" alt="license">
</p>

<h1 align="center">EggHealth · 家庭体检报告册</h1>

<p align="center">
  把纸质/PDF 体检报告收进一本可追溯的家庭小册子：<br>
  拍照 OCR → 指标趋势 → 三级风险 → 判定依据 → 7 天健康计划。
</p>

<p align="center">
  <b>软件工程课程设计 · 题目 08</b><br>
  曹立硕（组长 / 架构师）· 胡祺（配置管理员）· 傅万涛（测试经理）
</p>

---

## 为什么做这个

体检报告通常是一年一张纸，做完就压箱底：

- **散**：纸质、PDF、微信各存一份，历年指标无法对比；
- **看不懂**：几十项指标、箭头和参考区间，非医学背景很难判断轻重；
- **不知道下一步**：是继续观察、安排复查，还是尽快就医？

EggHealth 不做诊断，也不替代医生。它只做三件事：**收进来、看趋势、给下一步**。

## 界面预览

<p align="center">
  <img src="docs/assets/overview.png" width="68%" alt="桌面概览">
  <img src="docs/assets/android.png" width="19%" alt="Android 概览">
</p>

<table>
  <tr>
    <td width="50%"><img src="docs/assets/risk.png" alt="风险分级"></td>
    <td width="50%"><img src="docs/assets/trace.png" alt="判定依据"></td>
  </tr>
  <tr>
    <td><img src="docs/assets/ocr.png" alt="OCR 校对"></td>
    <td><img src="docs/assets/plan.png" alt="健康计划"></td>
  </tr>
</table>

<p align="center"><sub>真实界面截图 · 合成演示数据 · 桌面 1440×900 / Android 390×844</sub></p>

## 功能

| 模块 | 能力 | 状态 |
|---|---|---|
| 报告录入 | 分类表单、草稿/确认、修订版、原文件加密保存 | 完成 |
| 拍照识别 | JPG/PNG/PDF、A/B/C 三种版式、逐行置信度、人工校对 | 完成 |
| 指标趋势 | 多指标、时间段、参考区间带、异常点、数据表 | 完成 |
| 风险分级 | 关注 / 复查 / 就医、危急值强制就医、低置信度不降级 | 完成 |
| 判定依据 | 规则编号、规则版本、事实、来源、置信度、完整 trace | 完成 |
| 家庭档案 | 成员数量不限、独立档案、2–5 人横向对比 | 完成 |
| 健康计划 | 依据评估生成 7 天饮食/运动、逐项打卡 | 完成 |
| 科普知识 | 指标解释、复查准备、常见疑问、免责声明 | 完成 |
| 后台管理 | 指标库、参考区间、建议文案、规则只读、审计日志 | 完成 |
| Android | Capacitor 7 WebView，局域网连接 Windows 后端 | debug APK 已验证 |
| Windows | PyWebView 管理壳，加载同一后台 | 已验证启动 |

**不做**：诊断、开药、剂量/频次、医院对接、真实患者数据、iOS。

## 架构

```mermaid
flowchart LR
  A["Android<br/>Capacitor 7"] --> API
  B["Windows Admin<br/>PyWebView"] --> API
  C["Browser<br/>React 18"] --> API

  API["FastAPI<br/>api → services → repositories"] --> DB[("SQLite<br/>15 tables")]
  API --> OCR["PaddleOCR 3.1<br/>PP-OCRv5 · CPU"]
  API --> RULES["Rule Agent<br/>18 rules · 5 branches"]
  API --> SAFE["AES-GCM<br/>JWT · RBAC · Audit"]

  OCR --> REVIEW["人工校对<br/>低置信度 → 待确认"]
  RULES --> TRACE["三级风险<br/>判定依据 trace"]
```

- **模块化单体**：路由不写 SQL/规则/加密；事务在 service；OCR 不在事务里。
- **知识外置**：18 条规则以 JSON DSL 保存，版本化、只读可查；评估记录规则版本。
- **本地优先**：单 Docker 容器 + `./data` 卷；Android 只做展示与上传，不本地跑模型。

## 技术栈

| 层 | 选型 |
|---|---|
| 后端 | Python 3.11 / 3.12 · FastAPI · SQLAlchemy 2 · SQLite · Pydantic v2 |
| 用户端 | React 18 · TypeScript · Vite · Tailwind 3.4 · Recharts 2 · TanStack Query |
| Android | Capacitor 7 · JDK 21 · Android SDK 35 |
| 管理端 | 同一 React 后台 · PyWebView + PyInstaller |
| OCR | PaddleOCR 3.1 · PP-OCRv5_server_det / rec · CPU 进程内懒加载 |
| 安全 | AES-256-GCM · PyJWT · argon2-cffi · RBAC · 审计日志 |
| 部署 | 单 Docker 容器 · `./data` 卷 · 健康检查 |

## 快速开始

```bash
git clone https://github.com/liamcao-zs/egghealth.git
cd egghealth

python -m venv .venv
# Windows
.\.venv\Scripts\activate
# macOS / Linux
# source .venv/bin/activate

pip install -r requirements.txt
cp .env.example .env
# 生成 APP_CRYPTO_KEY / JWT_SECRET（见 .env.example 顶部说明）

uvicorn app.main:app --host 0.0.0.0 --port 8080
```

浏览器打开 `http://127.0.0.1:8080`。

| 账号 | 密码 | 角色 |
|---|---|---|
| `demo` | `Demo@2026` | 家庭用户 |
| `admin` | `Admin@2026` | 管理员 |

需要真实 OCR：

```bash
pip install -r requirements-ocr.txt
# 首次加载 PaddleOCR 模型约 15–20 秒
```

Docker：

```bash
docker compose up -d --build
# 需要 OCR 时设置 INSTALL_OCR=true
```

前端开发：

```bash
cd frontend
npm install
npm run dev      # http://localhost:5173
npm run build    # FastAPI 托管 frontend/dist
```

Android debug APK：

```bash
cd frontend
npm run build
npx cap sync android
cd android
./gradlew assembleDebug
# frontend/android/app/build/outputs/apk/debug/app-debug.apk
```

真机在登录页填 `http://<电脑局域网IP>:8080/api/v1`；模拟器默认 `http://10.0.2.2:8080/api/v1`。

## OCR 与 AI 边界

这是本项目最重要的工程判断：

1. **PaddleOCR 是深度学习模型，只负责“看清字”**：文本检测、识别、方向分类、坐标聚类；不负责判断风险。
2. **核心判定是规则型智能体**：事实集 → JSON 规则 → 冲突消解 → 置信度 → 解释 → trace。确定性、可解释、离线、可审计。
3. **大模型（LLM）只作为 P2 解释润色层**：默认关闭，不参与分级。若启用，必须经过脱敏、JSON Schema、数值一致性、禁词、超时熔断、模板兜底与人工复核。

为什么不把 LLM 放核心：医学场景不能接受幻觉；隐私要求本地化；课程要求规则可查、结论可复现。详细方案与 prompt/护栏见 [`docs/05_智能体设计专章.md`](docs/05_智能体设计专章.md) 与答辩材料。

## 测试与评测

| 项 | 结果 | 说明 |
|---|---|---|
| pytest | **90 passed** | 接口、加密、权限、OCR 解析、E2E |
| Agent 评测 | 80 例，四类各 20 | 自编回归集；accuracy / macro-F1 / 就医召回 / 假安慰 |
| OCR 评测 | 9 张，3 版式 × 3 | parser 级 rowF1 / valueExact / fieldF1 |
| 浏览器 E2E | 通过 | 登录 → 建档 → OCR → 归档 → 风险 → 趋势 → 计划 → 后台 |
| Android | 模拟器通过 | 登录、概览、报告、风险、计划 |
| PaddleOCR 实机 | 通过 | A/B/C 各 3 行，置信度约 92%–99% |

> 80 例与 9 张图都是按规则/版式构造的合成数据，用于回归，**不代表临床泛化**。所有阈值均为示例，需医学背景人员复核。

## 项目结构

```text
app/                  FastAPI 后端：api / services / repositories / domain / agents / ocr
frontend/             React 用户端 + 后台；android/ 为 Capacitor 工程
frontend/paper-prototype/  纸艺设计原型（视觉基准）
desktop_admin/        Windows PyWebView 管理壳
tests/                pytest + Agent 80 例 + OCR 9 张
demo-data/ocr/        A/B/C 合成样例与标注
docs/                 需求、架构、DB、API、测试、部署、答辩文档
docs/assets/          README 截图与封面
release/              本地 APK/EXE 产物（gitignored）
```

## 文档

- [需求规格与验收](docs/02_需求规格与验收标准.md)
- [系统架构与技术选型](docs/03_系统架构与技术选型.md)
- [数据库设计](docs/04_数据库设计.md)
- [智能体设计专章](docs/05_智能体设计专章.md)
- [OCR 三版式适配](docs/06_OCR三版式适配方案.md)
- [API 接口契约](docs/07_API接口契约.md)
- [测试计划与智能体评测](docs/10_测试计划与智能体评测.md)
- [部署与交付](docs/11_部署与交付指南.md)
- [分工与贡献量](docs/13_分工进度与贡献量.md)
- [答辩提纲与脚本](docs/14_实验报告16章写作提纲与答辩脚本.md)
- [Android 构建与联调](ANDROID_BUILD.md)
- [Windows 管理端](WINDOWS_ADMIN.md)
- [医学复核清单](MEDICAL_REVIEW.md)（待医学复核）
- [手工 QA 清单](MANUAL_QA_CHECKLIST.md)

## 团队

| 姓名 | 课程角色 | 主要工作 |
|---|---|---|
| 曹立硕 | 组长 / 架构师 | 架构、DB、API、规则引擎、OCR 集成、加密、部署 |
| 胡祺 | 配置管理员 | 前端设计系统与页面、后台 UI、Git/CI、文档、演示 |
| 傅万涛 | 测试经理 | 测试计划、E2E/安全/性能、Agent/OCR 评测、缺陷分级 |

## 已知限制

- 演示数据为合成数据；阈值与参考区间需医学复核。
- OCR 的 C 版式（无框线拍照）真实场景覆盖有限；透视、阴影、印章、手写批注会降低识别率。
- 80 例 Agent 评测与 9 张 OCR 评测为自编回归集，不代表临床泛化。
- 规则在线 CRUD / dry-run / 发布回滚为 P2；当前规则只读可查、版本化。
- Android 为 debug APK；真机需同一 Wi-Fi 与局域网地址。
- 单容器 SQLite 适合家庭/课堂演示，不适合多租户高并发。

## License

[MIT](LICENSE) © 2026 曹立硕、胡祺、傅万涛

字体 Ma Shan Zheng / Gaegu 使用 SIL Open Font License 1.1；本项目是课程设计，不是医疗器械，不构成诊断或治疗建议。
