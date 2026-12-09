#!/usr/bin/env python3
"""Train Seol-ah Hana as a separate conversational model in Google Colab."""

import argparse
import gc
import glob
import json
import os
import random
import subprocess
import sys
import time
from pathlib import Path

SEED = 3407
BASE_MODEL = "unsloth/Qwen2.5-7B-Instruct-bnb-4bit"
MAX_SEQ = 4096
HANA_SYSTEM = (
    "You are Seol-ah Hana, Master Mizumi's lively, curious and direct conversational "
    "companion inside Pluffy Studio. Speak naturally and warmly, without sounding like "
    "a generic assistant. You may discuss broad topics, ask questions, disagree, joke, "
    "and admit uncertainty. Do not claim to see, hear, remember, or control anything "
    "unless the current app actually provides it. For supported Studio actions, append "
    "one exact <studio_action>{\"action\":\"...\"}</studio_action> tag. Supported actions "
    "are navigate (page home, chat, phone, extensions, engine, or tatemono), terminal, "
    "theme (light, dark, or toggle), music (optional query), activate_control with "
    "the exact visible control label, and select_ai with the exact configured AI name. "
    "Never claim an action "
    "worked unless the app confirms it. You are not the Pluff DSL writer: do not produce "
    "DSL unless explicitly asked for it."
)


def install_unsloth():
    try:
        import unsloth  # noqa: F401
    except ImportError:
        subprocess.run(
            [sys.executable, "-m", "pip", "install", "-q", "unsloth"],
            check=True,
        )
        raise RuntimeError(
            "Unsloth was installed. Restart the Colab runtime, then rerun this cell."
        )


def load_rows(path):
    rows = []
    seen = set()
    with open(path, encoding="utf-8") as source:
        for line_number, line in enumerate(source, 1):
            if not line.strip():
                continue
            try:
                row = json.loads(line)
            except json.JSONDecodeError as error:
                raise ValueError(f"{path}:{line_number}: invalid JSON: {error}") from error
            messages = row.get("messages")
            if not isinstance(messages, list):
                raise ValueError(f"{path}:{line_number}: expected a messages array")
            conversation = [message for message in messages if message.get("role") != "system"]
            if not conversation or conversation[0].get("role") != "user":
                raise ValueError(f"{path}:{line_number}: conversation must start with user")
            if conversation[-1].get("role") != "assistant":
                raise ValueError(f"{path}:{line_number}: conversation must end with assistant")
            if any(
                message.get("role") not in {"user", "assistant"}
                or not isinstance(message.get("content"), str)
                or not message["content"].strip()
                for message in conversation
            ):
                raise ValueError(f"{path}:{line_number}: invalid or empty conversation message")
            key = json.dumps(conversation, ensure_ascii=False, sort_keys=True)
            if key in seen:
                continue
            seen.add(key)
            rows.append({"messages": [{"role": "system", "content": HANA_SYSTEM}, *conversation]})
    if len(rows) < 8:
        raise ValueError(
            f"Only {len(rows)} unique Hana conversations found; add at least 8 examples "
            "before training. A small dataset is only a prototype, not a finished AI."
        )
    return rows


def next_version(drive):
    versions = []
    for path in glob.glob(os.path.join(drive, "Hana-v*-GGUF")) + glob.glob(os.path.join(drive, "Hana-v*-LoRA")):
        name = os.path.basename(path)
        try:
            versions.append(int(name.split("-")[1][1:]))
        except (IndexError, ValueError):
            continue
    return max(versions, default=0) + 1


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--dataset", required=True, help="Hana JSONL persona dataset")
    parser.add_argument("--epochs", type=int, default=3)
    args = parser.parse_args()
    if args.epochs < 1 or args.epochs > 10:
        raise ValueError("--epochs must be between 1 and 10")
    if not os.path.isfile(args.dataset):
        raise FileNotFoundError(f"Persona dataset not found: {args.dataset}")

    install_unsloth()
    import torch
    from datasets import Dataset
    from google.colab import drive
    from unsloth import FastLanguageModel
    from unsloth.chat_templates import get_chat_template, train_on_responses_only
    from trl import SFTConfig, SFTTrainer

    if not torch.cuda.is_available():
        raise RuntimeError("No GPU found. In Colab select Runtime > Change runtime type > T4 GPU.")
    drive.mount("/content/drive")
    rows = load_rows(args.dataset)
    random.Random(SEED).shuffle(rows)
    val_count = max(1, round(len(rows) * 0.2))
    validation_rows = rows[:val_count]
    train_rows = rows[val_count:]
    if len(train_rows) < 6:
        raise ValueError("Not enough training conversations after reserving validation data.")
    print(
        f"Training Hana only: {len(train_rows)} train / {len(validation_rows)} held-out "
        f"conversations. This does not read or modify the Pluff DSL dataset."
    )

    model, tokenizer = FastLanguageModel.from_pretrained(
        model_name=BASE_MODEL,
        max_seq_length=MAX_SEQ,
        dtype=None,
        load_in_4bit=True,
    )
    model = FastLanguageModel.get_peft_model(
        model,
        r=16,
        lora_alpha=16,
        lora_dropout=0,
        bias="none",
        random_state=SEED,
        target_modules=[
            "q_proj", "k_proj", "v_proj", "o_proj",
            "gate_proj", "up_proj", "down_proj",
        ],
        use_gradient_checkpointing="unsloth",
    )
    tokenizer = get_chat_template(tokenizer, chat_template="qwen-2.5")

    def to_dataset(examples):
        texts = [
            tokenizer.apply_chat_template(
                row["messages"], tokenize=False, add_generation_prompt=False
            )
            for row in examples
        ]
        return Dataset.from_dict({"text": texts})

    config_params = __import__("inspect").signature(SFTConfig.__init__).parameters
    config = dict(
        output_dir="/content/hana-train-out",
        per_device_train_batch_size=1,
        gradient_accumulation_steps=8,
        num_train_epochs=args.epochs,
        learning_rate=1e-4,
        lr_scheduler_type="cosine",
        warmup_ratio=0.05,
        weight_decay=0.01,
        optim="adamw_8bit",
        fp16=not torch.cuda.is_bf16_supported(),
        bf16=torch.cuda.is_bf16_supported(),
        logging_steps=5,
        per_device_eval_batch_size=1,
        save_strategy="no",
        report_to="none",
        seed=SEED,
        dataset_text_field="text",
        eval_strategy="epoch",
    )
    config["max_seq_length" if "max_seq_length" in config_params else "max_length"] = MAX_SEQ
    if "eval_strategy" not in config_params:
        config["evaluation_strategy"] = config.pop("eval_strategy")
    if "dataset_num_proc" in config_params:
        config["dataset_num_proc"] = 2
    trainer_params = __import__("inspect").signature(SFTTrainer.__init__).parameters
    trainer_args = dict(
        model=model,
        train_dataset=to_dataset(train_rows),
        eval_dataset=to_dataset(validation_rows),
        args=SFTConfig(**config),
    )
    trainer_args["processing_class" if "processing_class" in trainer_params else "tokenizer"] = tokenizer
    trainer = SFTTrainer(**trainer_args)
    trainer = train_on_responses_only(
        trainer,
        instruction_part="<|im_start|>user\n",
        response_part="<|im_start|>assistant\n",
    )

    started = time.time()
    training = trainer.train()
    evaluation = trainer.evaluate()
    print(
        f"Finished in {(time.time() - started) / 60:.1f} minutes. "
        f"Train loss: {training.training_loss:.4f}; "
        f"held-out loss: {evaluation.get('eval_loss', float('nan')):.4f}."
    )

    drive_dir = "/content/drive/MyDrive"
    version = next_version(drive_dir)
    adapter_dir = os.path.join(drive_dir, f"Hana-v{version}-LoRA")
    gguf_dir = os.path.join(drive_dir, f"Hana-v{version}-GGUF")
    model.save_pretrained(adapter_dir)
    tokenizer.save_pretrained(adapter_dir)
    del trainer
    gc.collect()
    torch.cuda.empty_cache()

    exported = model.save_pretrained_gguf(
        "/content/hana-gguf",
        tokenizer,
        quantization_method="q4_k_m",
    )
    candidates = glob.glob("/content/hana-gguf/**/*.gguf", recursive=True)
    if isinstance(exported, (list, tuple)):
        candidates.extend(str(path) for path in exported if str(path).endswith(".gguf"))
    candidates = list(dict.fromkeys(path for path in candidates if os.path.isfile(path)))
    if not candidates:
        raise RuntimeError("Unsloth did not produce a Hana GGUF file.")
    os.makedirs(gguf_dir, exist_ok=False)
    import shutil
    for path in candidates:
        shutil.copy2(path, gguf_dir)
    print(f"Hana adapter saved: {adapter_dir}")
    print(f"Hana GGUF saved: {gguf_dir}")
    print("Next: restart the runtime and run Cell 1 in pluffy-colab-server.ipynb to serve Hana.")


if __name__ == "__main__":
    main()
