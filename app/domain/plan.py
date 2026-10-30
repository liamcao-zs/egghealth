from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class PlanProfile:
    has_hypertension: bool = False
    has_glucose: bool = False
    has_lipid: bool = False
    has_uric: bool = False
    pregnancy: bool = False
    older_adult: bool = False
    has_liver: bool = False


BASE_DIETS = [
    "早餐：燕麦粥、鸡蛋、少量坚果；午餐：杂粮饭、清蒸鱼、两份绿叶菜；晚餐：豆腐、菌菇和时蔬。",
    "早餐：全麦面包、无糖酸奶；午餐：糙米饭、鸡胸肉、西兰花；晚餐：番茄豆腐汤、青菜。",
    "早餐：小米粥、水煮蛋；午餐：荞麦面、瘦牛肉、凉拌菜；晚餐：清蒸南瓜、时蔬。",
    "早餐：玉米、豆浆、鸡蛋；午餐：杂粮饭、清蒸虾、菠菜；晚餐：冬瓜汤、豆腐。",
    "早餐：燕麦、牛奶、水果；午餐：糙米饭、清蒸鸡腿、油麦菜；晚餐：菌菇汤、青菜。",
    "早餐：全麦馒头、鸡蛋、无糖豆浆；午餐：杂粮饭、鱼肉、两份蔬菜；晚餐：番茄鸡蛋汤、时蔬。",
    "早餐：小米粥、鸡蛋、少量水果；午餐：荞麦饭、瘦肉、绿叶菜；晚餐：豆腐、海带汤。",
]

BASE_EXERCISES = [
    "快走 30 分钟，中等强度，以能说话但不能唱歌为宜。",
    "快走 25 分钟 + 下肢拉伸 5 分钟。",
    "骑行或快走 30 分钟；每坐 1 小时起身活动 3 分钟。",
    "自重力量练习 15 分钟（靠墙深蹲、抬腿），加散步 15 分钟。",
    "快走 30 分钟；运动前后各做 5 分钟热身和拉伸。",
    "游泳或快走 30 分钟，按体力调整。",
    "轻松散步 40 分钟，配合肩颈拉伸。",
]

FOCUS = {
    "hypertension": "低盐思路：少用腌制品和加工肉，烹调少放盐。",
    "glucose": "控糖思路：减少含糖饮料和精制甜点，主食分配均匀。",
    "lipid": "控脂思路：减少油炸、肥肉和奶油，增加蔬菜与全谷物。",
    "uric": "低嘌呤思路：避免动物内脏和浓肉汤，限制酒精，按需饮水。",
    "liver": "护肝思路：避免饮酒，规律作息，不自行服用保健品。",
}


def build_plan_items(profile: PlanProfile) -> list[dict]:
    focus = []
    if profile.has_hypertension:
        focus.append(FOCUS["hypertension"])
    if profile.has_glucose:
        focus.append(FOCUS["glucose"])
    if profile.has_lipid:
        focus.append(FOCUS["lipid"])
    if profile.has_uric:
        focus.append(FOCUS["uric"])
    if profile.has_liver:
        focus.append(FOCUS["liver"])
    focus_text = "".join(focus) if focus else "保持均衡饮食，注意蔬菜、全谷物和优质蛋白的搭配。"
    items = []
    for index in range(7):
        diet = f"{BASE_DIETS[index]} {focus_text}"
        if profile.pregnancy:
            diet = f"{BASE_DIETS[index]} 妊娠或哺乳期请先咨询医生或营养师，不做减重安排。"
        exercise = BASE_EXERCISES[index]
        if profile.pregnancy:
            exercise = "散步 20 分钟，避免仰卧和高强度运动；开始前请咨询医生。"
        elif profile.older_adult:
            exercise = "低强度快走 20–30 分钟，按体力调整；如有不适立即停止并咨询医生。"
        items.append(
            {
                "day_of_week": index + 1,
                "category": "DIET",
                "content": diet,
                "sort_order": 0,
            }
        )
        items.append(
            {
                "day_of_week": index + 1,
                "category": "EXERCISE",
                "content": exercise,
                "sort_order": 1,
            }
        )
    return items


def build_precautions(profile: PlanProfile) -> str:
    parts = []
    if profile.pregnancy:
        parts.append("妊娠或哺乳期请先咨询医生/营养师，不做减重或高强度运动安排。")
    if profile.older_adult:
        parts.append("运动强度以不引起不适为宜；如有慢病或行动不便，请先咨询医生。")
    parts.append("如运动中出现胸痛、呼吸困难、眩晕等不适，请停止运动并及时就医。")
    parts.append("本计划只包含饮食与运动建议，不含药物或剂量；具体复查与治疗由医生决定。")
    return " ".join(parts)
