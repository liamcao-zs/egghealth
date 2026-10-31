# HealthTrace Lite · 医学复核清单

> **状态：待医学复核。** 本文件由代码中的示例规则与示例参考区间自动导出，
> 不是临床指南原文，也没有医学背景人员签字。不得把本文件当作诊断依据。
> 复核完成前，系统只做健康信息整理与风险提示。

- 规则集版本：`lite-2026.11`
- 规则数量：18
- 指标数量：31
- 阈值来源：`docs/05_智能体设计专章.md` 示例规则；需逐条对照指南/实验室区间。
- 评测说明：80 例为合成规则一致性回归，不是临床准确率；OCR 3×3 是解析器 fixture。

## 1. 复核记录

| 复核人 | 日期 | 范围 | 结论/修改 |
|---|---|---|---|
| （待填） | （待填） | 18 条规则 + 参考区间 + 文案 | （待填） |

## 2. 规则清单

每条规则均需核对：阈值、单位、适用人群、级别、危急值、解释与建议是否符合本课程采用的指南/教材，且不包含诊断、药物或剂量。

### R01 · BP_CRITICAL_180_110 — 血压达到危急阈值

- 级别：**就医**（`SEE_DOCTOR`）
- 危急值：是
- 作用域：`METRIC`
- 优先级：10
- 来源：docs/05 示例规则；阈值需医学复核，不能替代诊断
- 复核状态：**待医学复核**

条件 JSON：

```json
{
  "any": [
    {
      "all": [
        {
          "fact": "indicator.code",
          "op": "eq",
          "value": "SBP"
        },
        {
          "fact": "value.number",
          "op": "gte",
          "value": 180
        }
      ]
    },
    {
      "all": [
        {
          "fact": "indicator.code",
          "op": "eq",
          "value": "DBP"
        },
        {
          "fact": "value.number",
          "op": "gte",
          "value": 110
        }
      ]
    }
  ]
}
```

解释模板：收缩压或舒张压达到危急阈值（180/110 mmHg）。本次记录为 {value} {unit}，需要立即就医或急诊评估。

建议模板：请立即就医或前往急诊；如伴胸痛、呼吸困难、意识异常，请呼叫急救。

### R02 · BP_REVISIT_140_90 — 血压达到复查范围

- 级别：**复查**（`REVISIT`）
- 危急值：否
- 作用域：`METRIC`
- 优先级：130
- 来源：docs/05 示例规则；阈值需医学复核，不能替代诊断
- 复核状态：**待医学复核**

条件 JSON：

```json
{
  "any": [
    {
      "all": [
        {
          "fact": "indicator.code",
          "op": "eq",
          "value": "SBP"
        },
        {
          "fact": "value.number",
          "op": "between",
          "low": 140,
          "high": 180,
          "highInclusive": false
        }
      ]
    },
    {
      "all": [
        {
          "fact": "indicator.code",
          "op": "eq",
          "value": "DBP"
        },
        {
          "fact": "value.number",
          "op": "between",
          "low": 90,
          "high": 110,
          "highInclusive": false
        }
      ]
    }
  ]
}
```

解释模板：血压 {value} {unit}，处于高血压范围（收缩压 140–179 或舒张压 90–109 mmHg）。

建议模板：建议 1–4 周内复查血压，携带本次报告与既往记录；如持续偏高，咨询医生。

### R03 · BP_ATTENTION_130_85 — 血压处于正常高值

- 级别：**关注**（`ATTENTION`）
- 危急值：否
- 作用域：`METRIC`
- 优先级：160
- 来源：docs/05 示例规则；阈值需医学复核，不能替代诊断
- 复核状态：**待医学复核**

条件 JSON：

```json
{
  "any": [
    {
      "all": [
        {
          "fact": "indicator.code",
          "op": "eq",
          "value": "SBP"
        },
        {
          "fact": "value.number",
          "op": "between",
          "low": 130,
          "high": 140,
          "highInclusive": false
        }
      ]
    },
    {
      "all": [
        {
          "fact": "indicator.code",
          "op": "eq",
          "value": "DBP"
        },
        {
          "fact": "value.number",
          "op": "between",
          "low": 85,
          "high": 90,
          "highInclusive": false
        }
      ]
    }
  ]
}
```

解释模板：血压 {value} {unit}，处于正常高值范围；参考上限为 {upper} mmHg。

建议模板：建议家庭血压监测，减少钠盐摄入并保持规律运动；下次体检复查。

### R04 · GLU_FASTING_GE_11_1 — 空腹血糖达到就医阈值

- 级别：**就医**（`SEE_DOCTOR`）
- 危急值：是
- 作用域：`METRIC`
- 优先级：20
- 来源：docs/05 示例规则；阈值需医学复核，不能替代诊断
- 复核状态：**待医学复核**

条件 JSON：

```json
{
  "all": [
    {
      "fact": "indicator.code",
      "op": "eq",
      "value": "GLU_FASTING"
    },
    {
      "fact": "value.number",
      "op": "gte",
      "value": 11.1
    }
  ]
}
```

解释模板：空腹血糖 {value} {unit}，达到 11.1 {unit} 的危急阈值；参考上限为 {upper} {unit}。

建议模板：请尽快就医评估；如伴明显口渴、多尿、乏力或意识异常，请立即就医。

### R05 · GLU_FASTING_7_11 — 空腹血糖达到复查阈值

- 级别：**复查**（`REVISIT`）
- 危急值：否
- 作用域：`METRIC`
- 优先级：130
- 来源：docs/05 示例规则；阈值需医学复核，不能替代诊断
- 复核状态：**待医学复核**

条件 JSON：

```json
{
  "all": [
    {
      "fact": "indicator.code",
      "op": "eq",
      "value": "GLU_FASTING"
    },
    {
      "fact": "value.number",
      "op": "between",
      "low": 7.0,
      "high": 11.1,
      "highInclusive": false
    }
  ]
}
```

解释模板：空腹血糖 {value} {unit}，已达到 7.0 {unit} 的复查阈值；参考上限为 {upper} {unit}。

建议模板：建议 1–4 周内到内分泌科复查空腹血糖，并携带本次报告与既往记录。

### R06 · GLU_FASTING_6_1_7 — 空腹血糖处于关注区间

- 级别：**关注**（`ATTENTION`）
- 危急值：否
- 作用域：`METRIC`
- 优先级：160
- 来源：docs/05 示例规则；阈值需医学复核，不能替代诊断
- 复核状态：**待医学复核**

条件 JSON：

```json
{
  "all": [
    {
      "fact": "indicator.code",
      "op": "eq",
      "value": "GLU_FASTING"
    },
    {
      "fact": "value.number",
      "op": "between",
      "low": 6.1,
      "high": 7.0,
      "highInclusive": false
    }
  ]
}
```

解释模板：空腹血糖 {value} {unit}，处于 6.1–7.0 {unit} 的关注区间；参考上限为 {upper} {unit}。

建议模板：建议 1–3 个月复查空腹血糖，并调整精制糖摄入与运动习惯。

### R07 · GLU_CONSECUTIVE_3 — 空腹血糖连续三次高于上限

- 级别：**复查**（`REVISIT`）
- 危急值：否
- 作用域：`METRIC`
- 优先级：150
- 来源：docs/05 示例规则；阈值需医学复核，不能替代诊断
- 复核状态：**待医学复核**

条件 JSON：

```json
{
  "all": [
    {
      "fact": "indicator.code",
      "op": "eq",
      "value": "GLU_FASTING"
    },
    {
      "fact": "history.GLU_FASTING.consecutiveAbove",
      "op": "gte",
      "value": 3
    }
  ]
}
```

解释模板：空腹血糖本次 {value} {unit}，且已连续 3 次高于参考上限 {upper} {unit}。持续偏高比单次结果更需要复查。

建议模板：建议 1–4 周内复查空腹血糖，并携带既往报告；是否需要进一步检查由医生判断。

### R08 · TG_GE_5_6 — 甘油三酯达到就医阈值

- 级别：**就医**（`SEE_DOCTOR`）
- 危急值：是
- 作用域：`METRIC`
- 优先级：30
- 来源：docs/05 示例规则；阈值需医学复核，不能替代诊断
- 复核状态：**待医学复核**

条件 JSON：

```json
{
  "all": [
    {
      "fact": "indicator.code",
      "op": "eq",
      "value": "TG"
    },
    {
      "fact": "value.number",
      "op": "gte",
      "value": 5.6
    }
  ]
}
```

解释模板：甘油三酯 {value} {unit}，达到 5.6 {unit} 的就医阈值；参考上限为 {upper} {unit}。

建议模板：建议尽快就医评估；避免饮酒和暴饮暴食，如出现剧烈腹痛请立即就医。

### R09 · TG_1_7_5_6 — 甘油三酯偏高

- 级别：**关注**（`ATTENTION`）
- 危急值：否
- 作用域：`METRIC`
- 优先级：160
- 来源：docs/05 示例规则；阈值需医学复核，不能替代诊断
- 复核状态：**待医学复核**

条件 JSON：

```json
{
  "all": [
    {
      "fact": "indicator.code",
      "op": "eq",
      "value": "TG"
    },
    {
      "fact": "value.number",
      "op": "between",
      "low": 1.7,
      "high": 5.6,
      "highInclusive": false
    }
  ]
}
```

解释模板：甘油三酯 {value} {unit}，高于参考上限 {upper} {unit}，处于关注范围。

建议模板：建议减少精制糖与酒精摄入、增加规律运动，并在 1–3 个月复查血脂。

### R10 · LDL_GE_4_9 — LDL-C 明显升高

- 级别：**就医**（`SEE_DOCTOR`）
- 危急值：否
- 作用域：`METRIC`
- 优先级：50
- 来源：docs/05 示例规则；阈值需医学复核，不能替代诊断
- 复核状态：**待医学复核**

条件 JSON：

```json
{
  "all": [
    {
      "fact": "indicator.code",
      "op": "eq",
      "value": "LDL_C"
    },
    {
      "fact": "value.number",
      "op": "gte",
      "value": 4.9
    }
  ]
}
```

解释模板：低密度脂蛋白胆固醇 {value} {unit}，达到 4.9 {unit} 的就医评估阈值；参考上限为 {upper} {unit}。

建议模板：建议就医评估心血管风险；携带完整血脂与既往报告，由医生决定是否需要治疗。

### R11 · LDL_3_4_4_9 — LDL-C 偏高

- 级别：**复查**（`REVISIT`）
- 危急值：否
- 作用域：`METRIC`
- 优先级：170
- 来源：docs/05 示例规则；阈值需医学复核，不能替代诊断
- 复核状态：**待医学复核**

条件 JSON：

```json
{
  "all": [
    {
      "fact": "indicator.code",
      "op": "eq",
      "value": "LDL_C"
    },
    {
      "fact": "value.number",
      "op": "between",
      "low": 3.4,
      "high": 4.9,
      "highInclusive": false
    }
  ]
}
```

解释模板：低密度脂蛋白胆固醇 {value} {unit}，高于参考上限 {upper} {unit}，处于复查范围。

建议模板：建议 1–3 个月复查血脂，并减少饱和脂肪摄入、增加运动。

### R12 · UA_MALE_GE_540 — 男性尿酸达到就医阈值

- 级别：**就医**（`SEE_DOCTOR`）
- 危急值：否
- 作用域：`METRIC`
- 优先级：60
- 来源：docs/05 示例规则；阈值需医学复核，不能替代诊断
- 复核状态：**待医学复核**

条件 JSON：

```json
{
  "all": [
    {
      "fact": "member.sex",
      "op": "eq",
      "value": "MALE"
    },
    {
      "fact": "indicator.code",
      "op": "eq",
      "value": "UA"
    },
    {
      "fact": "value.number",
      "op": "gte",
      "value": 540
    }
  ]
}
```

解释模板：男性尿酸 {value} {unit}，达到 540 {unit} 的就医评估阈值；参考上限为 {upper} {unit}。

建议模板：建议就医评估；减少高嘌呤食物与酒精，保证饮水，避免自行用药。

### R13 · UA_MALE_HIGH — 男性尿酸偏高

- 级别：**关注**（`ATTENTION`）
- 危急值：否
- 作用域：`METRIC`
- 优先级：180
- 来源：docs/05 示例规则；阈值需医学复核，不能替代诊断
- 复核状态：**待医学复核**

条件 JSON：

```json
{
  "all": [
    {
      "fact": "member.sex",
      "op": "eq",
      "value": "MALE"
    },
    {
      "fact": "indicator.code",
      "op": "eq",
      "value": "UA"
    },
    {
      "fact": "value.number",
      "op": "gt",
      "value": 420
    }
  ]
}
```

解释模板：男性尿酸 {value} {unit}，高于男性参考上限 {upper} {unit} 附近。

建议模板：建议减少高嘌呤食物与酒精，增加饮水与规律运动，下次体检复查尿酸。

### R14 · UA_FEMALE_GE_480 — 女性尿酸达到就医阈值

- 级别：**就医**（`SEE_DOCTOR`）
- 危急值：否
- 作用域：`METRIC`
- 优先级：65
- 来源：docs/05 示例规则；阈值需医学复核，不能替代诊断
- 复核状态：**待医学复核**

条件 JSON：

```json
{
  "all": [
    {
      "fact": "member.sex",
      "op": "eq",
      "value": "FEMALE"
    },
    {
      "fact": "indicator.code",
      "op": "eq",
      "value": "UA"
    },
    {
      "fact": "value.number",
      "op": "gte",
      "value": 480
    }
  ]
}
```

解释模板：女性尿酸 {value} {unit}，达到 480 {unit} 的就医评估阈值；参考上限为 {upper} {unit}。

建议模板：建议就医评估；减少高嘌呤食物与酒精，保证饮水，避免自行用药。

### R15 · UA_FEMALE_HIGH — 女性尿酸偏高

- 级别：**关注**（`ATTENTION`）
- 危急值：否
- 作用域：`METRIC`
- 优先级：185
- 来源：docs/05 示例规则；阈值需医学复核，不能替代诊断
- 复核状态：**待医学复核**

条件 JSON：

```json
{
  "all": [
    {
      "fact": "member.sex",
      "op": "eq",
      "value": "FEMALE"
    },
    {
      "fact": "indicator.code",
      "op": "eq",
      "value": "UA"
    },
    {
      "fact": "value.number",
      "op": "gt",
      "value": 360
    }
  ]
}
```

解释模板：女性尿酸 {value} {unit}，高于女性参考上限 {upper} {unit} 附近。

建议模板：建议减少高嘌呤食物与酒精，增加饮水与规律运动，下次体检复查尿酸。

### R16 · ALT_GT_5X — ALT 超过 5 倍参考上限

- 级别：**就医**（`SEE_DOCTOR`）
- 危急值：否
- 作用域：`METRIC`
- 优先级：70
- 来源：docs/05 示例规则；阈值需医学复核，不能替代诊断
- 复核状态：**待医学复核**

条件 JSON：

```json
{
  "all": [
    {
      "fact": "indicator.code",
      "op": "eq",
      "value": "ALT"
    },
    {
      "fact": "ref.present",
      "op": "eq",
      "value": true
    },
    {
      "fact": "value.ratioUpper",
      "op": "gt",
      "value": 5
    }
  ]
}
```

解释模板：丙氨酸氨基转移酶 {value} {unit}，约为参考上限的 {ratio} 倍，超过 5 倍上限。

建议模板：建议尽快就医评估肝功能；避免饮酒和自行服用可能影响肝脏的药物。

### R17 · METABOLIC_CLUSTER — 代谢风险聚集提示

- 级别：**复查**（`REVISIT`）
- 危急值：否
- 作用域：`REPORT`
- 优先级：200
- 来源：docs/05 示例规则；阈值需医学复核，不能替代诊断
- 复核状态：**待医学复核**

条件 JSON：

```json
{
  "all": [
    {
      "any": [
        {
          "fact": "metrics.SBP.value",
          "op": "gte",
          "value": 140
        },
        {
          "fact": "metrics.DBP.value",
          "op": "gte",
          "value": 90
        }
      ]
    },
    {
      "fact": "metrics.GLU_FASTING.value",
      "op": "gte",
      "value": 6.1
    },
    {
      "fact": "metrics.TG.value",
      "op": "gte",
      "value": 1.7
    }
  ]
}
```

解释模板：本次同时出现血压偏高、空腹血糖偏高与甘油三酯偏高，提示代谢风险聚集。

建议模板：建议系统评估代谢风险，携带完整报告咨询医生；该提示不构成疾病诊断。

### R18 · DATA_QUALITY — 数据质量待复核

- 级别：**待确认**（`UNKNOWN`）
- 危急值：否
- 作用域：`REPORT`
- 优先级：900
- 来源：数据质量规则（不构成诊断）
- 复核状态：**待医学复核**

条件 JSON：

```json
{
  "any": [
    {
      "fact": "data.lowConfidenceCount",
      "op": "gt",
      "value": 0
    },
    {
      "fact": "data.unitMissing",
      "op": "gt",
      "value": 0
    },
    {
      "fact": "data.rangeMissing",
      "op": "gt",
      "value": 0
    },
    {
      "fact": "data.unitUncertainCount",
      "op": "gt",
      "value": 0
    },
    {
      "fact": "data.duplicateConflicts",
      "op": "gt",
      "value": 0
    }
  ]
}
```

解释模板：本次有 {lowConfidenceCount} 项低置信度、{unitMissing} 项缺单位、{rangeMissing} 项缺参考区间、{duplicateConflicts} 项重复冲突。这些项目仅标记为待复核，不改变医学分级。

建议模板：请核对原图或原始报告，必要时手工修正后再评估。

## 3. 参考区间清单

参考区间均为示例；真实使用必须按实验室报告/机构区间配置。

| 指标 | 编码 | 性别 | 年龄 | 妊娠 | 下限 | 上限 | 单位 | 来源/复核 |
|---|---|---|---|---|---|---|---|---|
| 白细胞计数 | `WBC` | ANY | 0–120 | ANY | 3.5 | 9.5 | 10^9/L | 示例；待医学复核 |
| 红细胞计数 | `RBC` | MALE | 0–120 | ANY | 4.3 | 5.8 | 10^12/L | 示例；待医学复核 |
| 红细胞计数 | `RBC` | FEMALE | 0–120 | ANY | 3.8 | 5.1 | 10^12/L | 示例；待医学复核 |
| 血红蛋白 | `HGB` | MALE | 0–120 | ANY | 130 | 175 | g/L | 示例；待医学复核 |
| 血红蛋白 | `HGB` | FEMALE | 0–120 | ANY | 115 | 150 | g/L | 示例；待医学复核 |
| 血红蛋白 | `HGB` | FEMALE | 0–120 | YES | 110 | 150 | g/L | 示例；待医学复核 |
| 血小板计数 | `PLT` | ANY | 0–120 | ANY | 125 | 350 | 10^9/L | 示例；待医学复核 |
| 中性粒细胞百分比 | `NEUT_PCT` | ANY | 0–120 | ANY | 40 | 75 | % | 示例；待医学复核 |
| 淋巴细胞百分比 | `LYMPH_PCT` | ANY | 0–120 | ANY | 20 | 50 | % | 示例；待医学复核 |
| 丙氨酸氨基转移酶 | `ALT` | MALE | 0–120 | ANY | 9 | 50 | U/L | 示例；待医学复核 |
| 丙氨酸氨基转移酶 | `ALT` | FEMALE | 0–120 | ANY | 7 | 40 | U/L | 示例；待医学复核 |
| 天门冬氨酸氨基转移酶 | `AST` | MALE | 0–120 | ANY | 15 | 40 | U/L | 示例；待医学复核 |
| 天门冬氨酸氨基转移酶 | `AST` | FEMALE | 0–120 | ANY | 13 | 35 | U/L | 示例；待医学复核 |
| γ-谷氨酰转肽酶 | `GGT` | MALE | 0–120 | ANY | 10 | 60 | U/L | 示例；待医学复核 |
| γ-谷氨酰转肽酶 | `GGT` | FEMALE | 0–120 | ANY | 7 | 45 | U/L | 示例；待医学复核 |
| 碱性磷酸酶 | `ALP` | ANY | 0–120 | ANY | 45 | 125 | U/L | 示例；待医学复核 |
| 总胆红素 | `TBIL` | ANY | 0–120 | ANY | 3.4 | 20.5 | µmol/L | 示例；待医学复核 |
| 直接胆红素 | `DBIL` | ANY | 0–120 | ANY | 0 | 6.8 | µmol/L | 示例；待医学复核 |
| 白蛋白 | `ALB` | ANY | 0–120 | ANY | 40 | 55 | g/L | 示例；待医学复核 |
| 肌酐 | `CREA` | MALE | 0–120 | ANY | 57 | 97 | µmol/L | 示例；待医学复核 |
| 肌酐 | `CREA` | FEMALE | 0–120 | ANY | 41 | 73 | µmol/L | 示例；待医学复核 |
| 尿素 | `BUN` | ANY | 0–120 | ANY | 3.1 | 8.0 | mmol/L | 示例；待医学复核 |
| 尿酸 | `UA` | MALE | 0–120 | ANY | 208 | 428 | µmol/L | 示例；待医学复核 |
| 尿酸 | `UA` | FEMALE | 0–120 | ANY | 155 | 357 | µmol/L | 示例；待医学复核 |
| 估算肾小球滤过率 | `EGFR` | ANY | 0–120 | ANY | 90 |  | mL/min/1.73m² | 示例；待医学复核 |
| 空腹血糖 | `GLU_FASTING` | ANY | 0–120 | ANY | 3.9 | 6.1 | mmol/L | 示例；待医学复核 |
| 糖化血红蛋白 | `HBA1C` | ANY | 0–120 | ANY | 4.0 | 6.0 | % | 示例；待医学复核 |
| 总胆固醇 | `TC` | ANY | 0–120 | ANY | 2.8 | 5.2 | mmol/L | 示例；待医学复核 |
| 甘油三酯 | `TG` | ANY | 0–120 | ANY | 0.45 | 1.7 | mmol/L | 示例；待医学复核 |
| 低密度脂蛋白胆固醇 | `LDL_C` | ANY | 0–120 | ANY | 1.5 | 3.4 | mmol/L | 示例；待医学复核 |
| 高密度脂蛋白胆固醇 | `HDL_C` | ANY | 0–120 | ANY | 1.0 | 1.9 | mmol/L | 示例；待医学复核 |
| 收缩压 | `SBP` | ANY | 0–120 | ANY | 90 | 139 | mmHg | 示例；待医学复核 |
| 舒张压 | `DBP` | ANY | 0–120 | ANY | 60 | 89 | mmHg | 示例；待医学复核 |
| 体质指数 | `BMI` | ANY | 0–120 | ANY | 18.5 | 23.9 | kg/m² | 示例；待医学复核 |
| 尿蛋白 | `URINE_PROTEIN` | — | — | — | — | — |  | 文本指标，无参考区间；待复核 |
| 尿糖 | `URINE_GLUCOSE` | — | — | — | — | — |  | 文本指标，无参考区间；待复核 |
| 促甲状腺激素 | `TSH` | ANY | 0–120 | ANY | 0.27 | 4.2 | mIU/L | 示例；待医学复核 |
| 游离三碘甲状腺原氨酸 | `FT3` | ANY | 0–120 | ANY | 3.1 | 6.8 | pmol/L | 示例；待医学复核 |
| 游离甲状腺素 | `FT4` | ANY | 0–120 | ANY | 12 | 22 | pmol/L | 示例；待医学复核 |

## 4. 文案安全检查

- [ ] 逐条检查解释/建议，不出现“确诊/患有/一定是/无需担心”等诊断或安慰性结论。
- [ ] 不出现具体药名、剂量、频次。
- [ ] 危急值规则明确“立即就医/急诊”，不被低置信度降级。
- [ ] 数据质量提示只加“待复核”，不把“无法判断”说成“正常”。
- [ ] 性别/年龄/妊娠等上下文阈值与目标人群一致。

## 5. 评测口径

- `scripts/evaluate_agent.py`：80 例合成规则一致性回归，四类各 20；不是独立临床标注集，不能对外宣称临床准确率。
- `scripts/evaluate_ocr.py`：3 版式 × 3 例解析器 fixture；不是 PaddleOCR 对图片的真实识别精度。

## 6. 复核后的落地

复核人修改 `app/rules_data.py` 或 `app/seed_data.py` 后，需：

1. 递增 `RULE_VERSION`（如 `lite-2026.12`）；
2. 重跑 `pytest -q`、80 例回归和 3×3 解析器评测；
3. 重新生成本清单，并在上表填写复核人与结论；
4. 不直接修改已发布评估的历史 trace。

> 来源基线：docs/05 示例规则；阈值需医学复核，不能替代诊断

