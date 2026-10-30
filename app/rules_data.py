from __future__ import annotations

RULE_VERSION = "lite-2026.11"
RULE_SOURCE = "docs/05 示例规则；阈值需医学复核，不能替代诊断"

RULES: list[dict] = [
    {
        "code": "BP_CRITICAL_180_110",
        "name": "血压达到危急阈值",
        "priority": 10,
        "severity": "SEE_DOCTOR",
        "critical": True,
        "scope": "METRIC",
        "when": {
            "any": [
                {
                    "all": [
                        {"fact": "indicator.code", "op": "eq", "value": "SBP"},
                        {"fact": "value.number", "op": "gte", "value": 180},
                    ]
                },
                {
                    "all": [
                        {"fact": "indicator.code", "op": "eq", "value": "DBP"},
                        {"fact": "value.number", "op": "gte", "value": 110},
                    ]
                },
            ]
        },
        "explain": "收缩压或舒张压达到危急阈值（180/110 mmHg）。本次记录为 {value} {unit}，需要立即就医或急诊评估。",
        "action": "请立即就医或前往急诊；如伴胸痛、呼吸困难、意识异常，请呼叫急救。",
        "source": RULE_SOURCE,
    },
    {
        "code": "BP_REVISIT_140_90",
        "name": "血压达到复查范围",
        "priority": 130,
        "severity": "REVISIT",
        "critical": False,
        "scope": "METRIC",
        "when": {
            "any": [
                {
                    "all": [
                        {"fact": "indicator.code", "op": "eq", "value": "SBP"},
                        {"fact": "value.number", "op": "between", "low": 140, "high": 180, "highInclusive": False},
                    ]
                },
                {
                    "all": [
                        {"fact": "indicator.code", "op": "eq", "value": "DBP"},
                        {"fact": "value.number", "op": "between", "low": 90, "high": 110, "highInclusive": False},
                    ]
                },
            ]
        },
        "explain": "血压 {value} {unit}，处于高血压范围（收缩压 140–179 或舒张压 90–109 mmHg）。",
        "action": "建议 1–4 周内复查血压，携带本次报告与既往记录；如持续偏高，咨询医生。",
        "source": RULE_SOURCE,
    },
    {
        "code": "BP_ATTENTION_130_85",
        "name": "血压处于正常高值",
        "priority": 160,
        "severity": "ATTENTION",
        "critical": False,
        "scope": "METRIC",
        "when": {
            "any": [
                {
                    "all": [
                        {"fact": "indicator.code", "op": "eq", "value": "SBP"},
                        {"fact": "value.number", "op": "between", "low": 130, "high": 140, "highInclusive": False},
                    ]
                },
                {
                    "all": [
                        {"fact": "indicator.code", "op": "eq", "value": "DBP"},
                        {"fact": "value.number", "op": "between", "low": 85, "high": 90, "highInclusive": False},
                    ]
                },
            ]
        },
        "explain": "血压 {value} {unit}，处于正常高值范围；参考上限为 {upper} mmHg。",
        "action": "建议家庭血压监测，减少钠盐摄入并保持规律运动；下次体检复查。",
        "source": RULE_SOURCE,
    },
    {
        "code": "GLU_FASTING_GE_11_1",
        "name": "空腹血糖达到就医阈值",
        "priority": 20,
        "severity": "SEE_DOCTOR",
        "critical": True,
        "scope": "METRIC",
        "when": {
            "all": [
                {"fact": "indicator.code", "op": "eq", "value": "GLU_FASTING"},
                {"fact": "value.number", "op": "gte", "value": 11.1},
            ]
        },
        "explain": "空腹血糖 {value} {unit}，达到 11.1 {unit} 的危急阈值；参考上限为 {upper} {unit}。",
        "action": "请尽快就医评估；如伴明显口渴、多尿、乏力或意识异常，请立即就医。",
        "source": RULE_SOURCE,
    },
    {
        "code": "GLU_FASTING_7_11",
        "name": "空腹血糖达到复查阈值",
        "priority": 130,
        "severity": "REVISIT",
        "critical": False,
        "scope": "METRIC",
        "when": {
            "all": [
                {"fact": "indicator.code", "op": "eq", "value": "GLU_FASTING"},
                {"fact": "value.number", "op": "between", "low": 7.0, "high": 11.1, "highInclusive": False},
            ]
        },
        "explain": "空腹血糖 {value} {unit}，已达到 7.0 {unit} 的复查阈值；参考上限为 {upper} {unit}。",
        "action": "建议 1–4 周内到内分泌科复查空腹血糖，并携带本次报告与既往记录。",
        "source": RULE_SOURCE,
    },
    {
        "code": "GLU_FASTING_6_1_7",
        "name": "空腹血糖处于关注区间",
        "priority": 160,
        "severity": "ATTENTION",
        "critical": False,
        "scope": "METRIC",
        "when": {
            "all": [
                {"fact": "indicator.code", "op": "eq", "value": "GLU_FASTING"},
                {"fact": "value.number", "op": "between", "low": 6.1, "high": 7.0, "highInclusive": False},
            ]
        },
        "explain": "空腹血糖 {value} {unit}，处于 6.1–7.0 {unit} 的关注区间；参考上限为 {upper} {unit}。",
        "action": "建议 1–3 个月复查空腹血糖，并调整精制糖摄入与运动习惯。",
        "source": RULE_SOURCE,
    },
    {
        "code": "GLU_CONSECUTIVE_3",
        "name": "空腹血糖连续三次高于上限",
        "priority": 150,
        "severity": "REVISIT",
        "critical": False,
        "scope": "METRIC",
        "when": {
            "all": [
                {"fact": "indicator.code", "op": "eq", "value": "GLU_FASTING"},
                {"fact": "history.GLU_FASTING.consecutiveAbove", "op": "gte", "value": 3},
            ]
        },
        "explain": "空腹血糖本次 {value} {unit}，且已连续 3 次高于参考上限 {upper} {unit}。持续偏高比单次结果更需要复查。",
        "action": "建议 1–4 周内复查空腹血糖，并携带既往报告；是否需要进一步检查由医生判断。",
        "source": RULE_SOURCE,
    },
    {
        "code": "TG_GE_5_6",
        "name": "甘油三酯达到就医阈值",
        "priority": 30,
        "severity": "SEE_DOCTOR",
        "critical": True,
        "scope": "METRIC",
        "when": {
            "all": [
                {"fact": "indicator.code", "op": "eq", "value": "TG"},
                {"fact": "value.number", "op": "gte", "value": 5.6},
            ]
        },
        "explain": "甘油三酯 {value} {unit}，达到 5.6 {unit} 的就医阈值；参考上限为 {upper} {unit}。",
        "action": "建议尽快就医评估；避免饮酒和暴饮暴食，如出现剧烈腹痛请立即就医。",
        "source": RULE_SOURCE,
    },
    {
        "code": "TG_1_7_5_6",
        "name": "甘油三酯偏高",
        "priority": 160,
        "severity": "ATTENTION",
        "critical": False,
        "scope": "METRIC",
        "when": {
            "all": [
                {"fact": "indicator.code", "op": "eq", "value": "TG"},
                {"fact": "value.number", "op": "between", "low": 1.7, "high": 5.6, "highInclusive": False},
            ]
        },
        "explain": "甘油三酯 {value} {unit}，高于参考上限 {upper} {unit}，处于关注范围。",
        "action": "建议减少精制糖与酒精摄入、增加规律运动，并在 1–3 个月复查血脂。",
        "source": RULE_SOURCE,
    },
    {
        "code": "LDL_GE_4_9",
        "name": "LDL-C 明显升高",
        "priority": 50,
        "severity": "SEE_DOCTOR",
        "critical": False,
        "scope": "METRIC",
        "when": {
            "all": [
                {"fact": "indicator.code", "op": "eq", "value": "LDL_C"},
                {"fact": "value.number", "op": "gte", "value": 4.9},
            ]
        },
        "explain": "低密度脂蛋白胆固醇 {value} {unit}，达到 4.9 {unit} 的就医评估阈值；参考上限为 {upper} {unit}。",
        "action": "建议就医评估心血管风险；携带完整血脂与既往报告，由医生决定是否需要治疗。",
        "source": RULE_SOURCE,
    },
    {
        "code": "LDL_3_4_4_9",
        "name": "LDL-C 偏高",
        "priority": 170,
        "severity": "REVISIT",
        "critical": False,
        "scope": "METRIC",
        "when": {
            "all": [
                {"fact": "indicator.code", "op": "eq", "value": "LDL_C"},
                {"fact": "value.number", "op": "between", "low": 3.4, "high": 4.9, "highInclusive": False},
            ]
        },
        "explain": "低密度脂蛋白胆固醇 {value} {unit}，高于参考上限 {upper} {unit}，处于复查范围。",
        "action": "建议 1–3 个月复查血脂，并减少饱和脂肪摄入、增加运动。",
        "source": RULE_SOURCE,
    },
    {
        "code": "UA_MALE_GE_540",
        "name": "男性尿酸达到就医阈值",
        "priority": 60,
        "severity": "SEE_DOCTOR",
        "critical": False,
        "scope": "METRIC",
        "when": {
            "all": [
                {"fact": "member.sex", "op": "eq", "value": "MALE"},
                {"fact": "indicator.code", "op": "eq", "value": "UA"},
                {"fact": "value.number", "op": "gte", "value": 540},
            ]
        },
        "explain": "男性尿酸 {value} {unit}，达到 540 {unit} 的就医评估阈值；参考上限为 {upper} {unit}。",
        "action": "建议就医评估；减少高嘌呤食物与酒精，保证饮水，避免自行用药。",
        "source": RULE_SOURCE,
    },
    {
        "code": "UA_MALE_HIGH",
        "name": "男性尿酸偏高",
        "priority": 180,
        "severity": "ATTENTION",
        "critical": False,
        "scope": "METRIC",
        "when": {
            "all": [
                {"fact": "member.sex", "op": "eq", "value": "MALE"},
                {"fact": "indicator.code", "op": "eq", "value": "UA"},
                {"fact": "value.number", "op": "gt", "value": 420},
            ]
        },
        "explain": "男性尿酸 {value} {unit}，高于男性参考上限 {upper} {unit} 附近。",
        "action": "建议减少高嘌呤食物与酒精，增加饮水与规律运动，下次体检复查尿酸。",
        "source": RULE_SOURCE,
    },
    {
        "code": "UA_FEMALE_GE_480",
        "name": "女性尿酸达到就医阈值",
        "priority": 65,
        "severity": "SEE_DOCTOR",
        "critical": False,
        "scope": "METRIC",
        "when": {
            "all": [
                {"fact": "member.sex", "op": "eq", "value": "FEMALE"},
                {"fact": "indicator.code", "op": "eq", "value": "UA"},
                {"fact": "value.number", "op": "gte", "value": 480},
            ]
        },
        "explain": "女性尿酸 {value} {unit}，达到 480 {unit} 的就医评估阈值；参考上限为 {upper} {unit}。",
        "action": "建议就医评估；减少高嘌呤食物与酒精，保证饮水，避免自行用药。",
        "source": RULE_SOURCE,
    },
    {
        "code": "UA_FEMALE_HIGH",
        "name": "女性尿酸偏高",
        "priority": 185,
        "severity": "ATTENTION",
        "critical": False,
        "scope": "METRIC",
        "when": {
            "all": [
                {"fact": "member.sex", "op": "eq", "value": "FEMALE"},
                {"fact": "indicator.code", "op": "eq", "value": "UA"},
                {"fact": "value.number", "op": "gt", "value": 360},
            ]
        },
        "explain": "女性尿酸 {value} {unit}，高于女性参考上限 {upper} {unit} 附近。",
        "action": "建议减少高嘌呤食物与酒精，增加饮水与规律运动，下次体检复查尿酸。",
        "source": RULE_SOURCE,
    },
    {
        "code": "ALT_GT_5X",
        "name": "ALT 超过 5 倍参考上限",
        "priority": 70,
        "severity": "SEE_DOCTOR",
        "critical": False,
        "scope": "METRIC",
        "when": {
            "all": [
                {"fact": "indicator.code", "op": "eq", "value": "ALT"},
                {"fact": "ref.present", "op": "eq", "value": True},
                {"fact": "value.ratioUpper", "op": "gt", "value": 5},
            ]
        },
        "explain": "丙氨酸氨基转移酶 {value} {unit}，约为参考上限的 {ratio} 倍，超过 5 倍上限。",
        "action": "建议尽快就医评估肝功能；避免饮酒和自行服用可能影响肝脏的药物。",
        "source": RULE_SOURCE,
    },
    {
        "code": "METABOLIC_CLUSTER",
        "name": "代谢风险聚集提示",
        "priority": 200,
        "severity": "REVISIT",
        "critical": False,
        "scope": "REPORT",
        "when": {
            "all": [
                {
                    "any": [
                        {"fact": "metrics.SBP.value", "op": "gte", "value": 140},
                        {"fact": "metrics.DBP.value", "op": "gte", "value": 90},
                    ]
                },
                {"fact": "metrics.GLU_FASTING.value", "op": "gte", "value": 6.1},
                {"fact": "metrics.TG.value", "op": "gte", "value": 1.7},
            ]
        },
        "explain": "本次同时出现血压偏高、空腹血糖偏高与甘油三酯偏高，提示代谢风险聚集。",
        "action": "建议系统评估代谢风险，携带完整报告咨询医生；该提示不构成疾病诊断。",
        "source": RULE_SOURCE,
    },
    {
        "code": "DATA_QUALITY",
        "name": "数据质量待复核",
        "priority": 900,
        "severity": "UNKNOWN",
        "critical": False,
        "scope": "REPORT",
        "when": {
            "any": [
                {"fact": "data.lowConfidenceCount", "op": "gt", "value": 0},
                {"fact": "data.unitMissing", "op": "gt", "value": 0},
                {"fact": "data.rangeMissing", "op": "gt", "value": 0},
                {"fact": "data.unitUncertainCount", "op": "gt", "value": 0},
                {"fact": "data.duplicateConflicts", "op": "gt", "value": 0},
            ]
        },
        "explain": "本次有 {lowConfidenceCount} 项低置信度、{unitMissing} 项缺单位、{rangeMissing} 项缺参考区间、{duplicateConflicts} 项重复冲突。这些项目仅标记为待复核，不改变医学分级。",
        "action": "请核对原图或原始报告，必要时手工修正后再评估。",
        "source": "数据质量规则（不构成诊断）",
    },
]
