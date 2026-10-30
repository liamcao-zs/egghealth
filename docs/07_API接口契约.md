# 07 · API 接口契约

> 读者：曹立硕（后端）、胡祺（前端）、编码 Agent
> 用途：前后端联调、OpenAPI 生成、写报告第 7/9 章
> 更新：2026-10-31

---

> **Lite 执行版说明**：本文是通用设计；Lite 实际执行以 [01](01_课程要求解读与总体方案.md) 为准。技术栈 Python/FastAPI/SQLite；规则 15-18 条、Agent 80 例、OCR 3×3、后台规则只读。完全体已移出本仓库（`F:/HealthTrace_FullDocs`）。


## 1. 通用约定

| 项 | 约定 |
|---|---|
| Base URL | `/api/v1`；FastAPI 路由直接挂 `/api/v1/...`；Lite 无 Nginx，静态文件与 API 同进程 |
| 协议 | JSON UTF-8；文件上传 `multipart/form-data` |
| 认证 | `Authorization: Bearer <JWT>`（除登录/健康检查） |
| 时间 | 日期 `YYYY-MM-DD`；时间戳 ISO 8601 带偏移，如 `2026-10-31T10:15:30+08:00` |
| ID | UUID 字符串 |
| 数值 | JSON number（最多 4 位小数）；文本指标用 `valueText` |
| 分页 | `?page=0&size=20&sort=examDate,desc`；返回 `items/page/size/total/totalPages` |
| 过滤 | 未识别的 query 参数忽略；非法值 400 |
| 幂等 | 确认报告、评估、OCR apply、计划生成支持重复请求（见各接口） |
| 错误 | RFC 7807 `application/problem+json` + `code`/`traceId`/`errors[]` |
| 版本 | 路径版本 `/v1`；破坏性变更升 `/v2` |
| 限流 | 登录 5 次/10 分钟/账号+IP；OCR 10 次/小时/用户；超限 429 |
| CORS | dev `http://localhost:5173`；docker 同源；不允通配 |
| 安全头 | CSP、X-Content-Type-Options、Referrer-Policy、Permissions-Policy、HSTS（仅 HTTPS） |

### 1.1 错误响应

```json
{
  "type": "https://healthtrace.local/errors/report-not-found",
  "title": "报告不存在",
  "status": 404,
  "detail": "报告不存在或无权访问",
  "instance": "/api/v1/reports/3f2a...",
  "code": "REPORT_NOT_FOUND",
  "traceId": "c0a8012e-...",
  "errors": []
}
```

- `detail` 是给用户看的中文；`errors[]` 用于字段级校验：`{"field":"examDate","message":"不能晚于今天"}`。
- 不返回堆栈、SQL、内部类名。

### 1.2 状态码

| 码 | 用途 |
|---|---|
| 200 | 查询/更新成功 |
| 201 | 创建成功（成员/报告/规则集） |
| 202 | 已接受（OCR 异步任务） |
| 204 | 删除成功 |
| 400 | 参数/JSON/规则校验失败 |
| 401 | 未登录/token 过期 |
| 403 | 无权限/越权 |
| 404 | 资源不存在（或无权，避免枚举） |
| 409 | 状态冲突/并发/重复发布 |
| 413 | 文件过大 |
| 415 | 文件类型不支持 |
| 422 | 业务校验失败（如 PDF 页数、单位未知） |
| 429 | 限流 |
| 500 | 未预期错误 |
| 503 | OCR/DB 暂不可用 |

### 1.3 错误码

| code | HTTP | 说明 |
|---|---|---|
| `AUTH_INVALID` | 401 | 用户名或密码错误 |
| `AUTH_LOCKED` | 423 | 账号锁定 |
| `TOKEN_EXPIRED` | 401 | token 过期 |
| `FORBIDDEN` | 403 | 角色/资源权限不足 |
| `MEMBER_NOT_FOUND` | 404 | 成员不存在/无权 |
| `REPORT_NOT_FOUND` | 404 | 报告不存在/无权 |
| `REPORT_NOT_DRAFT` | 409 | 已确认报告不可编辑 |
| `REPORT_ALREADY_CONFIRMED` | 409 | 重复确认（可幂等返回 200） |
| `METRIC_INVALID` | 422 | 指标值/单位/区间非法 |
| `UNIT_UNSUPPORTED` | 422 | 单位无法换算 |
| `REFERENCE_RANGE_MISSING` | 422 | 无参考区间（可保存，但评估需复核） |
| `OCR_JOB_NOT_FOUND` | 404 | 任务不存在 |
| `OCR_FAILED` | 503 | OCR 服务失败 |
| `OCR_TIMEOUT` | 504 | 识别超时 |
| `OCR_NOT_PARSED` | 409 | 任务未完成，不能 apply |
| `OCR_ALREADY_APPLIED` | 409 | 已生成报告（可幂等返回 reportId） |
| `FILE_TOO_LARGE` | 413 | >15MB |
| `FILE_TYPE_UNSUPPORTED` | 415 | 非 JPG/PNG/PDF |
| `PDF_TOO_MANY_PAGES` | 422 | >10 页 |
| `RULE_SET_INVALID` | 400 | 规则 schema/语义错误 |
| `RULE_SET_NOT_DRAFT` | 409 | 已发布不可改 |
| `RULE_SET_CONFLICT` | 409 | 并发发布/版本已存在 |
| `ASSESSMENT_NOT_FOUND` | 404 | 评估不存在 |
| `PLAN_NOT_READY` | 409 | 无评估/无计划 |
| `VALIDATION_ERROR` | 400 | 通用字段校验 |
| `RATE_LIMITED` | 429 | 限流 |
| `INTERNAL_ERROR` | 500 | 未知错误 |

---

### 1.4 健康检查

#### GET `/api/v1/health`

无需认证；给 Docker healthcheck/启动脚本用。

```json
{"status":"ok","db":"ok","ocr":"lazy"}
```

- DB 不可用 → 503 `{"status":"degraded","db":"down"}`；
- OCR 未加载不算不健康（懒加载），`ocr:"lazy"`。

---

## 2. 认证

### POST `/auth/login`

```json
{"username":"demo","password":"Demo@2026"}
```

200：

```json
{
  "accessToken": "eyJ...",
  "tokenType": "Bearer",
  "expiresIn": 28800,
  "user": {"id":"...","username":"demo","displayName":"陈默","role":"USER"}
}
```

401：`AUTH_INVALID`；423：`AUTH_LOCKED`。

### POST `/auth/logout`

204。客户端清除 token；服务端不做 denylist（P2）。

### GET `/auth/me`

200：`{"id","username","displayName","role"}`。

---

## 3. 家庭成员

### GET `/members`

200：

```json
{
  "items": [
    {"id":"...","name":"陈默","relation":"SELF","sex":"MALE","age":38,"birthYear":1988,
     "heightCm":175.0,"weightKg":72.0,"bmi":23.5,"pregnancyStatus":null,
     "reportCount":4,"lastExamDate":"2026-10-12","latestLevel":"REVISIT"}
  ],
  "page":0,"size":20,"total":3,"totalPages":1
}
```

### POST `/members`

```json
{"name":"陈建国","relation":"FATHER","sex":"MALE","birthYear":1958,
 "heightCm":170,"weightKg":68,"pregnancyStatus":null,"notes":""}
```

201 + MemberDTO；400 校验错误。

### GET `/members/{id}`

200 + MemberDTO。

### PATCH `/members/{id}`

部分更新；只传要改的字段；`pregnancyStatus` 仅 FEMALE 可设。

### DELETE `/members/{id}`

204；软删 + 级联（报告/文件/评估/计划）；审计。

### GET `/members/{id}/summary`

```json
{
  "member": {"id":"...","name":"陈默"},
  "latestReport": {"id":"...","examDate":"2026-10-12","metricCount":32,"abnormalCount":8},
  "latestAssessment": {"id":"...","overallLevel":"REVISIT","critical":false,
                       "needsReview":false,"confidence":0.90,"createdAt":"..."},
  "counts": {"reports":4,"assessments":4,"plans":2},
  "planToday": {"planId":"...","done":2,"total":6}
}
```

### GET `/members/compare?memberIds=a,b&codes=GLU_FASTING,TC`

```json
{
  "codes": ["GLU_FASTING","TC"],
  "members": [{"id":"...","name":"陈默"},{"id":"...","name":"陈建国"}],
  "rows": [
    {"indicatorCode":"GLU_FASTING","indicatorName":"空腹血糖","unit":"mmol/L",
     "values":[{"memberId":"...","value":7.4,"date":"2026-10-12","flag":"H","refLower":3.9,"refUpper":6.1,"applicable":true},
               {"memberId":"...","value":5.6,"date":"2026-09-20","flag":"N","refLower":3.9,"refUpper":6.1,"applicable":true}]}
  ]
}
```

---

## 4. 报告

### POST `/members/{id}/reports`

```json
{
  "examDate":"2026-10-12",
  "institution":"市第一医院体检中心",
  "reportType":"GENERAL",
  "note":"年度体检",
  "metrics":[
    {"indicatorCode":"GLU_FASTING","value":7.4,"unit":"mmol/L",
     "refLower":3.9,"refUpper":6.1,"refText":"3.9-6.1"},
    {"indicatorCode":"URINE_PROTEIN","valueText":"阴性","unit":""}
  ]
}
```

201：`ReportDTO`（status DRAFT）。校验：
- examDate 必填、≤今天；
- metrics ≥1；
- 数值指标 value 为 number；文本指标 valueText；
- 单位可换算到指标默认单位，否则 `UNIT_UNSUPPORTED`；
- 参考区间可缺省（用库默认）；仍缺则警告不阻断。

### GET `/members/{id}/reports?from=&to=&status=&source=&page=&size=`

200 `PageResponse<ReportSummary>`：

```json
{"items":[{"id":"...","examDate":"2026-10-12","institution":"市第一医院",
 "source":"OCR","status":"CONFIRMED","metricCount":32,"abnormalCount":8,
 "overallLevel":"REVISIT","createdAt":"..."}],
 "page":0,"size":20,"total":4,"totalPages":1}
```

### GET `/reports/{id}`

200 `ReportDetail`：分组指标、每个值的 flag/参考区间/来源/置信度/原图链接/评估摘要。

### PATCH `/reports/{id}`

仅 DRAFT；只改元信息：`examDate`/`institution`/`reportType`/`note`。已确认 409 `REPORT_NOT_DRAFT`。

### PUT `/reports/{id}/metrics`

仅 DRAFT；**整体替换**报告指标数组（前端校对后一次性提交最省事）。请求体同创建时的 `metrics`；成功 200 返回 `ReportDetail`。已确认 409。

### POST `/reports/{id}/confirm`

- DRAFT → CONFIRMED；生成不可变快照；触发评估（同步返回 assessmentId，或异步任务；建议同步，200ms 内）。
- 已确认重复调用：200 返回已有 assessment（幂等）。
- 200：`{"reportId","status":"CONFIRMED","assessmentId","overallLevel","critical","needsReview"}`。

### DELETE `/reports/{id}`

204；级联指标/文件/评估；审计。已确认报告需 `?confirm=true` 二次确认（前端弹窗）。

### GET `/reports/{id}/file`

- `200 application/octet-stream` 或图片/PDF；`Content-Disposition: inline`；
- 鉴权 + 审计 `FILE_VIEW`；
- 文件不存在 404；未授权 403。

### POST `/reports/{id}/assess?force=false`

- 仅 CONFIRMED；
- `force=false`：同 `input_hash` 已有评估则返回最新；
- `force=true`：重跑并新建评估；
- 200 `AssessmentDTO`。

### GET `/reports/{id}/assessments`

200 列表（历史评估，分页）。

---

## 5. 指标与趋势

### GET `/indicators?category=&q=&enabled=true`

200：

```json
{"items":[{"id":"...","code":"GLU_FASTING","name":"空腹血糖",
 "aliases":["血糖(空腹)","GLU"],"category":"GLUCOSE","defaultUnit":"mmol/L",
 "valueType":"NUMERIC","precision":2,"enabled":true}]}
```

### GET `/indicators/{id}/range?memberId=&examDate=`

200：

```json
{"indicatorId":"...","lower":3.9,"upper":6.1,"lowerInclusive":true,"upperInclusive":true,
 "unit":"mmol/L","source":"示例参考区间","specificity":"SEX_AGE"}
```

无匹配：200 + `{"present":false,"message":"参考区间待维护"}`（不 404）。

### GET `/members/{id}/trends?codes=GLU_FASTING,TC&range=ALL&from=&to=`

- `range`: `1Y`/`3Y`/`ALL`，默认 ALL；与 from/to 互斥（同时传 400）。
- codes 1-5 个；不存在/停用 400。
200：

```json
{
  "memberId":"...",
  "series":[
    {"indicatorCode":"GLU_FASTING","indicatorName":"空腹血糖","unit":"mmol/L",
     "points":[{"date":"2023-05-10","value":5.8,"flag":"N","refLower":3.9,"refUpper":6.1},
               {"date":"2026-10-12","value":7.4,"flag":"H","refLower":3.9,"refUpper":6.1}],
     "summary":{"latest":7.4,"latestDate":"2026-10-12","delta":0.3,
                "deltaFrom":"2025-07-08","consecutiveAbnormal":3,
                "text":"较 2025-07 上升 0.3 mmol/L，已连续三次高于参考上限"}},
    {"indicatorCode":"TC","unit":"mmol/L","points":[...],"summary":{...}}
  ],
  "rangeSegments":[
    {"indicatorCode":"GLU_FASTING","from":"2023-01-01","to":null,"lower":3.9,"upper":6.1}
  ]
}
```

> 不同单位的多指标由前端切成小多图；API 不强行合并。

---

## 6. OCR

### POST `/members/{id}/ocr-jobs`

`multipart/form-data`：
- `file`：JPG/PNG/PDF，≤15MB；
- `layoutHint`：`auto|A|B|C`，可选。

202：

```json
{"jobId":"...","status":"PENDING","createdAt":"..."}
```

错误：413/415/422/429。

### GET `/ocr-jobs/{id}`

200：

```json
{"id":"...","status":"RUNNING","layoutType":null,"progress":0.4,
 "errorCode":null,"errorMessage":null,"createdAt":"...","startedAt":"...","finishedAt":null}
```

`PARSED` 后 `progress=1`；`FAILED` 带 errorCode/message。

### GET `/ocr-jobs/{id}/result`

- 仅 `PARSED`；否则 409 `OCR_NOT_PARSED`。
200：

```json
{
  "jobId":"...","layoutType":"A","layoutConfidence":0.93,"engineVersion":"...",
  "rows":[
    {"rowId":"r1","lineNo":1,"rawName":"空腹血糖","indicatorCode":"GLU_FASTING",
     "indicatorName":"空腹血糖","value":7.4,"valueText":null,"unit":"mmol/L",
     "refLower":3.9,"refUpper":6.1,"refText":"3.9-6.1","flag":"H",
     "page":1,"bbox":[120,340,280,360],"evidence":"空腹血糖 7.4 ...",
     "confidence":0.93,"needsReview":false,"matchCandidates":[]}
  ],
  "summary":{"total":32,"needsReview":5,"unmatched":1}
}
```

### POST `/ocr-jobs/{id}/apply`

```json
{
  "examDate":"2026-10-12",
  "institution":"市第一医院",
  "reportType":"GENERAL",
  "rows":[
    {"rowId":"r1","indicatorCode":"GLU_FASTING","value":7.4,"unit":"mmol/L",
     "refLower":3.9,"refUpper":6.1,"refText":"3.9-6.1","corrected":false}
  ]
}
```

- 201：`{"reportId":"...","status":"DRAFT"}`；
- 已 APPLIED：409 `OCR_ALREADY_APPLIED` + `reportId`（幂等提示）；
- 行缺 indicatorCode/值：400；
- 低置信度未确认：前端二次确认，后端不强制（记录 `corrected`）。

### POST `/ocr-jobs/{id}/retry`

```json
{"layoutHint":"B"}
```

202 新 jobId（同文件）；旧 job 保留。

---

## 7. 评估

### GET `/assessments/{id}`

```json
{
  "id":"...","memberId":"...","reportId":"...","ruleSetVersion":"2026.11.1",
  "overallLevel":"REVISIT","critical":false,"needsReview":false,
  "confidence":0.90,"dataCompleteness":0.95,
  "summary":{"totalFindings":5,"seeDoctor":0,"revisit":3,"attention":2,"unknown":0},
  "findings":[
    {"id":"...","indicatorCode":"GLU_FASTING","indicatorName":"空腹血糖",
     "value":7.4,"unit":"mmol/L","level":"REVISIT","critical":false,
     "ruleCode":"GLU_FASTING_7_11","explanation":"...","action":"...",
     "source":"...","reportedAt":"...","feedback":null}
  ],
  "disclaimer":"本系统用于健康信息整理与风险提示，不构成诊断或治疗建议。",
  "createdAt":"..."
}
```

> `overallLevel` 取值 `NORMAL/ATTENTION/REVISIT/SEE_DOCTOR/UNKNOWN`；`UNKNOWN` 只表示“全部指标无法评估”（缺单位/区间/冲突），不是第四档风险。**不要把它当“正常”**。

### GET `/assessments/{id}/trace`

```json
{
  "assessmentId":"...","ruleSetVersion":"2026.11.1","engineVersion":"1.0.0",
  "inputHash":"...","latencyMs":37,
  "confidenceComponents":{"completeness":0.95,"ocrQuality":0.93,"ruleCoverage":0.92,
                          "rangeSpecificity":0.90,"historyAvailability":1.0},
  "matched":[{"ruleCode":"GLU_FASTING_7_11","severity":"REVISIT","priority":100,
              "durationUs":120,"source":"..."}],
  "notMatchedTop":[{"ruleCode":"GLU_FASTING_GE_11_1","failedCondition":"value.number >= 11.1"}],
  "conflictResolution":"同指标多条命中，保留最高严重度；支持规则 GLU_CONSECUTIVE_3",
  "dataQuality":{"unitMissing":0,"lowConfidence":1,"duplicateConflicts":0}
}
```

### GET `/members/{id}/assessments/latest`

200 AssessmentDTO；无评估 404 `ASSESSMENT_NOT_FOUND`（前端显示空状态）。

### POST `/findings/{id}/feedback`

```json
{"action":"BOOKED","note":"已预约下周二内分泌科"}
```

201；action ∈ `BOOKED/REVISITED/IGNORED/DONE`。

---

## 8. 健康计划

### POST `/members/{id}/plans`

```json
{"assessmentId":"...","weekStart":"2026-11-02","force":false}
```

- 201 `PlanDTO`；同成员+weekStart 已存在且 `force=false` → 200 返回已有；
- 无评估/评估不属于该成员 → 409/404。

### GET `/members/{id}/plans?weekStart=`

200 `PlanDTO` 或 404。

### PATCH `/plan-items/{id}`

```json
{"done":true}
```

200；更新完成时间；幂等。

`PlanDTO`：

```json
{
  "id":"...","memberId":"...","assessmentId":"...","weekStart":"2026-11-02",
  "status":"GENERATED","sourceNote":"依据 2026-10 体检结果生成",
  "days":[
    {"dayOfWeek":1,"date":"2026-11-02",
     "diet":"早餐：燕麦+鸡蛋；午餐：...；晚餐：...",
     "exercise":"快走 30 分钟（中等强度）","doneDiet":false,"doneExercise":false}
  ],
  "precautions":"...",
  "disclaimer":"..."
}
```

> 实际存储是 `health_plan_item` 按 DIET/EXERCISE 两行；API 按天聚合。

---

## 9. 科普

### GET `/articles?category=&q=&page=&size=`

200 `PageResponse<ArticleSummary>`：`slug/title/summary/category/readMinutes/publishedAt`。

### GET `/articles/{slug}`

200：`slug/title/summary/contentMd/category/tags/publishedAt/relatedIndicators/disclaimer`。

> `contentMd` 由前端 DOMPurify 后渲染；后端也做一次白名单清洗。

---

## 10. 管理后台

> 全部 `ADMIN`；`@PreAuthorize`。管理员默认不能访问成员/报告/评估接口（隐私隔离）。

### 指标库

- `GET /admin/indicators?q=&category=&enabled=`
- `POST /admin/indicators` `{code,name,aliases,category,defaultUnit,valueType,precision,description,sortOrder,enabled}`
- `PATCH /admin/indicators/{id}`
- `DELETE /admin/indicators/{id}`（软停用；有历史引用不物理删）
- `GET /admin/indicators/{id}/ranges`
- `POST /admin/indicators/{id}/ranges` `{sex,ageMin,ageMax,pregnancy,lower,upper,lowerInclusive,upperInclusive,unit,source,effectiveFrom,effectiveTo}`
- `PATCH /admin/ranges/{id}`
- `DELETE /admin/ranges/{id}`

### 建议文案

- `GET /admin/advice?indicatorId=&level=&enabled=`
- `POST /admin/advice` `{indicatorId?,level?,title,bodyMd,sourceRef,enabled}`
- `PATCH /admin/advice/{id}`
- `DELETE /admin/advice/{id}`

### 规则（Lite 只读）

> Lite 规则由 `seed.py`/JSON 维护，**不提供在线编辑/校验/dry-run/发布/回滚**；满足“规则可查”即可。

- `GET /admin/rules?version=` → 规则列表（code/name/severity/critical/enabled/命中次数）
- `GET /admin/rules/{code}` → 规则详情（条件 JSON、解释/建议模板、来源、version）
- `GET /admin/rules/{code}/stats` → 命中次数/最近命中/低置信度率
- `GET /assessments/{id}/trace` → 某次评估的命中/未命中/置信度/版本

> 如果时间富余再加 dry-run；不要为了它拖垮 P0。

### 审计/统计

- `GET /admin/audit-logs?from=&to=&actorId=&action=&page=`
- `GET /admin/stats` → 成员数/报告数/评估数/OCR 成功率/待复核数/规则命中 Top10
- `GET /admin/ocr-jobs?status=&page=`（排障用，不含原文）

---

## 11. 关键流程示例（curl）

```bash
BASE=http://localhost:8080/api/v1

# 1) 登录
TOKEN=$(curl -s -X POST $BASE/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"demo","password":"Demo@2026"}' | jq -r .accessToken)

# 2) 成员
curl -s $BASE/members -H "Authorization: Bearer $TOKEN"

# 3) 手工报告（草稿）
REPORT=$(curl -s -X POST $BASE/members/$MEMBER_ID/reports \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"examDate":"2026-10-12","institution":"市第一医院","reportType":"GENERAL",
       "metrics":[{"indicatorCode":"GLU_FASTING","value":7.4,"unit":"mmol/L",
                   "refLower":3.9,"refUpper":6.1}]}' | jq -r .id)

# 4) 确认 + 评估
curl -s -X POST $BASE/reports/$REPORT/confirm -H "Authorization: Bearer $TOKEN"

# 5) 趋势
curl -s "$BASE/members/$MEMBER_ID/trends?codes=GLU_FASTING&range=ALL" \
  -H "Authorization: Bearer $TOKEN"

# 6) OCR（异步）
JOB=$(curl -s -X POST $BASE/members/$MEMBER_ID/ocr-jobs \
  -H "Authorization: Bearer $TOKEN" -F "file=@demo-data/ocr/A/a1.png" | jq -r .jobId)
curl -s $BASE/ocr-jobs/$JOB -H "Authorization: Bearer $TOKEN"
curl -s $BASE/ocr-jobs/$JOB/result -H "Authorization: Bearer $TOKEN"
```

---

## 12. OpenAPI 与前端类型

- FastAPI 自动生成：`/openapi.json`；`/docs` 仅 dev 开放；生产关闭。
- 前端生成类型：

```json
// package.json scripts
{
  "api:types": "openapi-typescript http://localhost:8080/openapi.json -o src/lib/api/schema.d.ts"
}
```

- 约定：Pydantic DTO 加 `Field(description=...)`；示例值用真实中文（不要 `item1`/`张三`）。
- CI：启动后端导出 `openapi.json`；前端 `openapi-typescript` 生成；类型漂移即失败（P1）。
- 契约测试（P1）：httpx TestClient 校验关键响应字段；前端 MSW 用同一份 schema 校验。

---

## 13. 安全与隐私检查

- [ ] 每个资源接口都做 `memberId` 归属校验（IDOR）。
- [ ] 管理员接口 `@PreAuthorize("hasRole('ADMIN')")`；管理员不能读成员健康数据。
- [ ] 错误响应不含堆栈/SQL/健康值。
- [ ] 文件下载审计；`Content-Disposition` 文件名安全（RFC 5987）。
- [ ] Markdown 文章服务端白名单清洗 + 前端 DOMPurify。
- [ ] 分页 `size` 上限 100；排序字段白名单。
- [ ] 上传 `multipart` 限制；临时文件清理。
- [ ] 429 响应带 `Retry-After`。
- [ ] OpenAPI/Swagger 生产关闭。
