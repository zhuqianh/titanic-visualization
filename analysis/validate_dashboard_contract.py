#!/usr/bin/env python3
"""Validate the dashboard data contract and write a JSON report."""

from __future__ import annotations

import argparse
import json
import math
import sys
from pathlib import Path
from typing import Any


PROJECT_ROOT = Path(__file__).resolve().parents[1]
DEFAULT_INPUT = PROJECT_ROOT / "data" / "processed" / "dashboard_data.json"
DEFAULT_OUTPUT = PROJECT_ROOT / "analysis" / "dashboard_contract_report.json"

EXPECTED_FIELDS = [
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

FIELD_INDEX = {field: index for index, field in enumerate(EXPECTED_FIELDS)}

REQUIRED_DICTIONARIES = [
    "sex",
    "ageBand",
    "fareBand",
    "embarked",
    "deck",
    "cabinType",
    "mobility",
    "socialClass",
    "wealth",
    "responseBehavior",
    "stressResponse",
]

CATEGORY_DICTIONARIES = {
    "sex": "Sex",
    "ageBand": "AgeBand",
    "fareBand": "FareBand",
    "embarked": "Embarked",
    "shipDeck": "ShipDeck",
    "deck": "ShipDeck",
    "shipSection": "ShipSection",
    "cabinType": "CabinType",
    "emergencyPriority": "EmergencyPriority",
    "mobilityStatus": "MobilityStatus",
    "mobility": "MobilityStatus",
    "socialClass": "SocialClass",
    "wealthCategory": "WealthCategory",
    "wealth": "WealthCategory",
    "nationality": "Nationality",
    "countryOfOrigin": "CountryOfOrigin",
    "travelPurpose": "TravelPurpose",
    "bookingChannel": "BookingChannel",
    "emergencyResponseBehavior": "EmergencyResponseBehavior",
    "responseBehavior": "EmergencyResponseBehavior",
    "stressResponse": "StressResponse",
    "familyRelationship": "FamilyRelationship",
}

EXPECTED_ROW_COUNT = 20_000
EXPECTED_ROW_WIDTH = 32
EXPECTED_AGE_MISSING = 600
EXPECTED_SURVIVED = 5_485
EXPECTED_SURVIVAL_RATE = 27.425
EXPECTED_DECKS = list("ABCDEFG")

NARRATIVE_FIELDS = [
    "overallSurvived",
    "classRatio",
    "portSpreadPct",
    "ageMissing",
    "knownAges",
]

EXPECTED_LEAKAGE_FIELDS = [
    "LifeboatAssigned",
    "EvacuationCompleted",
    "RescueTime",
    "SurvivalProbabilityScore",
]


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", type=Path, default=DEFAULT_INPUT)
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    return parser.parse_args()


def is_integer(value: Any) -> bool:
    return isinstance(value, int) and not isinstance(value, bool)


def is_number(value: Any) -> bool:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return False
    return isinstance(value, int) or math.isfinite(value)


def is_integral_number(value: Any) -> bool:
    if isinstance(value, bool):
        return False
    if isinstance(value, int):
        return True
    return isinstance(value, float) and math.isfinite(value) and value.is_integer()


def display_path(path: Path) -> str:
    resolved = path.resolve()
    try:
        return resolved.relative_to(PROJECT_ROOT).as_posix()
    except ValueError:
        return str(resolved)


def compute_narrative(
    rows: list[list[Any]],
    dictionaries: dict[str, Any],
) -> dict[str, int | float]:
    total = len(rows)
    survived_index = FIELD_INDEX["Survived"]
    pclass_index = FIELD_INDEX["Pclass"]
    embarked_index = FIELD_INDEX["Embarked"]

    survived = sum(
        int(row[survived_index])
        for row in rows
        if isinstance(row, list)
        and len(row) > survived_index
        and is_integral_number(row[survived_index])
    )

    def class_rate(passenger_class: int) -> float:
        subset = [
            row
            for row in rows
            if isinstance(row, list)
            and len(row) > max(survived_index, pclass_index)
            and row[pclass_index] == passenger_class
        ]
        if not subset:
            return 0.0
        group_survived = sum(int(row[survived_index]) for row in subset)
        return round(group_survived / len(subset) * 100, 4)

    class_ratio = class_rate(1) / class_rate(3)
    embarked_dictionary = dictionaries.get("embarked")
    port_rates = []
    if isinstance(embarked_dictionary, list):
        for port_index in range(len(embarked_dictionary)):
            subset = [
                row
                for row in rows
                if isinstance(row, list)
                and len(row) > max(survived_index, embarked_index)
                and row[embarked_index] == port_index
            ]
            if not subset:
                continue
            group_survived = sum(int(row[survived_index]) for row in subset)
            port_rates.append(round(group_survived / len(subset) * 100, 4))

    age_band_dictionary = dictionaries.get("ageBand")
    age_missing = 0
    if isinstance(age_band_dictionary, list) and "Unknown" in age_band_dictionary:
        unknown_index = age_band_dictionary.index("Unknown")
        age_band_index = FIELD_INDEX["AgeBand"]
        age_missing = sum(
            isinstance(row, list)
            and len(row) > age_band_index
            and row[age_band_index] == unknown_index
            for row in rows
        )

    return {
        "overallSurvived": survived,
        "classRatio": round(class_ratio, 2),
        "portSpreadPct": round(max(port_rates) - min(port_rates), 2),
        "ageMissing": age_missing,
        "knownAges": total - age_missing,
    }


def add_check(
    checks: list[dict[str, Any]],
    failures: list[str],
    check_id: str,
    label: str,
    passed: bool,
    details: dict[str, Any],
) -> None:
    checks.append(
        {
            "id": check_id,
            "label": label,
            "passed": passed,
            "details": details,
        }
    )
    if not passed:
        failures.append(f"{check_id}: {label}")


def validate_payload(
    payload: Any,
) -> tuple[list[dict[str, Any]], list[str], dict[str, Any]]:
    checks: list[dict[str, Any]] = []
    failures: list[str] = []
    metrics: dict[str, Any] = {}

    is_root_object = isinstance(payload, dict)
    root_keys = list(payload) if is_root_object else []
    missing_root_keys = [
        key for key in ("meta", "dictionaries", "rows") if key not in root_keys
    ]
    add_check(
        checks,
        failures,
        "root.structure",
        "根对象包含 meta、dictionaries、rows",
        is_root_object and not missing_root_keys,
        {
            "is_object": is_root_object,
            "missing_keys": missing_root_keys,
            "actual_keys": root_keys,
        },
    )
    if not is_root_object:
        return checks, failures, metrics

    meta = payload.get("meta")
    dictionaries = payload.get("dictionaries")
    rows = payload.get("rows")
    meta_is_object = isinstance(meta, dict)
    dictionaries_is_object = isinstance(dictionaries, dict)
    rows_is_list = isinstance(rows, list)

    actual_rows = rows if rows_is_list else []
    row_count = len(actual_rows)
    metrics["row_count"] = row_count
    metrics["dictionary_count"] = len(dictionaries) if dictionaries_is_object else 0

    add_check(
        checks,
        failures,
        "root.child_types",
        "meta 与 dictionaries 为对象，rows 为数组",
        meta_is_object and dictionaries_is_object and rows_is_list,
        {
            "meta_is_object": meta_is_object,
            "dictionaries_is_object": dictionaries_is_object,
            "rows_is_array": rows_is_list,
        },
    )

    meta_fields = meta.get("fields") if meta_is_object else None
    fields_match = meta_fields == EXPECTED_FIELDS
    actual_field_count = len(meta_fields) if isinstance(meta_fields, list) else None
    metrics["field_count"] = actual_field_count
    add_check(
        checks,
        failures,
        "meta.fields",
        "meta.fields 与前端 32 字段契约完全一致",
        fields_match,
        {
            "expected_count": EXPECTED_ROW_WIDTH,
            "actual_count": actual_field_count,
            "matches": fields_match,
        },
    )

    meta_row_count = meta.get("row_count") if meta_is_object else None
    add_check(
        checks,
        failures,
        "meta.row_count",
        "meta.row_count 为 20,000",
        meta_row_count == EXPECTED_ROW_COUNT,
        {"expected": EXPECTED_ROW_COUNT, "actual": meta_row_count},
    )
    add_check(
        checks,
        failures,
        "rows.count",
        "rows 行数为 20,000",
        rows_is_list and row_count == EXPECTED_ROW_COUNT,
        {"expected": EXPECTED_ROW_COUNT, "actual": row_count},
    )

    invalid_width_rows = [
        index
        for index, row in enumerate(actual_rows)
        if not isinstance(row, list) or len(row) != EXPECTED_ROW_WIDTH
    ]
    metrics["invalid_row_width_count"] = len(invalid_width_rows)
    add_check(
        checks,
        failures,
        "rows.width",
        "每行恰好包含 32 个值",
        rows_is_list and not invalid_width_rows,
        {
            "expected": EXPECTED_ROW_WIDTH,
            "invalid_count": len(invalid_width_rows),
            "first_invalid_rows": invalid_width_rows[:10],
        },
    )

    def column(index: int) -> list[Any]:
        return [
            row[index]
            for row in actual_rows
            if isinstance(row, list) and len(row) > index
        ]

    survived_values = column(FIELD_INDEX["Survived"])
    invalid_survived = [
        index
        for index, value in enumerate(survived_values)
        if not is_integral_number(value) or value not in {0, 1}
    ]
    add_check(
        checks,
        failures,
        "values.survived",
        "Survived 的值为数值 0 或 1",
        not invalid_survived,
        {
            "invalid_count": len(invalid_survived),
            "first_invalid_rows": invalid_survived[:10],
        },
    )
    survived_count = (
        sum(int(value) for value in survived_values)
        if not invalid_survived
        else None
    )
    survival_rate = (
        round(survived_count / row_count * 100, 3)
        if survived_count is not None and row_count
        else None
    )
    metrics["survived_count"] = survived_count
    metrics["survival_rate_pct"] = survival_rate
    add_check(
        checks,
        failures,
        "values.survived_total",
        "生还总数为 5,485",
        survived_count == EXPECTED_SURVIVED,
        {"expected": EXPECTED_SURVIVED, "actual": survived_count},
    )
    add_check(
        checks,
        failures,
        "values.survival_rate",
        "全量生还率为 27.425%",
        survival_rate == EXPECTED_SURVIVAL_RATE,
        {
            "expected_pct": EXPECTED_SURVIVAL_RATE,
            "actual_pct": survival_rate,
        },
    )
    meta_survival_rate = (
        meta.get("overall_survival_rate_pct") if meta_is_object else None
    )
    add_check(
        checks,
        failures,
        "meta.survival_rate",
        "meta 中的总体生还率与 27.425% 一致",
        meta_survival_rate == EXPECTED_SURVIVAL_RATE,
        {
            "expected_pct": EXPECTED_SURVIVAL_RATE,
            "actual_pct": meta_survival_rate,
        },
    )

    pclass_values = column(FIELD_INDEX["Pclass"])
    invalid_pclass = [
        index
        for index, value in enumerate(pclass_values)
        if not is_integral_number(value) or value not in {1, 2, 3}
    ]
    add_check(
        checks,
        failures,
        "values.pclass",
        "Pclass 仅包含 1、2、3",
        not invalid_pclass,
        {
            "invalid_count": len(invalid_pclass),
            "first_invalid_rows": invalid_pclass[:10],
        },
    )

    age_values = column(FIELD_INDEX["Age"])
    age_missing_count = sum(value == -1 for value in age_values)
    invalid_age_values = [
        index
        for index, value in enumerate(age_values)
        if not is_number(value) or value < -1
    ]
    metrics["age_missing_count"] = age_missing_count
    add_check(
        checks,
        failures,
        "values.age_missing",
        "Age 使用 -1 表示缺失且缺失恰为 600 条",
        age_missing_count == EXPECTED_AGE_MISSING and not invalid_age_values,
        {
            "expected_missing": EXPECTED_AGE_MISSING,
            "actual_missing": age_missing_count,
            "invalid_count": len(invalid_age_values),
            "first_invalid_rows": invalid_age_values[:10],
        },
    )

    if dictionaries_is_object:
        missing_dictionaries = [
            key for key in REQUIRED_DICTIONARIES if key not in dictionaries
        ]
        invalid_dictionaries = [
            key
            for key in REQUIRED_DICTIONARIES
            if key in dictionaries
            and (
                not isinstance(dictionaries[key], list) or not dictionaries[key]
            )
        ]
    else:
        missing_dictionaries = REQUIRED_DICTIONARIES
        invalid_dictionaries = []
    add_check(
        checks,
        failures,
        "dictionaries.required",
        "11 个关键分类字典均存在且非空",
        not missing_dictionaries and not invalid_dictionaries,
        {
            "required": REQUIRED_DICTIONARIES,
            "missing": missing_dictionaries,
            "invalid": invalid_dictionaries,
        },
    )

    sex_dictionary = dictionaries.get("sex") if dictionaries_is_object else None
    add_check(
        checks,
        failures,
        "dictionaries.sex_order",
        "sex 字典顺序为 Female、Male",
        sex_dictionary == ["Female", "Male"],
        {"expected": ["Female", "Male"], "actual": sex_dictionary},
    )

    invalid_indexes: dict[str, list[dict[str, Any]]] = {}
    if dictionaries_is_object:
        for dictionary_key, field_name in CATEGORY_DICTIONARIES.items():
            dictionary = dictionaries.get(dictionary_key)
            if not isinstance(dictionary, list):
                continue
            dictionary_size = len(dictionary)
            field_index = FIELD_INDEX[field_name]
            invalid_rows = []
            for row_index, row in enumerate(actual_rows):
                if not isinstance(row, list) or len(row) <= field_index:
                    continue
                value = row[field_index]
                if (
                    not is_integer(value)
                    or value < 0
                    or value >= dictionary_size
                ):
                    if len(invalid_rows) < 10:
                        invalid_rows.append(
                            {
                                "row": row_index,
                                "field": field_name,
                                "value": value,
                                "dictionary_size": dictionary_size,
                            }
                        )
            if invalid_rows:
                invalid_indexes[dictionary_key] = invalid_rows
    metrics["invalid_category_dictionaries"] = list(invalid_indexes)
    add_check(
        checks,
        failures,
        "dictionaries.indexes",
        "所有分类字段的字典下标都在有效范围内",
        not invalid_indexes,
        {"invalid": invalid_indexes},
    )

    deck_dictionary = dictionaries.get("deck") if dictionaries_is_object else None
    ship_deck_dictionary = (
        dictionaries.get("shipDeck") if dictionaries_is_object else None
    )
    deck_prefix = (
        deck_dictionary[:7] if isinstance(deck_dictionary, list) else None
    )
    ship_deck_prefix = (
        ship_deck_dictionary[:7]
        if isinstance(ship_deck_dictionary, list)
        else None
    )
    metrics["deck_dictionary"] = deck_dictionary
    add_check(
        checks,
        failures,
        "dictionaries.deck_ag",
        "deck 与 shipDeck 字典均以 A-G 顺序开头",
        deck_prefix == EXPECTED_DECKS and ship_deck_prefix == EXPECTED_DECKS,
        {
            "expected_prefix": EXPECTED_DECKS,
            "deck_prefix": deck_prefix,
            "ship_deck_prefix": ship_deck_prefix,
        },
    )
    add_check(
        checks,
        failures,
        "dictionaries.deck_alias",
        "deck 与 shipDeck 字典内容一致",
        deck_dictionary == ship_deck_dictionary,
        {
            "matches": deck_dictionary == ship_deck_dictionary,
            "deck_size": (
                len(deck_dictionary) if isinstance(deck_dictionary, list) else None
            ),
            "ship_deck_size": (
                len(ship_deck_dictionary)
                if isinstance(ship_deck_dictionary, list)
                else None
            ),
        },
    )

    ship_deck_values = column(FIELD_INDEX["ShipDeck"])
    invalid_deck_encoding = []
    deck_counts: dict[str, int] = {}
    if isinstance(deck_dictionary, list):
        for row_index, value in enumerate(ship_deck_values):
            if (
                not is_integer(value)
                or value < 0
                or value >= len(deck_dictionary)
            ):
                if len(invalid_deck_encoding) < 10:
                    invalid_deck_encoding.append(
                        {"row": row_index, "value": value}
                    )
                continue
            label = str(deck_dictionary[value])
            deck_counts[label] = deck_counts.get(label, 0) + 1
    else:
        invalid_deck_encoding = [{"row": 0, "value": "missing_deck_dictionary"}]
    metrics["deck_row_counts"] = deck_counts
    add_check(
        checks,
        failures,
        "rows.deck_encoding",
        "ShipDeck 行编码可由 deck 字典完整解码",
        bool(isinstance(deck_dictionary, list)) and not invalid_deck_encoding,
        {
            "invalid_count": len(invalid_deck_encoding),
            "first_invalid_rows": invalid_deck_encoding,
        },
    )

    age_band_dictionary = (
        dictionaries.get("ageBand") if dictionaries_is_object else None
    )
    invalid_age_band_rows = []
    if isinstance(age_band_dictionary, list) and "Unknown" in age_band_dictionary:
        unknown_index = age_band_dictionary.index("Unknown")
        age_band_values = column(FIELD_INDEX["AgeBand"])
        for row_index, (age, band) in enumerate(zip(age_values, age_band_values)):
            expected_unknown = age == -1
            actual_unknown = band == unknown_index
            if expected_unknown != actual_unknown:
                if len(invalid_age_band_rows) < 10:
                    invalid_age_band_rows.append(
                        {
                            "row": row_index,
                            "age": age,
                            "age_band_index": band,
                        }
                    )
    else:
        invalid_age_band_rows = [
            {"row": 0, "value": "missing_ageBand_dictionary_or_Unknown"}
        ]
    add_check(
        checks,
        failures,
        "rows.age_band_consistency",
        "Age=-1 的行与 AgeBand=Unknown 的行完全对应",
        not invalid_age_band_rows,
        {
            "invalid_count": len(invalid_age_band_rows),
            "first_invalid_rows": invalid_age_band_rows,
        },
    )

    expected_narrative = compute_narrative(actual_rows, dictionaries)
    actual_narrative = meta.get("narrative") if meta_is_object else None
    narrative_matches = actual_narrative == expected_narrative
    metrics["narrative"] = actual_narrative
    metrics["narrative_expected"] = expected_narrative
    add_check(
        checks,
        failures,
        "meta.narrative",
        "meta.narrative 的五个动态数字与 rows 重算结果一致",
        narrative_matches,
        {
            "expected": expected_narrative,
            "actual": actual_narrative,
            "required_keys": NARRATIVE_FIELDS,
        },
    )

    leakage_fields = meta.get("leakageFields") if meta_is_object else None
    leakage_is_list = isinstance(leakage_fields, list)
    missing_leakage_fields = (
        [
            field
            for field in EXPECTED_LEAKAGE_FIELDS
            if field not in leakage_fields
        ]
        if leakage_is_list
        else EXPECTED_LEAKAGE_FIELDS
    )
    duplicate_leakage_fields = (
        sorted(
            {
                field
                for field in leakage_fields
                if leakage_fields.count(field) > 1
            }
        )
        if leakage_is_list
        else []
    )
    add_check(
        checks,
        failures,
        "meta.leakage_fields",
        "meta.leakageFields 覆盖全部结果泄漏字段且无重复",
        leakage_is_list
        and not missing_leakage_fields
        and not duplicate_leakage_fields,
        {
            "expected_required": EXPECTED_LEAKAGE_FIELDS,
            "missing": missing_leakage_fields,
            "duplicates": duplicate_leakage_fields,
            "actual": leakage_fields,
        },
    )

    source = meta.get("source") if meta_is_object else None
    classification = (
        meta.get("data_classification") if meta_is_object else None
    )
    source_note = meta.get("source_note") if meta_is_object else None
    add_check(
        checks,
        failures,
        "meta.synthetic_source",
        "meta.source 明确标注 synthetic 并包含合成数据说明",
        isinstance(source, str)
        and source.startswith("synthetic:")
        and classification == "synthetic"
        and isinstance(source_note, str)
        and bool(source_note.strip()),
        {
            "source": source,
            "data_classification": classification,
            "source_note": source_note,
        },
    )

    return checks, failures, metrics


def build_report(input_path: Path, output_path: Path) -> dict[str, Any]:
    checks: list[dict[str, Any]] = []
    failures: list[str] = []
    metrics: dict[str, Any] = {}

    try:
        with input_path.open("r", encoding="utf-8") as handle:
            payload = json.load(handle)
    except (OSError, json.JSONDecodeError) as exc:
        checks.append(
            {
                "id": "input.load",
                "label": "读取并解析输入 JSON",
                "passed": False,
                "details": {"error": str(exc)},
            }
        )
        failures.append(f"input.load: {exc}")
    else:
        checks.append(
            {
                "id": "input.load",
                "label": "读取并解析输入 JSON",
                "passed": True,
                "details": {},
            }
        )
        payload_checks, nested_failures, metrics = validate_payload(payload)
        checks.extend(payload_checks)
        failures.extend(nested_failures)

    passed = not failures
    return {
        "schema_version": 1,
        "validator": display_path(Path(__file__)),
        "input": display_path(input_path),
        "output": display_path(output_path),
        "status": "pass" if passed else "fail",
        "summary": {
            "checks_total": len(checks),
            "checks_passed": sum(check["passed"] for check in checks),
            "checks_failed": len(failures),
            **metrics,
        },
        "checks": checks,
        "failures": failures,
    }


def main() -> int:
    args = parse_args()
    input_path = args.input.resolve()
    output_path = args.output.resolve()

    report = build_report(input_path, output_path)
    output_path.parent.mkdir(parents=True, exist_ok=True)
    with output_path.open("w", encoding="utf-8") as handle:
        json.dump(report, handle, ensure_ascii=False, indent=2)
        handle.write("\n")

    summary = report["summary"]
    print(f"status: {report['status']}")
    print(f"report: {output_path}")
    print(
        "checks: "
        f"{summary['checks_passed']}/{summary['checks_total']} passed; "
        f"rows={summary.get('row_count')}; "
        f"survivors={summary.get('survived_count')}; "
        f"rate={summary.get('survival_rate_pct')}%"
    )
    if report["failures"]:
        for failure in report["failures"]:
            print(f"FAILED {failure}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
