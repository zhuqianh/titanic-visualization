from __future__ import annotations

import ast
import copy
import importlib.util
import json
import re
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from typing import Any, Callable


PROJECT_ROOT = Path(__file__).resolve().parents[1]
VALIDATOR_PATH = PROJECT_ROOT / "analysis" / "validate_dashboard_contract.py"
FRONTEND_CONTRACT_PATH = PROJECT_ROOT / "js" / "data-contract.js"
REAL_DATA_PATH = PROJECT_ROOT / "data" / "processed" / "dashboard_data.json"


def load_json_array(source: str, name: str) -> list[str]:
    pattern = rf"(?:export\s+)?const\s+{name}\s*=\s*(\[[\s\S]*?\]);"
    match = re.search(pattern, source)
    if not match:
        raise AssertionError(f"Unable to find JavaScript array {name}")
    return ast.literal_eval(match.group(1))


def load_validator_module() -> Any:
    spec = importlib.util.spec_from_file_location(
        "dashboard_contract_validator",
        VALIDATOR_PATH,
    )
    if spec is None or spec.loader is None:
        raise AssertionError("Unable to load the dashboard contract validator")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


class DashboardContractFailureTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        if not REAL_DATA_PATH.is_file():
            raise unittest.SkipTest(f"Missing real data fixture: {REAL_DATA_PATH}")
        cls.base_payload = json.loads(REAL_DATA_PATH.read_text(encoding="utf-8"))

    def run_mutated_payload(
        self,
        mutate: Callable[[dict[str, Any]], None],
    ) -> tuple[subprocess.CompletedProcess[str], dict[str, Any]]:
        payload = copy.deepcopy(self.base_payload)
        mutate(payload)

        with tempfile.TemporaryDirectory() as temp_dir:
            input_path = Path(temp_dir) / "invalid_dashboard.json"
            output_path = Path(temp_dir) / "invalid_report.json"
            input_path.write_text(
                json.dumps(payload, ensure_ascii=False),
                encoding="utf-8",
            )
            result = subprocess.run(
                [
                    sys.executable,
                    str(VALIDATOR_PATH),
                    "--input",
                    str(input_path),
                    "--output",
                    str(output_path),
                ],
                cwd=PROJECT_ROOT,
                capture_output=True,
                text=True,
                check=False,
            )
            report = json.loads(output_path.read_text(encoding="utf-8"))
        return result, report

    def assert_blocked_by(
        self,
        result: subprocess.CompletedProcess[str],
        report: dict[str, Any],
        check_id: str,
    ) -> None:
        self.assertNotEqual(
            result.returncode,
            0,
            msg=f"Invalid payload unexpectedly passed.\nstdout={result.stdout}",
        )
        self.assertEqual(report["status"], "fail")
        self.assertTrue(
            any(
                failure.startswith(f"{check_id}:")
                for failure in report["failures"]
            ),
            msg=f"Expected failure {check_id}, got {report['failures']}",
        )

    def test_real_data_passes_all_checks(self) -> None:
        with tempfile.TemporaryDirectory() as temp_dir:
            output_path = Path(temp_dir) / "real_report.json"
            result = subprocess.run(
                [
                    sys.executable,
                    str(VALIDATOR_PATH),
                    "--output",
                    str(output_path),
                ],
                cwd=PROJECT_ROOT,
                capture_output=True,
                text=True,
                check=False,
            )
            report = json.loads(output_path.read_text(encoding="utf-8"))

        self.assertEqual(result.returncode, 0, msg=result.stderr)
        self.assertEqual(report["status"], "pass")
        self.assertEqual(report["summary"]["checks_passed"], 23)
        self.assertEqual(report["summary"]["checks_total"], 23)

    def test_frontend_fields_and_required_dictionaries_match(self) -> None:
        validator = load_validator_module()
        frontend_source = FRONTEND_CONTRACT_PATH.read_text(encoding="utf-8")
        frontend_fields = load_json_array(frontend_source, "EXPECTED_FIELDS")
        frontend_required = load_json_array(
            frontend_source,
            "REQUIRED_DICTIONARIES",
        )

        self.assertEqual(validator.EXPECTED_FIELDS, frontend_fields)
        self.assertEqual(
            validator.REQUIRED_DICTIONARIES,
            frontend_required,
        )

    def test_row_width_error_is_blocked(self) -> None:
        def mutate(payload: dict[str, Any]) -> None:
            payload["rows"][0].pop()

        result, report = self.run_mutated_payload(mutate)
        self.assert_blocked_by(result, report, "rows.width")

    def test_illegal_survived_value_is_blocked(self) -> None:
        def mutate(payload: dict[str, Any]) -> None:
            payload["rows"][0][0] = 0.5

        result, report = self.run_mutated_payload(mutate)
        self.assert_blocked_by(result, report, "values.survived")

    def test_invalid_category_index_is_blocked(self) -> None:
        def mutate(payload: dict[str, Any]) -> None:
            payload["rows"][0][2] = len(payload["dictionaries"]["sex"])

        result, report = self.run_mutated_payload(mutate)
        self.assert_blocked_by(result, report, "dictionaries.indexes")

    def test_wrong_survival_total_is_blocked(self) -> None:
        def mutate(payload: dict[str, Any]) -> None:
            survivor = next(
                row for row in payload["rows"] if int(row[0]) == 1
            )
            survivor[0] = 0

        result, report = self.run_mutated_payload(mutate)
        self.assert_blocked_by(result, report, "values.survived_total")

    def test_stale_narrative_number_is_blocked(self) -> None:
        def mutate(payload: dict[str, Any]) -> None:
            payload["meta"]["narrative"]["overallSurvived"] -= 1

        result, report = self.run_mutated_payload(mutate)
        self.assert_blocked_by(result, report, "meta.narrative")

    def test_missing_leakage_field_is_blocked(self) -> None:
        def mutate(payload: dict[str, Any]) -> None:
            payload["meta"]["leakageFields"].remove("LifeboatAssigned")

        result, report = self.run_mutated_payload(mutate)
        self.assert_blocked_by(result, report, "meta.leakage_fields")

    def test_missing_synthetic_declaration_is_blocked(self) -> None:
        def mutate(payload: dict[str, Any]) -> None:
            payload["meta"]["source"] = payload["meta"]["source_file"]

        result, report = self.run_mutated_payload(mutate)
        self.assert_blocked_by(result, report, "meta.synthetic_source")


if __name__ == "__main__":
    unittest.main()
