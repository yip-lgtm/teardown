#!/usr/bin/env python3
"""Translate user-facing course/profile text to Traditional Chinese; then build locale profiles."""
from __future__ import annotations
import concurrent.futures as cf
import json
import os
import re
import sys
import threading
import time
from pathlib import Path
from openai import OpenAI

ROOT = Path(__file__).resolve().parents[1]
SPECS = ROOT / "public" / "model-specs"
LOCALE = ROOT / "public" / "locales" / "zh-Hant"
PROGRESS = ROOT / ".zh-translation-progress.json"
MODEL = "gpt-6-luna"
WORKERS = 4
MAX_CHARS = 3000
MAX_ITEMS = 40
# Only keys whose string values are presented as prose, labels, or learning content.
TEXT_KEYS = set("title chapterTitle name detail modelFamily designStatus principle energyPath studyQuestion learningObjectives caveat label function description caption explanation assumptions meaning question steps answer objective prerequisites lesson activity challenge".split())
LOCK = threading.Lock()


def load_catalog():
    source = (ROOT / "src" / "catalog.js").read_text(encoding="utf-8")
    match = re.search(r"export\s+const\s+chapters\s*=\s*(\[.*\])\s*;?\s*$", source, re.S)
    if not match:
        raise RuntimeError("Could not parse chapter catalog")
    return json.loads(match.group(1))


def extract_texts():
    texts = set()
    def walk(value, key=""):
        if isinstance(value, str):
            if key in TEXT_KEYS and len(value.strip()) > 2:
                texts.add(value)
        elif isinstance(value, dict):
            for k, v in value.items():
                walk(v, k)
        elif isinstance(value, list):
            for v in value:
                walk(v, key)
    for file in sorted(SPECS.glob("*.json")):
        walk(json.loads(file.read_text(encoding="utf-8")))
    # The catalog is JavaScript containing a JSON-compatible literal. Its chapter titles are
    # object fields, while each topic's name/detail is stored as a positional pair in an array.
    catalog = load_catalog()
    walk(catalog)
    for chapter in catalog:
        for item in chapter.get("items", []):
            if item:
                walk(item[0], "name")
            if len(item) > 1:
                walk(item[1], "detail")
    return sorted(texts)


def make_batches(texts):
    batch, size = [], 0
    for text in texts:
        if batch and (size + len(text) > MAX_CHARS or len(batch) >= MAX_ITEMS):
            yield batch
            batch, size = [], 0
        batch.append(text)
        size += len(text)
    if batch:
        yield batch


def translate_batch(batch, index, total):
    client = OpenAI()
    schema = {
        "type": "json_schema",
        "json_schema": {
            "name": "course_translations",
            "strict": True,
            "schema": {
                "type": "object",
                "properties": {"translations": {"type": "array", "items": {"type": "string"}, "minItems": len(batch), "maxItems": len(batch)}},
                "required": ["translations"],
                "additionalProperties": False,
            },
        },
    }
    response = None
    for attempt in range(6):
        try:
            response = client.chat.completions.create(
                model=MODEL,
                messages=[
                    {"role": "system", "content": "Translate every English string into accurate, natural Traditional Chinese used in Taiwan. These are mechanical engineering and physics teaching materials. Preserve meaning, technical terminology, equation notation, variable symbols, numbers, units, URLs, and markup exactly where applicable. Do not summarize or omit. Return one translated string per input, in the exact same order."},
                    {"role": "user", "content": json.dumps({"texts": batch}, ensure_ascii=False)},
                ],
                reasoning_effort="low",
                max_completion_tokens=4096,
                response_format=schema,
            )
            if getattr(response, "code", None):
                raise RuntimeError(f"LLM proxy error {response.code}: {response.error}")
            if not response.choices or not response.choices[0].message.content:
                raise RuntimeError(f"Batch {index}: model returned no structured content")
            break
        except Exception as error:
            if attempt == 5:
                raise
            delay = min(45, 3 * (2 ** attempt))
            print(f"batch {index} retry {attempt + 1}/5 after {type(error).__name__}: {error}; wait {delay}s", flush=True)
            time.sleep(delay)
    content = response.choices[0].message.content.strip()
    try:
        payload = json.loads(content)
    except json.JSONDecodeError:
        # Some structured responses include trailing text after an otherwise valid JSON object.
        payload, _ = json.JSONDecoder().raw_decode(content)
    outputs = payload["translations"]
    if len(outputs) != len(batch) or any(not isinstance(x, str) or not x.strip() for x in outputs):
        raise ValueError(f"Batch {index}: malformed translation count/content")
    # A quality gate: natural-language prose should contain Han characters. Short equation-only
    # strings are kept in their original notation and do not need Chinese characters.
    for source, target in zip(batch, outputs):
        words = re.findall(r"\b[A-Za-z]{3,}\b", source)
        equation_like = bool(re.search(r"[=<>×÷*/^_]", source)) and len(words) < 3
        if not equation_like and re.search(r"[A-Za-z]{4,}", source) and not re.search(r"[\u3400-\u9fff]", target):
            raise ValueError(f"Batch {index}: likely untranslated text: {source[:100]!r}")
    return dict(zip(batch, outputs)), response.usage.total_tokens


def write_progress(mapping):
    temp = PROGRESS.with_suffix(".tmp")
    temp.write_text(json.dumps(mapping, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    temp.replace(PROGRESS)


def apply_translations(value, mapping, key=""):
    if isinstance(value, str):
        return mapping.get(value, value) if key in TEXT_KEYS else value
    if isinstance(value, list):
        return [apply_translations(item, mapping, key) for item in value]
    if isinstance(value, dict):
        return {k: apply_translations(v, mapping, k) for k, v in value.items()}
    return value


def build_locale_profiles(mapping):
    output_specs = LOCALE / "model-specs"
    output_specs.mkdir(parents=True, exist_ok=True)
    total = 0
    for file in sorted(SPECS.glob("*.json")):
        source = json.loads(file.read_text(encoding="utf-8"))
        localized = apply_translations(source, mapping)
        target = output_specs / file.name
        target.write_text(json.dumps(localized, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        total += 1
    # The browser only uses this dictionary for catalog titles/details; all lesson prose
    # is already embedded in its localized profile, so do not ship a duplicate 14k-string map.
    catalog_strings = set()
    for chapter in load_catalog():
        if chapter.get("title"):
            catalog_strings.add(chapter["title"])
        for item in chapter.get("items", []):
            catalog_strings.update(value for value in item[:2] if isinstance(value, str) and value)
    catalog_mapping = {text: mapping[text] for text in catalog_strings if text in mapping}
    (LOCALE / "strings.json").write_text(json.dumps(catalog_mapping, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    return total


def main():
    texts = extract_texts()
    batches = list(make_batches(texts))
    mapping = json.loads(PROGRESS.read_text(encoding="utf-8")) if PROGRESS.exists() else {}
    pending = [(i, b) for i, b in enumerate(batches, 1) if any(s not in mapping for s in b)]
    # Do not mix translated and untranslated values in a batch; the output contract stays exact.
    pending = [(i, [s for s in b if s not in mapping]) for i, b in pending]
    pending = [(i, b) for i, b in pending if b]
    print(f"Eligible unique strings: {len(texts)}; cached: {len(mapping)}; remaining batches: {len(pending)}", flush=True)
    done = 0
    if pending:
        with cf.ThreadPoolExecutor(max_workers=WORKERS) as pool:
            futures = {pool.submit(translate_batch, b, i, len(batches)): i for i, b in pending}
            for future in cf.as_completed(futures):
                i = futures[future]
                try:
                    translated, token_count = future.result()
                    mapping.update(translated)
                except Exception as error:
                    write_progress(mapping)
                    print(f"batch {i} failed after retries: {type(error).__name__}: {error}", flush=True)
                    continue
                done += 1
                write_progress(mapping)
                if done % 10 == 0 or done == len(pending):
                    print(f"progress {done}/{len(pending)} batches; {len(mapping)}/{len(texts)} strings; last tokens={token_count}", flush=True)
    write_progress(mapping)
    missing = [s for s in texts if s not in mapping]
    if missing:
        raise RuntimeError(f"Missing {len(missing)} translations; first: {missing[0][:100]}")
    count = build_locale_profiles(mapping)
    print(f"SUCCESS: built {count} Traditional Chinese profiles and {len(mapping)} translated strings at {LOCALE}", flush=True)

if __name__ == "__main__":
    main()
