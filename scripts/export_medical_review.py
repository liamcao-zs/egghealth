"""Export the rule and reference-range review sheet. It is NOT a medical sign-off."""

from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from app.rules_data import RULES, RULE_SOURCE, RULE_VERSION
from app.seed_data import INDICATORS


def main() -> None:
    lines = [
        "# HealthTrace Lite · 医学复核清单",
        "",
        "> **状态：待医学复核。** 本文件由代码中的示例规则与示例参考区间自动导出，",
        "> 不是临床指南原文，也没有医学背景人员签字。不得把本文件当作诊断依据。",
        "> 复核完成前，系统只做健康信息整理与风险提示。",
        "",
        f"- 规则集版本：`{RULE_VERSION}`",
        f"- 规则数量：{len(RULES)}",
        f"- 指标数量：{len(INDICATORS)}",
        "- 阈值来源：`docs/05_智能体设计专章.md` 示例规则；需逐条对照指南/实验室区间。",
        "- 评测说明：80 例为合成规则一致性回归，不是临床准确率；OCR 3×3 是解析器 fixture。",
        "",
        "## 1. 复核记录",
        "",
        "| 复核人 | 日期 | 范围 | 结论/修改 |",
        "|---|---|---|---|",
        "| （待填） | （待填） | 18 条规则 + 参考区间 + 文案 | （待填） |",
        "",
        "## 2. 规则清单",
        "",
        "每条规则均需核对：阈值、单位、适用人群、级别、危急值、解释与建议是否符合本课程采用的指南/教材，且不包含诊断、药物或剂量。",
        "",
    ]
    severity_label = {
        "ATTENTION": "关注",
        "REVISIT": "复查",
        "SEE_DOCTOR": "就医",
        "UNKNOWN": "待确认",
    }
    for index, rule in enumerate(RULES, start=1):
        lines.extend(
            [
                f"### R{index:02d} · {rule['code']} — {rule['name']}",
                "",
                f"- 级别：**{severity_label.get(rule['severity'], rule['severity'])}**（`{rule['severity']}`）",
                f"- 危急值：{'是' if rule['critical'] else '否'}",
                f"- 作用域：`{rule.get('scope', 'METRIC')}`",
                f"- 优先级：{rule['priority']}",
                f"- 来源：{rule['source']}",
                "- 复核状态：**待医学复核**",
                "",
                "条件 JSON：",
                "",
                "```json",
                json.dumps(rule["when"], ensure_ascii=False, indent=2),
                "```",
                "",
                f"解释模板：{rule['explain']}",
                "",
                f"建议模板：{rule['action']}",
                "",
            ]
        )

    lines.extend(
        [
            "## 3. 参考区间清单",
            "",
            "参考区间均为示例；真实使用必须按实验室报告/机构区间配置。",
            "",
            "| 指标 | 编码 | 性别 | 年龄 | 妊娠 | 下限 | 上限 | 单位 | 来源/复核 |",
            "|---|---|---|---|---|---|---|---|---|",
        ]
    )
    for item in INDICATORS:
        ranges = item.get("ranges", [])
        if not ranges:
            lines.append(
                f"| {item['name']} | `{item['code']}` | — | — | — | — | — | {item.get('unit', '')} | 文本指标，无参考区间；待复核 |"
            )
            continue
        for sex, lower, upper, pregnancy in ranges:
            lines.append(
                f"| {item['name']} | `{item['code']}` | {sex} | 0–120 | {pregnancy} | "
                f"{'' if lower is None else lower} | {'' if upper is None else upper} | "
                f"{item.get('unit', '')} | 示例；待医学复核 |"
            )

    lines.extend(
        [
            "",
            "## 4. 文案安全检查",
            "",
            "- [ ] 逐条检查解释/建议，不出现“确诊/患有/一定是/无需担心”等诊断或安慰性结论。",
            "- [ ] 不出现具体药名、剂量、频次。",
            "- [ ] 危急值规则明确“立即就医/急诊”，不被低置信度降级。",
            "- [ ] 数据质量提示只加“待复核”，不把“无法判断”说成“正常”。",
            "- [ ] 性别/年龄/妊娠等上下文阈值与目标人群一致。",
            "",
            "## 5. 评测口径",
            "",
            "- `scripts/evaluate_agent.py`：80 例合成规则一致性回归，四类各 20；不是独立临床标注集，不能对外宣称临床准确率。",
            "- `scripts/evaluate_ocr.py`：3 版式 × 3 例解析器 fixture；不是 PaddleOCR 对图片的真实识别精度。",
            "",
            "## 6. 复核后的落地",
            "",
            "复核人修改 `app/rules_data.py` 或 `app/seed_data.py` 后，需：",
            "",
            "1. 递增 `RULE_VERSION`（如 `lite-2026.12`）；",
            "2. 重跑 `pytest -q`、80 例回归和 3×3 解析器评测；",
            "3. 重新生成本清单，并在上表填写复核人与结论；",
            "4. 不直接修改已发布评估的历史 trace。",
            "",
            f"> 来源基线：{RULE_SOURCE}",
            "",
        ]
    )
    target = ROOT / "MEDICAL_REVIEW.md"
    target.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"wrote {target}")


if __name__ == "__main__":
    main()
