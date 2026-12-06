#!/usr/bin/env python3
"""Prepare reproducible analysis outputs for the Titanic visualization."""

from __future__ import annotations

import argparse
import csv
import json
import math
from collections import Counter, OrderedDict, defaultdict
from pathlib import Path


RAW_TO_CLEAN = OrderedDict(
    [
        ("PassengerId", "PassengerId"),
        ("Name", "Name"),
        ("Survived", "Survived"),
        ("Pclass", "Pclass"),
        ("Sex", "Sex"),
        ("Age", "Age"),
        ("Fare", "Fare"),
        ("Embarked", "Embarked"),
        ("FamilySize", "FamilySize"),
        ("IsAlone", "IsAlone"),
        ("ShipDeck", "ShipDeck"),
        ("ShipSection", "ShipSection"),
        ("CabinType", "CabinType"),
        ("LifeboatAssigned", "LifeboatAssigned"),
        ("DistanceToLifeboat", "DistanceToLifeboat"),
        ("EmergencyPriority", "EmergencyPriority"),
        ("MobilityStatus", "MobilityStatus"),
        ("EmergencyAlarmHeard", "EmergencyAlarmHeard"),
        ("LifeJacketAvailable", "LifeJacketAvailable"),
        ("EvacuationCompleted", "EvacuationCompleted"),
        ("RescueTime", "RescueTime"),
        ("SurvivalProbabilityScore", "SurvivalProbabilityScore"),
        ("SocialClass", "SocialClass"),
        ("WealthCategory", "WealthCategory"),
        ("Nationality", "Nationality"),
        ("CountryOfOrigin", "CountryOfOrigin"),
        ("TravelPurpose", "TravelPurpose"),
        ("BookingChannel", "BookingChannel"),
        ("EmergencyResponseBehavior", "EmergencyResponseBehavior"),
        ("StressResponse", "StressResponse"),
        ("DecisionTimeSeconds", "DecisionTimeSeconds"),
        ("FamilyRelationship", "FamilyRelationship"),
    ]
)

CLEAN_FIELDS = list(RAW_TO_CLEAN.values()) + ["AgeBand", "FareBand"]
NUMERIC_FIELDS = {
    "Survived",
    "Pclass",
    "Age",
    "Fare",
    "FamilySize",
    "DistanceToLifeboat",
    "RescueTime",
    "SurvivalProbabilityScore",
    "DecisionTimeSeconds",
}
BOOLEAN_FIELDS = {
    "IsAlone",
    "LifeboatAssigned",
    "EmergencyAlarmHeard",
    "LifeJacketAvailable",
    "EvacuationCompleted",
}
MISSING_TOKENS = {"", "nan", "NaN", "NULL", "null", "None"}

DASHBOARD_FIELDS = [
    "Survived",
    "Pclass",
    "Sex",
    "Age",
    "AgeBand",
    "Fare",
    "FareBand",
    "Embarked",
    "FamilySize",
    "IsAlone",
    "ShipDeck",
    "ShipSection",
    "CabinType",
    "LifeboatAssigned",
    "DistanceToLifeboat",
    "EmergencyPriority",
    "MobilityStatus",
    "EmergencyAlarmHeard",
    "LifeJacketAvailable",
    "EvacuationCompleted",
    "RescueTime",
    "SurvivalProbabilityScore",
    "SocialClass",
    "WealthCategory",
    "Nationality",
    "CountryOfOrigin",
    "TravelPurpose",
    "BookingChannel",
    "EmergencyResponseBehavior",
    "StressResponse",
    "DecisionTimeSeconds",
    "FamilyRelationship",
]

LEAKAGE_FIELDS = [
    "LifeboatAssigned",
    "EvacuationCompleted",
    "RescueTime",
    "SurvivalProbabilityScore",
]

CONTEXTUAL_FIELDS = [
    "EmergencyPriority",
    "MobilityStatus",
    "EmergencyAlarmHeard",
    "LifeJacketAvailable",
    "DecisionTimeSeconds",
]

LEAKAGE_RISK_LEVELS = {
    "LifeboatAssigned": "high",
    "EvacuationCompleted": "high",
    "RescueTime": "high",
    "SurvivalProbabilityScore": "high",
    "EmergencyPriority": "contextual",
    "MobilityStatus": "contextual",
    "EmergencyAlarmHeard": "contextual",
    "LifeJacketAvailable": "contextual",
    "DecisionTimeSeconds": "contextual",
}

GROUP_FIELDS = [
    "Sex",
    "Pclass",
    "AgeBand",
    "Embarked",
    "FamilySize",
    "IsAlone",
    "ShipDeck",
    "CabinType",
    "EmergencyPriority",
    "MobilityStatus",
    "SocialClass",
    "WealthCategory",
    "EmergencyResponseBehavior",
    "LifeboatAssigned",
    "EmergencyAlarmHeard",
    "LifeJacketAvailable",
    "EvacuationCompleted",
]

FIELD_ROLES = {
    "PassengerId": ("identifier", "去重与追踪", "不可视作解释变量"),
    "Name": ("identifier", "个案检索", "公开图表中建议隐藏完整姓名"),
    "Survived": ("outcome", "生还率分母/分子", "目标变量"),
    "Pclass": ("dimension", "舱等对比、分层小多图", "与票价为强相关因素"),
    "Sex": ("dimension", "性别与阶层交叉分析", "需结合舱等观察"),
    "Age": ("metric", "年龄分布、年龄组生还率", "存在缺失，需单独显示未知组"),
    "AgeBand": ("derived_dimension", "年龄段小多图", "按 13/20/60 岁切分"),
    "Fare": ("metric", "票价分布与散点图", "偏态明显，建议对数刻度"),
    "FareBand": ("derived_dimension", "票价分层条形图", "基于固定区间"),
    "Embarked": ("dimension", "港口与航程节点", "港口差异较弱，避免单独因果解释"),
    "FamilySize": ("metric", "家庭规模与生还率折线", "与 IsAlone 同源"),
    "IsAlone": ("derived_dimension", "独行/同行对比", "可由 FamilySize 推导"),
    "ShipDeck": ("dimension", "船体甲板剖面", "适合做空间可视化"),
    "ShipSection": ("dimension", "船体前后区域过滤", "粒度较粗"),
    "CabinType": ("dimension", "舱型生还率对比", "未知舱型需明确标识"),
    "LifeboatAssigned": ("result_leakage", "救生艇分配与生还标签", "与结果高度关联，不作因果解释"),
    "DistanceToLifeboat": ("metric", "距离救生艇与生还关系", "很可能含生成过程偏差"),
    "EmergencyPriority": ("dimension", "应急优先级分组", "组间生还率差异较小"),
    "MobilityStatus": ("dimension", "行动能力分组", "适合辅助说明而非主结论"),
    "EmergencyAlarmHeard": ("event", "警报响应条件", "合成字段，解释力有限"),
    "LifeJacketAvailable": ("event", "救生衣条件", "合成字段，解释力有限"),
    "EvacuationCompleted": ("result_leakage", "撤离完成与生还标签", "与结果几乎等价"),
    "RescueTime": ("result_leakage", "救援时间分布", "仅生还者存在，需避免默认 0"),
    "SurvivalProbabilityScore": ("result_leakage", "模型分数与结果对照", "不可作为先验解释因素"),
    "SocialClass": ("dimension", "社会阶层分组", "与舱等高度重合"),
    "WealthCategory": ("dimension", "财富类别", "与票价、舱等高度重合"),
    "Nationality": ("dimension", "国际乘客分布", "建议聚合到前 N 类"),
    "CountryOfOrigin": ("dimension", "地理来源", "建议聚合到前 N 类"),
    "TravelPurpose": ("dimension", "旅行目的分布", "适合小图或筛选器"),
    "BookingChannel": ("dimension", "订票渠道", "解释力弱，可作为补充"),
    "EmergencyResponseBehavior": ("dimension", "应急行为分组", "合成标签，谨慎解读"),
    "StressResponse": ("dimension", "压力反应分组", "合成标签，谨慎解读"),
    "DecisionTimeSeconds": ("metric", "决策时长分布", "缺少外部效度"),
    "FamilyRelationship": ("dimension", "家庭关系角色", "类别较多，建议聚焦主要角色"),
}

EMBARKED_LABELS = {
    "S": "Southampton",
    "C": "Cherbourg",
    "Q": "Queenstown",
    "Southampton": "Southampton",
    "Cherbourg": "Cherbourg",
    "Queenstown": "Queenstown",
}

SEX_LABELS = {"male": "Male", "female": "Female", "M": "Male", "F": "Female"}


def parse_args() -> argparse.Namespace:
    default_input = (
        Path(__file__).resolve().parents[1]
        / "data"
        / "raw"
        / "titanic_large_dataset(1).csv"
    )
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", type=Path, default=default_input)
    parser.add_argument("--output-dir", type=Path, required=True)
    return parser.parse_args()


def is_missing(value: str | None) -> bool:
    return value is None or value.strip() in MISSING_TOKENS


def number(value: str | None) -> float | None:
    if is_missing(value):
        return None
    try:
        parsed = float(value)
    except ValueError:
        return None
    return parsed if math.isfinite(parsed) else None


def integer(value: str | None) -> int | None:
    parsed = number(value)
    return int(round(parsed)) if parsed is not None else None


def boolean(value: str | None) -> int | None:
    if is_missing(value):
        return None
    normalized = value.strip().lower()
    if normalized in {"true", "1", "yes", "y"}:
        return 1
    if normalized in {"false", "0", "no", "n"}:
        return 0
    return None


def age_band(age: float | None) -> str:
    if age is None:
        return "Unknown"
    if age < 13:
        return "Child"
    if age < 20:
        return "Teen"
    if age < 60:
        return "Adult"
    return "Senior"


def fare_band(fare: float | None) -> str:
    if fare is None:
        return "Unknown"
    if fare < 10:
        return "0-9"
    if fare < 30:
        return "10-29"
    if fare < 80:
        return "30-79"
    if fare < 200:
        return "80-199"
    return "200+"


def normalized_text(value: str | None, fallback: str = "Unknown") -> str:
    return fallback if is_missing(value) else value.strip()


def normalize_row(raw: dict[str, str]) -> dict[str, object]:
    row: dict[str, object] = {}
    row["PassengerId"] = integer(raw.get("PassengerId"))
    row["Name"] = normalized_text(raw.get("Name"), "")
    row["Survived"] = integer(raw.get("Survived"))
    row["Pclass"] = integer(raw.get("Pclass"))

    sex = normalized_text(raw.get("Sex"), "Unknown").lower()
    row["Sex"] = SEX_LABELS.get(sex, sex.capitalize())

    age = number(raw.get("Age"))
    row["Age"] = round(age, 2) if age is not None else None
    row["AgeBand"] = age_band(age)

    fare = number(raw.get("Fare"))
    row["Fare"] = round(fare, 2) if fare is not None else None
    row["FareBand"] = fare_band(fare)

    embark_code = normalized_text(raw.get("Embarked")).strip()
    row["Embarked"] = EMBARKED_LABELS.get(embark_code, embark_code)

    family_size = integer(raw.get("FamilySize"))
    row["FamilySize"] = family_size
    row["IsAlone"] = boolean(raw.get("IsAlone"))
    row["ShipDeck"] = normalized_text(raw.get("ShipDeck"))
    row["ShipSection"] = normalized_text(raw.get("ShipSection"))
    row["CabinType"] = normalized_text(raw.get("CabinType"))
    row["LifeboatAssigned"] = boolean(raw.get("LifeboatAssigned"))

    distance = number(raw.get("DistanceToLifeboat"))
    row["DistanceToLifeboat"] = round(distance, 2) if distance is not None else None

    row["EmergencyPriority"] = normalized_text(raw.get("EmergencyPriority"))
    row["MobilityStatus"] = normalized_text(raw.get("MobilityStatus"))
    row["EmergencyAlarmHeard"] = boolean(raw.get("EmergencyAlarmHeard"))
    row["LifeJacketAvailable"] = boolean(raw.get("LifeJacketAvailable"))
    row["EvacuationCompleted"] = boolean(raw.get("EvacuationCompleted"))

    rescue_time = number(raw.get("RescueTime"))
    row["RescueTime"] = round(rescue_time, 2) if rescue_time is not None else None

    score = number(raw.get("SurvivalProbabilityScore"))
    row["SurvivalProbabilityScore"] = round(score, 4) if score is not None else None

    row["SocialClass"] = normalized_text(raw.get("SocialClass"))
    row["WealthCategory"] = normalized_text(raw.get("WealthCategory"))
    row["Nationality"] = normalized_text(raw.get("Nationality"))
    row["CountryOfOrigin"] = normalized_text(raw.get("CountryOfOrigin"))
    row["TravelPurpose"] = normalized_text(raw.get("TravelPurpose"))
    row["BookingChannel"] = normalized_text(raw.get("BookingChannel"))
    row["EmergencyResponseBehavior"] = normalized_text(
        raw.get("EmergencyResponseBehavior")
    )
    row["StressResponse"] = normalized_text(raw.get("StressResponse"))

    decision_time = number(raw.get("DecisionTimeSeconds"))
    row["DecisionTimeSeconds"] = (
        round(decision_time, 2) if decision_time is not None else None
    )
    row["FamilyRelationship"] = normalized_text(raw.get("FamilyRelationship"))
    return row


def csv_value(value: object) -> object:
    return "" if value is None else value


def write_clean_csv(rows: list[dict[str, object]], path: Path) -> None:
    with path.open("w", newline="", encoding="utf-8-sig") as handle:
        writer = csv.DictWriter(handle, fieldnames=CLEAN_FIELDS, extrasaction="ignore")
        writer.writeheader()
        for row in rows:
            writer.writerow({field: csv_value(row.get(field)) for field in CLEAN_FIELDS})


def percentile(sorted_values: list[float], fraction: float) -> float | None:
    if not sorted_values:
        return None
    position = (len(sorted_values) - 1) * fraction
    lower = math.floor(position)
    upper = math.ceil(position)
    if lower == upper:
        return sorted_values[lower]
    weight = position - lower
    return sorted_values[lower] * (1 - weight) + sorted_values[upper] * weight


def numeric_profile(rows: list[dict[str, object]], field: str) -> dict[str, object]:
    values = [
        float(row[field])
        for row in rows
        if row.get(field) is not None and math.isfinite(float(row[field]))
    ]
    values.sort()
    if not values:
        return {"count": 0}
    mean_value = sum(values) / len(values)
    variance = sum((value - mean_value) ** 2 for value in values) / len(values)
    return {
        "count": len(values),
        "missing": len(rows) - len(values),
        "min": round(values[0], 4),
        "p25": round(percentile(values, 0.25), 4),
        "median": round(percentile(values, 0.5), 4),
        "p75": round(percentile(values, 0.75), 4),
        "max": round(values[-1], 4),
        "mean": round(mean_value, 4),
        "std": round(math.sqrt(variance), 4),
    }


def group_summary(
    rows: list[dict[str, object]], field: str, overall_rate: float
) -> list[dict[str, object]]:
    groups: dict[str, list[dict[str, object]]] = defaultdict(list)
    for row in rows:
        values = row.get(field)
        if values is None:
            values = "Unknown"
        groups[str(values)].append(row)

    results = []
    for value, group_rows in groups.items():
        survived = sum(int(row["Survived"] or 0) for row in group_rows)
        rate = survived / len(group_rows) * 100 if group_rows else 0
        results.append(
            {
                "field": field,
                "value": value,
                "count": len(group_rows),
                "share_pct": round(len(group_rows) / len(rows) * 100, 4),
                "survived": survived,
                "survival_rate_pct": round(rate, 4),
                "lift_vs_overall_pp": round(rate - overall_rate, 4),
            }
        )
    results.sort(key=lambda item: (-item["survival_rate_pct"], item["value"]))
    return results


def write_group_csv(summaries: list[dict[str, object]], path: Path) -> None:
    fieldnames = [
        "field",
        "value",
        "count",
        "share_pct",
        "survived",
        "survival_rate_pct",
        "lift_vs_overall_pp",
    ]
    with path.open("w", newline="", encoding="utf-8-sig") as handle:
        writer = csv.DictWriter(handle, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(summaries)


def write_field_catalog(path: Path) -> None:
    fieldnames = ["field", "role", "visualization_use", "caveat", "missing_allowed"]
    raw_missing = {
        "Age": "Yes",
        "CabinType": "Yes",
        "DistanceToLifeboat": "Yes",
        "RescueTime": "Yes",
        "Nationality": "Yes",
        "CountryOfOrigin": "Yes",
        "TravelPurpose": "Yes",
        "EmergencyPriority": "No",
        "EmergencyResponseBehavior": "No",
        "StressResponse": "No",
    }
    rows = []
    for field in CLEAN_FIELDS:
        if field == "AgeBand":
            role, use, caveat = (
                "derived_dimension",
                "年龄段图表与筛选",
                "由 Age 派生",
            )
        elif field == "FareBand":
            role, use, caveat = (
                "derived_dimension",
                "票价分层图表",
                "由 Fare 派生",
            )
        else:
            role, use, caveat = FIELD_ROLES.get(
                field,
                ("dimension", "辅助分析", "需结合业务含义解读"),
            )
        rows.append(
            {
                "field": field,
                "role": role,
                "visualization_use": use,
                "caveat": caveat,
                "missing_allowed": raw_missing.get(field, "No"),
            }
        )
    with path.open("w", newline="", encoding="utf-8-sig") as handle:
        writer = csv.DictWriter(handle, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(rows)


def encode_categories(
    rows: list[dict[str, object]], fields: list[str]
) -> tuple[list[list[object]], dict[str, list[str]]]:
    preferred_order = {
        "Sex": ["Female", "Male"],
        "AgeBand": ["Child", "Teen", "Adult", "Senior", "Unknown"],
        "FareBand": ["0-9", "10-29", "30-79", "80-199", "200+", "Unknown"],
        "Embarked": ["Southampton", "Cherbourg", "Queenstown"],
        "ShipDeck": ["A", "B", "C", "D", "E", "F", "G", "Unknown"],
        "ShipSection": ["Forward", "Midship", "Aft", "Unknown"],
        "CabinType": [
            "Suite",
            "Balcony",
            "Oceanview",
            "Interior",
            "Shared",
            "Unknown",
        ],
        "EmergencyPriority": ["Low", "Medium", "High", "Critical"],
        "MobilityStatus": ["Mobile", "Assisted", "Wheelchair"],
        "SocialClass": ["Upper", "Middle", "Working"],
        "WealthCategory": [
            "Wealthy",
            "Upper Middle",
            "Middle Class",
            "Working Class",
            "Poor",
        ],
        "EmergencyResponseBehavior": [
            "Calm",
            "Helpful",
            "Self-Preserving",
            "Panicked",
            "Confused",
            "Frozen",
        ],
        "StressResponse": ["Calm", "Anxious", "Panicked", "Frozen"],
    }
    dictionaries: dict[str, list[str]] = {}
    indexes: dict[str, dict[str, int]] = {}
    for field in fields:
        dictionaries[field] = list(preferred_order.get(field, []))
        indexes[field] = {
            value: index for index, value in enumerate(dictionaries[field])
        }

    encoded_rows: list[list[object]] = []
    for row in rows:
        encoded: list[object] = []
        for field in fields:
            value = row.get(field)
            if field in NUMERIC_FIELDS:
                if value is None:
                    encoded.append(-1)
                elif field == "Pclass":
                    encoded.append(int(value))
                else:
                    encoded.append(round(float(value), 4))
                continue

            if field in BOOLEAN_FIELDS:
                encoded.append(-1 if value is None else int(value))
                continue

            text = "Unknown" if value is None else str(value)
            if text not in indexes[field]:
                indexes[field][text] = len(dictionaries[field])
                dictionaries[field].append(text)
            encoded.append(indexes[field][text])
        encoded_rows.append(encoded)
    return encoded_rows, dictionaries


def rounded(value: float | None, digits: int = 4) -> float | None:
    return round(value, digits) if value is not None else None


def group_evidence(rows: list[dict[str, object]], field: str) -> list[dict[str, object]]:
    groups: dict[str, list[dict[str, object]]] = defaultdict(list)
    for row in rows:
        value = row.get(field)
        label = "<missing>" if value is None else str(value)
        groups[label].append(row)

    evidence = []
    for label, group_rows in sorted(groups.items()):
        survived = sum(int(row["Survived"] or 0) for row in group_rows)
        evidence.append(
            {
                "value": label,
                "count": len(group_rows),
                "survived": survived,
                "survival_rate_pct": round(survived / len(group_rows) * 100, 4),
            }
        )
    return evidence


def numeric_evidence(rows: list[dict[str, object]], field: str) -> dict[str, object]:
    values_by_outcome: dict[int, list[float]] = {0: [], 1: []}
    missing_count = 0
    pairs: list[tuple[float, int]] = []
    for row in rows:
        value = row.get(field)
        outcome = int(row["Survived"] or 0)
        if value is None:
            missing_count += 1
            continue
        numeric_value = float(value)
        values_by_outcome[outcome].append(numeric_value)
        pairs.append((numeric_value, outcome))

    mean_by_outcome = {
        str(outcome): round(sum(values) / len(values), 4)
        for outcome, values in values_by_outcome.items()
        if values
    }
    correlation = None
    if len(pairs) >= 2:
        mean_x = sum(value for value, _ in pairs) / len(pairs)
        mean_y = sum(outcome for _, outcome in pairs) / len(pairs)
        variance_x = sum((value - mean_x) ** 2 for value, _ in pairs)
        variance_y = sum((outcome - mean_y) ** 2 for _, outcome in pairs)
        if variance_x > 0 and variance_y > 0:
            covariance = sum(
                (value - mean_x) * (outcome - mean_y)
                for value, outcome in pairs
            )
            correlation = round(
                covariance / math.sqrt(variance_x * variance_y),
                4,
            )

    return {
        "missing_count": missing_count,
        "present_by_survived": {
            str(outcome): len(values)
            for outcome, values in values_by_outcome.items()
        },
        "mean_by_survived": mean_by_outcome,
        "correlation_with_survived": correlation,
    }


def build_narrative(
    rows: list[dict[str, object]],
    class_rates: dict[str, dict[str, object]],
    port_rates: dict[str, dict[str, object]],
) -> dict[str, int | float]:
    total = len(rows)
    survived = sum(int(row["Survived"] or 0) for row in rows)
    age_missing = sum(row.get("AgeBand") == "Unknown" for row in rows)
    class_ratio = (
        float(class_rates["1"]["survival_rate_pct"])
        / float(class_rates["3"]["survival_rate_pct"])
    )
    port_values = [
        float(item["survival_rate_pct"]) for item in port_rates.values()
    ]
    return {
        "overallSurvived": survived,
        "classRatio": round(class_ratio, 2),
        "portSpreadPct": round(max(port_values) - min(port_values), 2),
        "ageMissing": age_missing,
        "knownAges": total - age_missing,
    }


def build_port_analysis(
    port_rates: dict[str, dict[str, object]],
) -> dict[str, object]:
    preferred_order = ["Southampton", "Cherbourg", "Queenstown"]
    rates = [
        {
            "port": port,
            "count": int(port_rates[port]["count"]),
            "survived": int(port_rates[port]["survived"]),
            "survival_rate_pct": float(
                port_rates[port]["survival_rate_pct"]
            ),
        }
        for port in preferred_order
        if port in port_rates
    ]
    values = [item["survival_rate_pct"] for item in rates]
    return {
        "definition": (
            "Embarked groups are mutually exclusive descriptive groups; "
            "rates are unadjusted and should not be read as causal port effects."
        ),
        "rates": rates,
        "range_pp": round(max(values) - min(values), 4),
        "interpretation": (
            "The port difference is small and is best used for geographic "
            "storytelling, not for explaining class or sex differences."
        ),
    }


def build_leakage_audit(
    rows: list[dict[str, object]],
) -> list[dict[str, object]]:
    binary_fields = {
        "LifeboatAssigned",
        "EvacuationCompleted",
        "EmergencyAlarmHeard",
        "LifeJacketAvailable",
    }
    category_fields = {"EmergencyPriority", "MobilityStatus"}
    caveat = "结果字段，仅作流程记录，不作因果解释。"

    audit = []
    for column in LEAKAGE_FIELDS + CONTEXTUAL_FIELDS:
        if column in binary_fields or column in category_fields:
            evidence: dict[str, object] = {
                "groups": group_evidence(rows, column)
            }
        else:
            evidence = numeric_evidence(rows, column)
        audit.append(
            {
                "field": column,
                "risk_level": LEAKAGE_RISK_LEVELS[column],
                "evidence": evidence,
                "caveat": caveat,
            }
        )
    return audit


def main() -> None:
    args = parse_args()
    output_dir = args.output_dir.resolve()
    data_dir = output_dir / "data" / "processed"
    analysis_dir = output_dir / "analysis"
    docs_dir = output_dir / "docs"
    for directory in (data_dir, analysis_dir, docs_dir):
        directory.mkdir(parents=True, exist_ok=True)

    raw_rows: list[dict[str, str]] = []
    with args.input.open("r", encoding="utf-8-sig", newline="") as handle:
        reader = csv.DictReader(handle)
        raw_fieldnames = reader.fieldnames or []
        missing_required = [
            field for field in RAW_TO_CLEAN if field not in raw_fieldnames
        ]
        if missing_required:
            raise ValueError(f"Missing required columns: {missing_required}")
        for raw in reader:
            raw_rows.append(raw)

    rows = [normalize_row(raw) for raw in raw_rows]
    ids = [int(row["PassengerId"]) for row in rows if row["PassengerId"] is not None]
    duplicate_ids = sum(count - 1 for count in Counter(ids).values() if count > 1)

    total = len(rows)
    survived_count = sum(int(row["Survived"] or 0) for row in rows)
    overall_rate = survived_count / total * 100

    quality = {
        "source_file": args.input.name,
        "data_classification": "synthetic",
        "row_count": total,
        "raw_column_count": len(raw_fieldnames),
        "clean_column_count": len(CLEAN_FIELDS),
        "duplicate_passenger_ids": duplicate_ids,
        "unique_passenger_ids": len(set(ids)),
        "survived_count": survived_count,
        "deceased_count": total - survived_count,
        "overall_survival_rate_pct": round(overall_rate, 4),
        "raw_missing_by_field": {
            field: sum(1 for row in raw_rows if is_missing(row.get(field)))
            for field in CLEAN_FIELDS
            if field in RAW_TO_CLEAN
            and any(is_missing(row.get(field)) for row in raw_rows)
        },
        "clean_unknown_by_field": {
            field: sum(1 for row in rows if row.get(field) == "Unknown")
            for field in CLEAN_FIELDS
            if any(row.get(field) == "Unknown" for row in rows)
        },
        "invalid_values": {
            "survived_not_0_or_1": sum(
                1 for row in rows if row.get("Survived") not in {0, 1}
            ),
            "pclass_not_in_1_2_3": sum(
                1 for row in rows if row.get("Pclass") not in {1, 2, 3}
            ),
            "negative_age": sum(
                1
                for row in rows
                if row.get("Age") is not None and float(row["Age"]) < 0
            ),
            "negative_fare": sum(
                1
                for row in rows
                if row.get("Fare") is not None and float(row["Fare"]) < 0
            ),
        },
        "preprocessing_rules": [
            "Trim whitespace and normalize empty tokens to null.",
            "Normalize Sex to Male/Female.",
            "Normalize Embarked codes S/C/Q to port names.",
            "Convert boolean text fields to 0/1 while retaining null for missing values.",
            "Derive AgeBand at <13, 13-19, 20-59 and >=60 years.",
            "Derive FareBand at <10, 10-29, 30-79, 80-199 and >=200.",
            "Keep result-adjacent fields but classify them as result_leakage.",
        ],
    }

    write_clean_csv(rows, data_dir / "titanic_clean_selected.csv")
    write_field_catalog(analysis_dir / "field_catalog.csv")

    summaries: list[dict[str, object]] = []
    grouped: dict[str, list[dict[str, object]]] = {}
    for field in GROUP_FIELDS:
        group_rows = group_summary(rows, field, overall_rate)
        grouped[field] = group_rows
        summaries.extend(group_rows)
    write_group_csv(summaries, analysis_dir / "analysis_summary.csv")

    numeric_profiles = {
        field: numeric_profile(rows, field)
        for field in [
            "Age",
            "Fare",
            "FamilySize",
            "DistanceToLifeboat",
            "DecisionTimeSeconds",
            "SurvivalProbabilityScore",
        ]
    }

    sex_rates = {
        item["value"]: item for item in grouped.get("Sex", [])
    }
    class_rates = {
        str(item["value"]): item for item in grouped.get("Pclass", [])
    }
    port_rates = {
        str(item["value"]): item for item in grouped.get("Embarked", [])
    }
    cabin_rates = {
        str(item["value"]): item for item in grouped.get("CabinType", [])
    }
    lifeboat_rates = {
        str(item["value"]): item for item in grouped.get("LifeboatAssigned", [])
    }
    narrative = build_narrative(rows, class_rates, port_rates)
    port_analysis = build_port_analysis(port_rates)
    leakage_audit = build_leakage_audit(rows)

    cross_class_sex = []
    for passenger_class in [1, 2, 3]:
        for sex in ["Female", "Male"]:
            subset = [
                row
                for row in rows
                if row.get("Pclass") == passenger_class and row.get("Sex") == sex
            ]
            survivors = sum(int(row["Survived"] or 0) for row in subset)
            cross_class_sex.append(
                {
                    "pclass": passenger_class,
                    "sex": sex,
                    "count": len(subset),
                    "survived": survivors,
                    "survival_rate_pct": round(
                        survivors / len(subset) * 100 if subset else 0, 4
                    ),
                }
            )

    findings = {
        "overall": {
            "count": total,
            "survived": survived_count,
            "survival_rate_pct": round(overall_rate, 4),
        },
        "core_findings": [
            {
                "title": "性别差异是最大的一阶分界",
                "detail": "女性生还率 "
                + f"{sex_rates['Female']['survival_rate_pct']:.2f}%"
                + "，男性 "
                + f"{sex_rates['Male']['survival_rate_pct']:.2f}%",
                "rate_gap_pp": round(
                    sex_rates["Female"]["survival_rate_pct"]
                    - sex_rates["Male"]["survival_rate_pct"],
                    4,
                ),
            },
            {
                "title": "舱等差异清晰且单调",
                "detail": "头等 "
                + f"{class_rates['1']['survival_rate_pct']:.2f}%"
                + "，二等 "
                + f"{class_rates['2']['survival_rate_pct']:.2f}%"
                + "，三等 "
                + f"{class_rates['3']['survival_rate_pct']:.2f}%",
                "first_vs_third_ratio": round(
                    class_rates["1"]["survival_rate_pct"]
                    / class_rates["3"]["survival_rate_pct"],
                    4,
                ),
            },
            {
                "title": "登船港差异很小",
                "detail": "港口生还率介于 "
                + f"{min(item['survival_rate_pct'] for item in port_rates.values()):.2f}%"
                + " 与 "
                + f"{max(item['survival_rate_pct'] for item in port_rates.values()):.2f}%"
                + "，不建议单独作为因果解释。",
                "range_pp": round(
                    max(item["survival_rate_pct"] for item in port_rates.values())
                    - min(item["survival_rate_pct"] for item in port_rates.values()),
                    4,
                ),
            },
            {
                "title": "舱型与空间位置比港口更有解释力",
                "detail": "套房生还率 "
                + f"{cabin_rates.get('Suite', {}).get('survival_rate_pct', 0):.2f}%"
                + "，合住舱 "
                + f"{cabin_rates.get('Shared', {}).get('survival_rate_pct', 0):.2f}%"
                + "。",
            },
            {
                "title": "救生艇字段包含结果泄漏",
                "detail": "获得艇位组 "
                + f"{lifeboat_rates.get('1', {}).get('survival_rate_pct', 0):.2f}%"
                + "，未获得艇位组 "
                + f"{lifeboat_rates.get('0', {}).get('survival_rate_pct', 0):.2f}%"
                + "；该关系不能作为因果结论。",
            },
        ],
        "class_sex_cross": cross_class_sex,
        "numeric_profiles": numeric_profiles,
        "group_summaries": grouped,
        "port_analysis": port_analysis,
        "leakage_audit": leakage_audit,
        "synthetic_data": {
            "is_synthetic": True,
            "declaration": (
                "This is a 20,000-row synthetic sample, not an official "
                "historical passenger roster."
            ),
        },
        "visualization_recommendations": [
            "主视图采用舱等 × 性别分组条形图或热力图，突出两个主分界。",
            "年龄使用分布与生还率双轴图，并单独标注缺失年龄。",
            "港口放在航程地图中强调登船结构和地理叙事，不单独宣称港口效应。",
            "船体剖面按 ShipDeck、ShipSection、CabinType 着色或筛选。",
            "救生艇、撤离完成和生存概率分数归入结果或流程视图，并显式提示结果泄漏。",
            "所有交互筛选应共享同一份清洗后数据，避免图表口径不一致。",
        ],
    }

    with (analysis_dir / "data_quality_checks.json").open(
        "w", encoding="utf-8"
    ) as handle:
        json.dump(quality, handle, ensure_ascii=False, indent=2)
    with (analysis_dir / "analysis_findings.json").open(
        "w", encoding="utf-8"
    ) as handle:
        json.dump(findings, handle, ensure_ascii=False, indent=2)

    dashboard_fields = DASHBOARD_FIELDS
    category_fields = [
        field for field in dashboard_fields if field not in NUMERIC_FIELDS | BOOLEAN_FIELDS
    ]
    encoded_rows, dictionaries = encode_categories(rows, dashboard_fields)
    for index, encoded_row in enumerate(encoded_rows):
        if len(encoded_row) != len(dashboard_fields):
            raise ValueError(
                f"Encoded row {index} has {len(encoded_row)} values; "
                f"expected {len(dashboard_fields)}"
            )
    dashboard_dictionaries = {
        field[0].lower() + field[1:]: values
        for field, values in dictionaries.items()
    }
    dashboard_dictionaries.update(
        {
            "deck": dictionaries["ShipDeck"],
            "mobility": dictionaries["MobilityStatus"],
            "wealth": dictionaries["WealthCategory"],
            "responseBehavior": dictionaries["EmergencyResponseBehavior"],
            "stressResponse": dictionaries["StressResponse"],
        }
    )

    dashboard = {
        "meta": {
            "source": f"synthetic:{args.input.name}",
            "source_file": args.input.name,
            "data_classification": "synthetic",
            "source_note": (
                "20,000-row synthetic sample; not official or historical "
                "passenger-level records."
            ),
            "narrative": narrative,
            "leakageFields": LEAKAGE_FIELDS,
            "contextualFields": CONTEXTUAL_FIELDS,
            "row_count": total,
            "fields": dashboard_fields,
            "numeric_or_boolean_fields": [
                field
                for field in dashboard_fields
                if field in NUMERIC_FIELDS or field in BOOLEAN_FIELDS
            ],
            "category_fields": category_fields,
            "overall_survival_rate_pct": round(overall_rate, 4),
        },
        "dictionaries": dashboard_dictionaries,
        "rows": encoded_rows,
    }
    with (data_dir / "dashboard_data.json").open("w", encoding="utf-8") as handle:
        json.dump(dashboard, handle, ensure_ascii=False, separators=(",", ":"))

    markdown = f"""# 泰坦尼克号可视化项目 阶段一数据说明

## 数据范围

- 原始数据：{args.input.name}
- 原始规模：{total:,} 行，{len(raw_fieldnames)} 列
- 清洗后分析字段：{len(CLEAN_FIELDS)} 个
- 重复 PassengerId：{duplicate_ids}
- 总体生还率：{overall_rate:.2f}%（{survived_count:,} 人）

## 数据性质

这是 20,000 行合成数据，不是官方或真实的 1912 年乘客名册。所有字段只用于
合成场景下的可视化、筛选和分析演示，不应被表述为历史事实或因果证据。

## 港口口径

登船港生还率为描述性、未调整口径。当前三个港口的生还率极差为
{narrative['portSpreadPct']:.2f} 个百分点，适合地理叙事，但不足以解释阶层差异。

## 已完成处理

1. 统一空值口径，清洗字段两端空格。
2. 规范 Sex 与 Embarked 的类别名称。
3. 布尔字段转换为 0/1，保留缺失为 null。
4. 派生 AgeBand 与 FareBand。
5. 将救生艇、救援时间、撤离完成与生存概率分数标记为结果泄漏字段。
6. 生成分组统计、字段角色、数据质量检查和前端精简数据。

## 主要结论

- 女性生还率 {sex_rates['Female']['survival_rate_pct']:.2f}%，男性 {sex_rates['Male']['survival_rate_pct']:.2f}%。
- 头等舱生还率 {class_rates['1']['survival_rate_pct']:.2f}%，三等舱 {class_rates['3']['survival_rate_pct']:.2f}%。
- 三个登船港口的生还率差异较小，港口本身不适合作为单独解释变量。
- 舱型、甲板与空间位置是更值得做空间可视化的维度。

## 使用限制

数据集为合成数据，不应被视为官方泰坦尼克号乘客名册。救生艇、撤离完成和
SurvivalProbabilityScore 与结果高度相关，只适合放进流程或模型视图，不能解释为因果关系。

## 产出文件

- `data/processed/titanic_clean_selected.csv`
- `data/processed/dashboard_data.json`
- `analysis/analysis_summary.csv`
- `analysis/analysis_findings.json`
- `analysis/data_quality_checks.json`
- `analysis/field_catalog.csv`
"""
    (docs_dir / "phase1_data_preprocessing.md").write_text(markdown, encoding="utf-8")

    summary_payload = {
        "generated_from": args.input.name,
        "data_quality": quality,
        "findings": findings,
        "outputs": {
            "clean_csv": "data/processed/titanic_clean_selected.csv",
            "dashboard_json": "data/processed/dashboard_data.json",
            "summary_csv": "analysis/analysis_summary.csv",
            "field_catalog": "analysis/field_catalog.csv",
        },
    }
    print(json.dumps(summary_payload, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
