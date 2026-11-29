"""1-line AI natural-language meal parser with comprehensive Indian & global macro fallback."""

import re
from typing import TypedDict

from app.services.ai_provider import complete_json


class ParsedMealSpec(TypedDict):
    calories: int
    protein_g: float
    carbs_g: float
    fat_g: float


# Ordered longest phrase first so specific Indian dishes match before generic base ingredients.
# Values represent one typical Indian household serving / piece: (kcal, protein_g, carbs_g, fat_g)
FOOD_LEXICON: list[tuple[str, tuple[int, float, float, float]]] = [
    ("chicken biryani", (490, 29.0, 54.0, 17.0)),
    ("mutton biryani", (540, 28.0, 52.0, 23.0)),
    ("veg biryani", (380, 9.5, 58.0, 12.0)),
    ("biryani", (450, 22.0, 55.0, 15.5)),
    ("masala dosa", (340, 7.5, 52.0, 11.5)),
    ("plain dosa", (180, 4.2, 30.0, 4.5)),
    ("rava dosa", (230, 5.0, 34.0, 8.0)),
    ("dosa", (220, 5.2, 35.0, 6.5)),
    ("paneer bhurji", (290, 19.5, 7.0, 20.5)),
    ("palak paneer", (280, 17.0, 9.0, 19.0)),
    ("paneer paratha", (310, 12.5, 34.0, 13.5)),
    ("aloo paratha", (280, 6.2, 39.0, 11.0)),
    ("paratha", (230, 5.2, 31.0, 9.5)),
    ("phulka", (85, 3.0, 17.5, 0.6)),
    ("chapati", (105, 3.4, 20.5, 1.5)),
    ("roti", (105, 3.4, 20.5, 1.5)),
    ("naan", (260, 7.5, 45.0, 5.5)),
    ("dal tadka", (215, 11.5, 28.0, 6.5)),
    ("dal makhani", (310, 12.0, 30.0, 15.5)),
    ("dal", (185, 10.5, 27.0, 3.8)),
    ("rajma", (240, 13.0, 36.0, 5.0)),
    ("chole", (265, 13.5, 37.0, 7.2)),
    ("sambar", (135, 5.8, 20.0, 3.5)),
    ("coconut chutney", (95, 1.6, 4.5, 8.2)),
    ("chutney", (65, 1.2, 5.0, 4.5)),
    ("idli", (65, 2.2, 13.5, 0.4)),
    ("medu vada", (145, 4.2, 15.0, 7.8)),
    ("vada", (145, 4.2, 15.0, 7.8)),
    ("poha", (250, 5.5, 43.0, 6.8)),
    ("upma", (240, 6.0, 38.0, 7.2)),
    ("khichdi", (270, 9.5, 44.0, 6.2)),
    ("besan chilla", (165, 8.5, 18.0, 6.2)),
    ("moong chilla", (155, 9.5, 20.0, 4.0)),
    ("tandoori chicken", (295, 38.0, 4.0, 14.0)),
    ("butter chicken", (430, 30.0, 14.0, 28.0)),
    ("chicken curry", (310, 29.0, 9.0, 17.5)),
    ("egg bhurji", (210, 14.0, 4.5, 15.0)),
    ("boiled egg", (78, 6.3, 0.6, 5.3)),
    ("omelette", (185, 13.0, 1.8, 14.0)),
    ("masala chai", (95, 3.2, 13.0, 3.4)),
    ("adrak chai", (95, 3.2, 13.0, 3.4)),
    ("chai", (90, 3.0, 12.5, 3.2)),
    ("filter coffee", (110, 3.5, 13.5, 4.2)),
    ("black coffee", (5, 0.3, 0.0, 0.0)),
    ("espresso", (5, 0.3, 0.0, 0.0)),
    ("latte", (150, 8.0, 14.0, 6.0)),
    ("coffee", (60, 2.0, 7.0, 2.2)),
    ("dahi", (98, 5.5, 7.0, 5.2)),
    ("curd", (98, 5.5, 7.0, 5.2)),
    ("raita", (85, 4.2, 6.5, 4.5)),
    ("chaas", (45, 2.2, 3.5, 2.2)),
    ("buttermilk", (45, 2.2, 3.5, 2.2)),
    ("paneer", (265, 18.0, 4.0, 20.5)),
    ("sabzi", (145, 3.5, 16.0, 7.5)),
    ("jeera rice", (235, 4.5, 45.0, 4.2)),
    ("rice", (205, 4.3, 45.0, 0.4)),
    ("peanut", (110, 4.8, 3.2, 9.5)),
    ("sprout", (120, 8.5, 19.0, 1.0)),
    ("egg", (78, 6.3, 0.6, 5.3)),
    ("sourdough", (120, 4.2, 23.0, 1.0)),
    ("toast", (95, 3.2, 17.5, 1.2)),
    ("bread", (95, 3.2, 17.5, 1.2)),
    ("butter", (72, 0.1, 0.0, 8.1)),
    ("ghee", (112, 0.0, 0.0, 12.7)),
    ("olive oil", (119, 0.0, 0.0, 13.5)),
    ("chicken", (260, 38.0, 0.0, 10.0)),
    ("salmon", (320, 34.0, 0.0, 19.0)),
    ("tofu", (160, 17.0, 4.0, 9.0)),
    ("quinoa", (220, 8.1, 39.0, 3.6)),
    ("oats", (190, 6.8, 33.0, 3.4)),
    ("yogurt", (140, 15.0, 9.0, 4.0)),
    ("whey", (125, 25.0, 3.0, 1.5)),
    ("protein shake", (160, 27.0, 6.0, 2.5)),
    ("banana", (105, 1.3, 27.0, 0.4)),
    ("apple", (95, 0.5, 25.0, 0.3)),
    ("avocado", (160, 2.0, 8.5, 14.7)),
    ("walnut", (130, 3.0, 2.8, 13.0)),
    ("almond", (140, 5.0, 5.0, 12.0)),
    ("salad", (140, 4.0, 12.0, 8.5)),
    ("milk", (125, 8.0, 12.0, 5.0)),
]

NUMBER_WORDS = {"one": 1, "two": 2, "three": 3, "four": 4, "five": 5, "half": 0.5}


async def parse_meal_description(raw_input: str) -> ParsedMealSpec:
    system_prompt = (
        "You are a nutrition estimator familiar with Indian home cooking as well as global meals. "
        "Estimate realistic total calories and macronutrients for the meal description. "
        'Return strict JSON: {"calories": int, "protein_g": float, "carbs_g": float, "fat_g": float}.'
    )
    parsed = await complete_json(system_prompt, raw_input)
    if parsed and int(parsed.get("calories", 0)) > 0:
        return {
            "calories": max(5, min(5000, int(round(float(parsed["calories"]))))),
            "protein_g": round(max(0.0, float(parsed.get("protein_g", 0.0))), 1),
            "carbs_g": round(max(0.0, float(parsed.get("carbs_g", 0.0))), 1),
            "fat_g": round(max(0.0, float(parsed.get("fat_g", 0.0))), 1),
        }

    text = raw_input.lower()
    total_kcal = 0.0
    total_p = 0.0
    total_c = 0.0
    total_f = 0.0
    matched = False

    clauses = re.split(r"[,+&\n]|(?:\band\b)|(?:\bwith\b)", text)
    for clause in clauses:
        segment = clause.strip()
        if not segment:
            continue
        qty = 1.0
        num_match = re.search(r"\b(\d+(?:\.\d+)?)\b", segment)
        if num_match:
            val = float(num_match.group(1))
            if val <= 15:
                qty = val
        else:
            for word, mult in NUMBER_WORDS.items():
                if re.search(rf"\b{word}\b", segment):
                    qty = mult
                    break

        for keyword, (kcal, p, c, f) in FOOD_LEXICON:
            if keyword in segment:
                matched = True
                total_kcal += kcal * qty
                total_p += p * qty
                total_c += c * qty
                total_f += f * qty
                break

    if not matched:
        total_kcal, total_p, total_c, total_f = 420.0, 18.0, 48.0, 14.0

    return {
        "calories": max(5, int(round(total_kcal))),
        "protein_g": round(total_p, 1),
        "carbs_g": round(total_c, 1),
        "fat_g": round(total_f, 1),
    }
