import json
import tempfile
import unittest
from pathlib import Path

from prepare_hana_data import build_training_rows


def jsonl_row(app_description, tag, content):
    return {
        "messages": [
            {"role": "system", "content": "Pluff system"},
            {
                "role": "user",
                "content": f"Write the @arkzen:{tag} block for this application: {app_description}",
            },
            {"role": "assistant", "content": content},
        ]
    }


def write_jsonl(path, rows):
    with path.open("w", encoding="utf-8") as destination:
        for row in rows:
            destination.write(json.dumps(row) + "\n")


class PrepareHanaDataTests(unittest.TestCase):
    def test_merges_scanned_blocks_and_preserves_app_holdout(self):
        with tempfile.TemporaryDirectory() as temporary:
            repo = Path(temporary)
            training = repo / "currentAiTraining"
            training.mkdir()
            app_a = "A description"
            app_b = "B description"
            old_meta = "/* @arkzen:meta\nname: a\n*/"
            write_jsonl(
                repo / "blocks.jsonl",
                [
                    {"tatemono": "app-a", "tag": "meta", "content": old_meta},
                    {"tatemono": "app-a", "tag": "web:page", "content": "new page"},
                    {"tatemono": "app-b", "tag": "meta", "content": "new app"},
                    {"tatemono": "app-c", "tag": "meta", "content": "excluded app"},
                ],
            )
            (repo / "descriptions.json").write_text(
                json.dumps(
                    {
                        "app-a": {"description": app_a},
                        "app-b": {"description": app_b},
                        "app-c": {"description": "C description"},
                    }
                ),
                encoding="utf-8",
            )
            write_jsonl(
                repo / "dataset.jsonl",
                [
                    jsonl_row(app_a, "meta", "complete A"),
                    jsonl_row(app_b, "meta", "complete B"),
                    jsonl_row("C description", "meta", "complete C"),
                ],
            )
            report = repo / "tatemonos" / "app-c"
            report.mkdir(parents=True)
            (report / "report.json").write_text("{}", encoding="utf-8")
            write_jsonl(
                training / "pluffy-v4-block-train.jsonl",
                [jsonl_row(app_a, "meta", old_meta)],
            )
            write_jsonl(
                training / "pluffy-v4-block-validation.jsonl",
                [jsonl_row(app_a, "meta", old_meta)],
            )

            train_rows, validation_rows, stats = build_training_rows(repo)

            self.assertEqual(len(train_rows), 1)
            self.assertEqual(len(validation_rows), 2)
            self.assertEqual(stats["validation_apps"], ["app-a"])
            self.assertEqual(stats["kept_existing"], 1)
            self.assertEqual(stats["new_or_edited"], 2)
            self.assertEqual(stats["excluded_ai_generated"], ["app-c"])
            self.assertEqual(
                validation_rows[0]["messages"][1]["content"],
                jsonl_row(app_a, "meta", old_meta)["messages"][1]["content"],
            )
            self.assertEqual(
                train_rows[0]["messages"][1]["content"],
                jsonl_row(app_b, "meta", "new app")["messages"][1]["content"],
            )


if __name__ == "__main__":
    unittest.main()
